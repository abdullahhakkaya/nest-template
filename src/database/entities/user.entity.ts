import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { OauthAccountEntity } from './oauth-account.entity';
import { UserMfaRecoveryCodeEntity } from './user-mfa-recovery-code.entity';
import { UserMfaTotpEntity } from './user-mfa-totp.entity';
import { UserPasswordHistoryEntity } from './user-password-history.entity';
import { UserSessionEntity } from './user-session.entity';
import { UserTokenEntity } from './user-token.entity';

export enum UserRole {
  ADMIN = 'ADMIN',
  BUYER = 'BUYER',
}

export enum UserStatus {
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DELETED = 'DELETED',
}

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ type: 'citext', unique: true })
  email!: string;

  @Column({ name: 'pending_email', type: 'citext', nullable: true, unique: true })
  pendingEmail!: string | null;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'user_role_enum',
    default: UserRole.BUYER,
  })
  role!: UserRole;

  @Column({
    type: 'enum',
    enum: UserStatus,
    enumName: 'user_status_enum',
    default: UserStatus.PENDING_VERIFICATION,
  })
  status!: UserStatus;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ name: 'password_changed_at', type: 'timestamptz', nullable: true })
  passwordChangedAt!: Date | null;

  @Column({ name: 'token_version', type: 'integer', default: 1 })
  tokenVersion!: number;

  @Column({ name: 'global_logout_at', type: 'timestamptz', nullable: true })
  globalLogoutAt!: Date | null;

  @Column({ name: 'failed_login_count', type: 'integer', default: 0 })
  failedLoginCount!: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil!: Date | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;

  @Column({ name: 'mfa_enabled', type: 'boolean', default: false })
  mfaEnabled!: boolean;

  @Column({ name: 'mfa_enabled_at', type: 'timestamptz', nullable: true })
  mfaEnabledAt!: Date | null;

  @Column({ name: 'suspended_at', type: 'timestamptz', nullable: true })
  suspendedAt!: Date | null;

  @Column({ name: 'suspend_reason', type: 'text', nullable: true })
  suspendReason!: string | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => OauthAccountEntity, (oauthAccount) => oauthAccount.user)
  oauthAccounts!: OauthAccountEntity[];

  @OneToMany(() => UserTokenEntity, (userToken) => userToken.user)
  tokens!: UserTokenEntity[];

  @OneToMany(() => UserSessionEntity, (session) => session.user)
  sessions!: UserSessionEntity[];

  @OneToOne(() => UserMfaTotpEntity, (totp) => totp.user)
  mfaTotp!: UserMfaTotpEntity;

  @OneToMany(() => UserMfaRecoveryCodeEntity, (recoveryCode) => recoveryCode.user)
  mfaRecoveryCodes!: UserMfaRecoveryCodeEntity[];

  @OneToMany(
    () => UserPasswordHistoryEntity,
    (passwordHistory) => passwordHistory.user,
  )
  passwordHistory!: UserPasswordHistoryEntity[];
}
