import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

export enum AuditAction {
  REGISTER = 'REGISTER',
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  LOGOUT_ALL = 'LOGOUT_ALL',
  TOKEN_REFRESH = 'TOKEN_REFRESH',
  REFRESH_REUSE_DETECTED = 'REFRESH_REUSE_DETECTED',
  PASSWORD_FORGOT_REQUESTED = 'PASSWORD_FORGOT_REQUESTED',
  EMAIL_VERIFY_SEND = 'EMAIL_VERIFY_SEND',
  EMAIL_VERIFIED = 'EMAIL_VERIFIED',
  PASSWORD_CHANGE = 'PASSWORD_CHANGE',
  PASSWORD_RESET = 'PASSWORD_RESET',
  EMAIL_CHANGE_REQUEST = 'EMAIL_CHANGE_REQUEST',
  EMAIL_CHANGE_CONFIRMED = 'EMAIL_CHANGE_CONFIRMED',
  MFA_CHANGE = 'MFA_CHANGE',
  MFA_TOTP_SETUP = 'MFA_TOTP_SETUP',
  MFA_TOTP_ACTIVATE = 'MFA_TOTP_ACTIVATE',
  MFA_TOTP_DISABLE = 'MFA_TOTP_DISABLE',
  OAUTH_GOOGLE_LOGIN = 'OAUTH_GOOGLE_LOGIN',
  TOKEN_INVALID = 'TOKEN_INVALID',
  EMAIL_CHANGE = 'EMAIL_CHANGE',
  ACCOUNT_STATUS_CHANGE = 'ACCOUNT_STATUS_CHANGE',
}

@Entity({ name: 'audit_logs' })
export class AuditLogEntity {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id!: string;

  @PrimaryColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({
    type: 'enum',
    enum: AuditAction,
    enumName: 'audit_action_enum',
  })
  action!: AuditAction;

  @Column({ type: 'boolean' })
  success!: boolean;

  @Column({ name: 'correlation_id', type: 'uuid' })
  correlationId!: string;

  @Column({ type: 'inet', nullable: true })
  ip!: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  meta!: Record<string, any> | null;
}
