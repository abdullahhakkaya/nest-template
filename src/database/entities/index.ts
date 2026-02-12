import { AuditLogEntity } from './audit-log.entity';
import { OauthAccountEntity } from './oauth-account.entity';
import { UserMfaRecoveryCodeEntity } from './user-mfa-recovery-code.entity';
import { UserMfaTotpEntity } from './user-mfa-totp.entity';
import { UserPasswordHistoryEntity } from './user-password-history.entity';
import { UserSessionEntity } from './user-session.entity';
import { UserTokenEntity } from './user-token.entity';
import { UserEntity } from './user.entity';

export const DATABASE_ENTITIES = [
  UserEntity,
  OauthAccountEntity,
  UserTokenEntity,
  UserSessionEntity,
  UserMfaTotpEntity,
  UserMfaRecoveryCodeEntity,
  UserPasswordHistoryEntity,
  AuditLogEntity,
];

export {
  UserEntity,
  OauthAccountEntity,
  UserTokenEntity,
  UserSessionEntity,
  UserMfaTotpEntity,
  UserMfaRecoveryCodeEntity,
  UserPasswordHistoryEntity,
  AuditLogEntity,
};
