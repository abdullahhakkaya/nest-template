import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { AppError, AppErrorCode } from '../../common/errors/app-error';
import {
  AuditAction,
} from '../../database/entities/audit-log.entity';
import {
  OauthAccountEntity,
  OauthProvider,
} from '../../database/entities/oauth-account.entity';
import {
  UserMfaRecoveryCodeEntity,
} from '../../database/entities/user-mfa-recovery-code.entity';
import {
  UserMfaTotpEntity,
  UserMfaTotpStatus,
} from '../../database/entities/user-mfa-totp.entity';
import { UserPasswordHistoryEntity } from '../../database/entities/user-password-history.entity';
import { UserSessionEntity } from '../../database/entities/user-session.entity';
import {
  UserTokenEntity,
  UserTokenPurpose,
} from '../../database/entities/user-token.entity';
import { UserEntity, UserRole, UserStatus } from '../../database/entities/user.entity';
import { DummyWorkHelper } from '../../security/dummy/dummy-work.helper';
import { JwtSecurityService } from '../../security/jwt/jwt-security.service';
import { PasswordService } from '../../security/password/password.service';
import { RecaptchaService } from '../../security/recaptcha/recaptcha.service';
import { AuditLogService } from '../../audit/audit-log.service';
import { GoogleOauthAdapter } from '../../integrations/google/google-oauth.adapter';
import { EmailChangeRequestDto } from '../dto/email-change-request.dto';
import { LoginDto } from '../dto/login.dto';
import { MfaActivateDto } from '../dto/mfa-activate.dto';
import { MfaDisableDto } from '../dto/mfa-disable.dto';
import { OauthGoogleDto } from '../dto/oauth-google.dto';
import { PasswordForgotDto } from '../dto/password-forgot.dto';
import { PasswordResetDto } from '../dto/password-reset.dto';
import { RegisterDto } from '../dto/register.dto';
import { TokenDto } from '../dto/token.dto';
import { MailQueueService } from './mail-queue.service';
import { MfaService } from './mfa.service';
import { randomCode, randomToken, sha256Buffer } from '../utils/crypto.util';

export const ACCESS_TOKEN_EXPIRES_SECONDS = 600;

@Injectable()
export class AuthService {
  private readonly refreshTokenTtlDays: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly passwordService: PasswordService,
    private readonly jwtService: JwtSecurityService,
    private readonly dummyWorkHelper: DummyWorkHelper,
    private readonly recaptchaService: RecaptchaService,
    private readonly mailQueueService: MailQueueService,
    private readonly mfaService: MfaService,
    private readonly googleOauthAdapter: GoogleOauthAdapter,
    private readonly auditLogService: AuditLogService,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(UserTokenEntity)
    private readonly userTokenRepository: Repository<UserTokenEntity>,
    @InjectRepository(UserSessionEntity)
    private readonly userSessionRepository: Repository<UserSessionEntity>,
    @InjectRepository(UserMfaTotpEntity)
    private readonly mfaTotpRepository: Repository<UserMfaTotpEntity>,
    @InjectRepository(UserMfaRecoveryCodeEntity)
    private readonly recoveryRepository: Repository<UserMfaRecoveryCodeEntity>,
    @InjectRepository(UserPasswordHistoryEntity)
    private readonly passwordHistoryRepository: Repository<UserPasswordHistoryEntity>,
    @InjectRepository(OauthAccountEntity)
    private readonly oauthAccountRepository: Repository<OauthAccountEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {
    this.refreshTokenTtlDays = this.configService.get<number>(
      'security.refreshTokenTtlDays',
      30,
    );
  }

  getRefreshTokenTtlDays(): number {
    return this.refreshTokenTtlDays;
  }

  async register(dto: RegisterDto): Promise<void> {
    const existing = await this.userRepository.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, 'Email exists', 400);
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    const user = this.userRepository.create({
      email: dto.email,
      role: UserRole.BUYER,
      status: UserStatus.PENDING_VERIFICATION,
      passwordHash,
      tokenVersion: 1,
      failedLoginCount: 0,
      mfaEnabled: false,
    });
    await this.userRepository.save(user);

    const token = await this.createUserToken(user.id, UserTokenPurpose.EMAIL_VERIFY, {
      email: user.email,
    });

    await this.mailQueueService.enqueueEmailVerify(user.email, token);

    await this.auditLogService.log(AuditAction.REGISTER, true, undefined, {
      userId: user.id,
      meta: { email: user.email },
    });
  }

  async login(dto: LoginDto, reqMeta: { ip?: string; userAgent?: string }): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await this.userRepository.findOne({ where: { email: dto.email } });

    if (!user) {
      await this.dummyWorkHelper.run();
      await this.auditLogService.log(AuditAction.LOGIN_FAILED, false, undefined, {
        meta: { reason: 'invalid_credentials', email: dto.email },
      });
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    if (
      user.status !== UserStatus.ACTIVE ||
      (user.lockedUntil && user.lockedUntil > new Date())
    ) {
      await this.auditLogService.log(AuditAction.LOGIN_FAILED, false, undefined, {
        userId: user.id,
        meta: { reason: 'inactive_or_locked' },
      });
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    const validPassword = await this.passwordService.verify(dto.password, user.passwordHash);

    if (!validPassword) {
      user.failedLoginCount += 1;
      if (user.failedLoginCount >= 5) {
        user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await this.userRepository.save(user);
      await this.auditLogService.log(AuditAction.LOGIN_FAILED, false, undefined, {
        userId: user.id,
        meta: { reason: 'invalid_credentials' },
      });
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    if (user.mfaEnabled) {
      const validMfa = await this.verifyMfaCode(user.id, dto.mfaCode);
      if (!validMfa) {
        await this.auditLogService.log(AuditAction.LOGIN_FAILED, false, undefined, {
          userId: user.id,
          meta: { reason: 'mfa_required_or_invalid' },
        });
        throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
      }
    }

    user.failedLoginCount = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    await this.userRepository.save(user);

    const { accessToken, refreshToken } = await this.issueSession(user, reqMeta, null);

    await this.auditLogService.log(AuditAction.LOGIN_SUCCESS, true, undefined, {
      userId: user.id,
    });

    return { accessToken, refreshToken };
  }

  async refresh(
    refreshToken: string | null,
    reqMeta: { ip?: string; userAgent?: string },
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!refreshToken) {
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    const hashed = sha256Buffer(refreshToken);
    const session = await this.userSessionRepository.findOne({
      where: { refreshTokenHash: hashed },
    });

    if (!session) {
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    if (session.rotatedAt) {
      await this.handleRefreshReuse(session.familyId, session.userId);
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    if (session.revokedAt || session.expiresAt < new Date()) {
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    const user = await this.userRepository.findOne({ where: { id: session.userId } });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    const newRefreshToken = randomToken(48);
    const newRefreshHash = sha256Buffer(newRefreshToken);
    const now = new Date();

    const newSession = this.userSessionRepository.create({
      userId: user.id,
      familyId: session.familyId,
      refreshTokenHash: newRefreshHash,
      expiresAt: new Date(now.getTime() + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
      createdIp: reqMeta.ip ?? null,
      createdUa: reqMeta.userAgent ?? null,
      lastSeenAt: now,
    });

    await this.dataSource.transaction(async (manager) => {
      const created = await manager.save(UserSessionEntity, newSession);
      session.rotatedAt = now;
      session.replacedBySessionId = created.id;
      session.lastSeenAt = now;
      await manager.save(UserSessionEntity, session);
    });

    const accessToken = this.jwtService.signAccessToken({
      sub: user.id,
      tv: user.tokenVersion,
      role: user.role,
    });

    await this.auditLogService.log(AuditAction.TOKEN_REFRESH, true, undefined, {
      userId: user.id,
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string | null): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const hashed = sha256Buffer(refreshToken);
    const session = await this.userSessionRepository.findOne({
      where: { refreshTokenHash: hashed },
    });

    if (!session || session.revokedAt) {
      return;
    }

    session.revokedAt = new Date();
    session.revokedReason = 'LOGOUT';
    await this.userSessionRepository.save(session);

    await this.auditLogService.log(AuditAction.LOGOUT, true, undefined, {
      userId: session.userId,
    });
  }

  async logoutAll(userId: string): Promise<void> {
    const now = new Date();
    await this.userSessionRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: now, revokedReason: 'LOGOUT_ALL' },
    );

    await this.userRepository.increment({ id: userId }, 'tokenVersion', 1);
    await this.userRepository.update({ id: userId }, { globalLogoutAt: now });

    await this.auditLogService.log(AuditAction.LOGOUT_ALL, true, undefined, {
      userId,
    });
  }

  async me(userId: string): Promise<Pick<UserEntity, 'id' | 'email' | 'role' | 'status' | 'mfaEnabled'>> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new AppError(AppErrorCode.AUTH_REQUIRED, undefined, 401);
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      mfaEnabled: user.mfaEnabled,
    };
  }

  async forgotPassword(dto: PasswordForgotDto, meta: { ip?: string; recaptchaToken?: string }): Promise<void> {
    const recaptchaOk = await this.recaptchaService.verifySoft(
      meta.recaptchaToken,
      'forgot',
      meta.ip,
    );

    const user = await this.userRepository.findOne({ where: { email: dto.email } });

    if (!user || !recaptchaOk) {
      await this.dummyWorkHelper.run();
      return;
    }

    const token = await this.createUserToken(user.id, UserTokenPurpose.PASSWORD_RESET, {
      email: user.email,
    });

    await this.mailQueueService.enqueuePasswordReset(user.email, token);
    await this.auditLogService.log(AuditAction.PASSWORD_FORGOT_REQUESTED, true, undefined, {
      userId: user.id,
    });
  }

  async sendEmailVerification(dto: PasswordForgotDto, meta: { ip?: string; recaptchaToken?: string }): Promise<void> {
    const recaptchaOk = await this.recaptchaService.verifySoft(
      meta.recaptchaToken,
      'send',
      meta.ip,
    );

    const user = await this.userRepository.findOne({ where: { email: dto.email } });

    if (!user || !recaptchaOk) {
      await this.dummyWorkHelper.run();
      return;
    }

    const token = await this.createUserToken(user.id, UserTokenPurpose.EMAIL_VERIFY, {
      email: user.email,
    });

    await this.mailQueueService.enqueueEmailVerify(user.email, token);
    await this.auditLogService.log(AuditAction.EMAIL_VERIFY_SEND, true, undefined, {
      userId: user.id,
    });
  }

  async confirmEmailVerification(dto: TokenDto): Promise<void> {
    const tokenRecord = await this.findValidToken(dto.token, UserTokenPurpose.EMAIL_VERIFY);
    if (!tokenRecord) {
      throw new AppError(AppErrorCode.INVALID_TOKEN, undefined, 400);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        UserEntity,
        { id: tokenRecord.userId },
        {
          emailVerifiedAt: new Date(),
          status: UserStatus.ACTIVE,
        },
      );

      await manager.update(
        UserTokenEntity,
        { id: tokenRecord.id },
        { consumedAt: new Date() },
      );
    });

    await this.auditLogService.log(AuditAction.EMAIL_VERIFIED, true, undefined, {
      userId: tokenRecord.userId,
    });
  }

  async resetPassword(
    dto: PasswordResetDto,
    meta: { ip?: string; recaptchaToken?: string },
  ): Promise<void> {
    const recaptchaOk = await this.recaptchaService.verifySoft(
      meta.recaptchaToken,
      'reset',
      meta.ip,
    );

    const tokenRecord = await this.findValidToken(dto.token, UserTokenPurpose.PASSWORD_RESET);

    if (!recaptchaOk || !tokenRecord) {
      throw new AppError(AppErrorCode.INVALID_TOKEN, undefined, 400);
    }

    const newHash = await this.passwordService.hash(dto.newPassword);
    const now = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        UserEntity,
        { id: tokenRecord.userId },
        {
          passwordHash: newHash,
          passwordChangedAt: now,
          globalLogoutAt: now,
        },
      );
      await manager.increment(UserEntity, { id: tokenRecord.userId }, 'tokenVersion', 1);

      await manager.insert(UserPasswordHistoryEntity, {
        userId: tokenRecord.userId,
        passwordHash: newHash,
        createdAt: now,
      });

      await manager.update(
        UserTokenEntity,
        { id: tokenRecord.id },
        { consumedAt: now },
      );

      await manager.update(
        UserSessionEntity,
        { userId: tokenRecord.userId, revokedAt: IsNull() },
        { revokedAt: now, revokedReason: 'PASSWORD_RESET' },
      );
    });

    await this.auditLogService.log(AuditAction.PASSWORD_RESET, true, undefined, {
      userId: tokenRecord.userId,
    });
  }

  async requestEmailChange(userId: string, dto: EmailChangeRequestDto): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, undefined, 400);
    }

    const existing = await this.userRepository.findOne({ where: { email: dto.newEmail } });
    if (existing) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, undefined, 400);
    }

    user.pendingEmail = dto.newEmail;
    await this.userRepository.save(user);

    const token = await this.createUserToken(user.id, UserTokenPurpose.NEW_EMAIL_VERIFY, {
      newEmail: dto.newEmail,
    });

    await this.mailQueueService.enqueueNewEmailVerify(dto.newEmail, token);
    await this.auditLogService.log(AuditAction.EMAIL_CHANGE_REQUEST, true, undefined, {
      userId: user.id,
      meta: { newEmail: dto.newEmail },
    });
  }

  async confirmEmailChange(dto: TokenDto): Promise<void> {
    const tokenRecord = await this.findValidToken(dto.token, UserTokenPurpose.NEW_EMAIL_VERIFY);
    if (!tokenRecord) {
      throw new AppError(AppErrorCode.INVALID_TOKEN, undefined, 400);
    }

    const user = await this.userRepository.findOne({ where: { id: tokenRecord.userId } });

    if (!user || !user.pendingEmail) {
      throw new AppError(AppErrorCode.INVALID_TOKEN, undefined, 400);
    }

    const oldEmail = user.email;
    const newEmail = user.pendingEmail;
    const now = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        UserEntity,
        { id: user.id },
        {
          email: newEmail,
          pendingEmail: null,
          emailVerifiedAt: now,
          globalLogoutAt: now,
        },
      );
      await manager.increment(UserEntity, { id: user.id }, 'tokenVersion', 1);
      await manager.update(UserTokenEntity, { id: tokenRecord.id }, { consumedAt: now });
      await manager.update(
        UserSessionEntity,
        { userId: user.id, revokedAt: IsNull() },
        { revokedAt: now, revokedReason: 'EMAIL_CHANGE' },
      );
    });

    await this.auditLogService.log(AuditAction.EMAIL_CHANGE_CONFIRMED, true, undefined, {
      userId: user.id,
    });

    await this.mailQueueService.enqueueOldEmailChangeNotification(oldEmail, newEmail);
  }

  async setupMfa(userId: string, email: string): Promise<{ otpauthUrl: string; qrData: string }> {
    const { secret, otpauthUrl, qrData } = await this.mfaService.buildSetup(email);
    const encrypted = this.mfaService.encryptSecret(secret);

    const existing = await this.mfaTotpRepository.findOne({ where: { userId } });

    const row = this.mfaTotpRepository.create({
      userId,
      status: UserMfaTotpStatus.PENDING,
      secretCiphertext: encrypted.ciphertext,
      secretIv: encrypted.iv,
      secretTag: encrypted.tag,
      activatedAt: null,
    });

    if (existing) {
      await this.mfaTotpRepository.update(
        { userId },
        {
          status: UserMfaTotpStatus.PENDING,
          secretCiphertext: encrypted.ciphertext,
          secretIv: encrypted.iv,
          secretTag: encrypted.tag,
          activatedAt: null,
        },
      );
    } else {
      await this.mfaTotpRepository.save(row);
    }

    await this.auditLogService.log(AuditAction.MFA_TOTP_SETUP, true, undefined, {
      userId,
    });

    return { otpauthUrl, qrData };
  }

  async activateMfa(userId: string, dto: MfaActivateDto): Promise<void> {
    const mfa = await this.mfaTotpRepository.findOne({ where: { userId } });
    if (!mfa) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, undefined, 400);
    }

    const secret = this.mfaService.decryptSecret(mfa.secretCiphertext, mfa.secretIv, mfa.secretTag);
    if (!this.mfaService.verifyCode(secret, dto.code)) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, undefined, 400);
    }

    const now = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        UserMfaTotpEntity,
        { userId },
        { status: UserMfaTotpStatus.ACTIVE, activatedAt: now },
      );

      await manager.update(
        UserEntity,
        { id: userId },
        { mfaEnabled: true, mfaEnabledAt: now, globalLogoutAt: now },
      );
      await manager.increment(UserEntity, { id: userId }, 'tokenVersion', 1);

      await manager.delete(UserMfaRecoveryCodeEntity, { userId });
      const codes = Array.from({ length: 10 }).map(() => ({
        userId,
        codeHash: sha256Buffer(randomCode(12)),
        createdAt: now,
      }));
      await manager.insert(UserMfaRecoveryCodeEntity, codes);

      await manager.update(
        UserSessionEntity,
        { userId, revokedAt: IsNull() },
        { revokedAt: now, revokedReason: 'MFA_ACTIVATED' },
      );
    });

    await this.auditLogService.log(AuditAction.MFA_TOTP_ACTIVATE, true, undefined, {
      userId,
    });
  }

  async disableMfa(userId: string, dto: MfaDisableDto): Promise<void> {
    const mfa = await this.mfaTotpRepository.findOne({ where: { userId } });
    if (!mfa) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, undefined, 400);
    }

    const secret = this.mfaService.decryptSecret(mfa.secretCiphertext, mfa.secretIv, mfa.secretTag);

    let valid = this.mfaService.verifyCode(secret, dto.codeOrRecovery);

    if (!valid) {
      const codeHash = sha256Buffer(dto.codeOrRecovery);
      const recovery = await this.recoveryRepository.findOne({
        where: { userId, codeHash, usedAt: IsNull() },
      });
      if (recovery) {
        recovery.usedAt = new Date();
        await this.recoveryRepository.save(recovery);
        valid = true;
      }
    }

    if (!valid) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, undefined, 400);
    }

    const now = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        UserEntity,
        { id: userId },
        { mfaEnabled: false, mfaEnabledAt: null, globalLogoutAt: now },
      );
      await manager.increment(UserEntity, { id: userId }, 'tokenVersion', 1);
      await manager.delete(UserMfaTotpEntity, { userId });
      await manager.delete(UserMfaRecoveryCodeEntity, { userId });
      await manager.update(
        UserSessionEntity,
        { userId, revokedAt: IsNull() },
        { revokedAt: now, revokedReason: 'MFA_DISABLED' },
      );
    });

    await this.auditLogService.log(AuditAction.MFA_TOTP_DISABLE, true, undefined, {
      userId,
    });
  }

  async oauthGoogle(
    dto: OauthGoogleDto,
    reqMeta: { ip?: string; userAgent?: string },
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const verified = await this.googleOauthAdapter.verifyIdToken(dto.idToken, dto.nonce);
    if (!verified) {
      await this.auditLogService.log(AuditAction.OAUTH_GOOGLE_LOGIN, false, undefined, {
        meta: { reason: 'invalid_google_token' },
      });
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    const providerSubject = verified.subject;
    const providerEmail = verified.email;

    let oauth = await this.oauthAccountRepository.findOne({
      where: { provider: OauthProvider.GOOGLE, providerSubject },
    });

    let user: UserEntity | null = null;

    if (oauth) {
      user = await this.userRepository.findOne({ where: { id: oauth.userId } });
    }

    if (!user) {
      user = await this.userRepository.findOne({ where: { email: providerEmail } });
    }

    if (!user) {
      user = this.userRepository.create({
        email: providerEmail,
        status: UserStatus.ACTIVE,
        role: UserRole.BUYER,
        emailVerifiedAt: new Date(),
        passwordHash: await this.passwordService.hash(randomUUID()),
        failedLoginCount: 0,
        tokenVersion: 1,
        mfaEnabled: false,
      });
      await this.userRepository.save(user);
    }

    if (!oauth) {
      oauth = this.oauthAccountRepository.create({
        userId: user.id,
        provider: OauthProvider.GOOGLE,
        providerSubject,
        emailAtProvider: providerEmail,
      });
      await this.oauthAccountRepository.save(oauth);
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new AppError(AppErrorCode.INVALID_CREDENTIALS, undefined, 400);
    }

    const issued = await this.issueSession(user, reqMeta, null);

    await this.auditLogService.log(AuditAction.OAUTH_GOOGLE_LOGIN, true, undefined, {
      userId: user.id,
    });

    return issued;
  }

  private async createUserToken(
    userId: string,
    purpose: UserTokenPurpose,
    meta: Record<string, unknown>,
  ): Promise<string> {
    const plainToken = randomToken(48);

    const token = this.userTokenRepository.create({
      userId,
      purpose,
      tokenHash: sha256Buffer(plainToken),
      meta,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    await this.userTokenRepository.save(token);
    return plainToken;
  }

  private async findValidToken(
    plainToken: string,
    purpose: UserTokenPurpose,
  ): Promise<UserTokenEntity | null> {
    return this.userTokenRepository.findOne({
      where: {
        purpose,
        tokenHash: sha256Buffer(plainToken),
        consumedAt: IsNull(),
      },
    }).then((token) => {
      if (!token || token.expiresAt < new Date()) {
        return null;
      }

      return token;
    });
  }

  private async issueSession(
    user: UserEntity,
    reqMeta: { ip?: string; userAgent?: string },
    familyId: string | null,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const refreshToken = randomToken(48);
    const refreshTokenHash = sha256Buffer(refreshToken);
    const resolvedFamilyId = familyId ?? randomUUID();

    const session = this.userSessionRepository.create({
      userId: user.id,
      familyId: resolvedFamilyId,
      refreshTokenHash,
      expiresAt: new Date(Date.now() + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
      createdIp: reqMeta.ip ?? null,
      createdUa: reqMeta.userAgent ?? null,
      lastSeenAt: new Date(),
    });

    await this.userSessionRepository.save(session);

    const accessToken = this.jwtService.signAccessToken({
      sub: user.id,
      tv: user.tokenVersion,
      role: user.role,
    });

    return { accessToken, refreshToken };
  }

  private async handleRefreshReuse(familyId: string, userId: string): Promise<void> {
    const now = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        UserSessionEntity,
        { familyId, revokedAt: IsNull() },
        { revokedAt: now, revokedReason: 'REFRESH_REUSE_DETECTED' },
      );
      await manager.increment(UserEntity, { id: userId }, 'tokenVersion', 1);
      await manager.update(UserEntity, { id: userId }, { globalLogoutAt: now });
    });

    await this.auditLogService.log(AuditAction.REFRESH_REUSE_DETECTED, false, undefined, {
      userId,
      meta: { familyId },
    });
  }

  private async verifyMfaCode(userId: string, code?: string): Promise<boolean> {
    if (!code) {
      return false;
    }

    const mfa = await this.mfaTotpRepository.findOne({ where: { userId } });
    if (!mfa || mfa.status !== UserMfaTotpStatus.ACTIVE) {
      return false;
    }

    const secret = this.mfaService.decryptSecret(mfa.secretCiphertext, mfa.secretIv, mfa.secretTag);
    return this.mfaService.verifyCode(secret, code);
  }
}
