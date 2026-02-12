import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogService } from '../audit/audit-log.service';
import { AuditLogEntity } from '../database/entities/audit-log.entity';
import { OauthAccountEntity } from '../database/entities/oauth-account.entity';
import { UserMfaRecoveryCodeEntity } from '../database/entities/user-mfa-recovery-code.entity';
import { UserMfaTotpEntity } from '../database/entities/user-mfa-totp.entity';
import { UserPasswordHistoryEntity } from '../database/entities/user-password-history.entity';
import { UserSessionEntity } from '../database/entities/user-session.entity';
import { UserTokenEntity } from '../database/entities/user-token.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AuthController } from './auth.controller';
import { AdminMfaPolicyGuard } from './guards/admin-mfa-policy.guard';
import { AuthService } from './services/auth.service';
import { MailQueueService } from './services/mail-queue.service';
import { MfaService } from './services/mfa.service';
import { QueueModule } from '../queue/queue.module';
import { IntegrationsModule } from '../integrations/integrations.module';

@Module({
  imports: [
    QueueModule,
    IntegrationsModule,
    TypeOrmModule.forFeature([
      UserEntity,
      UserTokenEntity,
      UserSessionEntity,
      UserMfaTotpEntity,
      UserMfaRecoveryCodeEntity,
      UserPasswordHistoryEntity,
      OauthAccountEntity,
      AuditLogEntity,
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, MailQueueService, MfaService, AuditLogService, AdminMfaPolicyGuard],
})
export class AuthModule {}
