import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandAuditActionEnum0031739293400000 implements MigrationInterface {
  name = 'ExpandAuditActionEnum0031739293400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const values = [
      'REGISTER',
      'LOGIN_SUCCESS',
      'LOGIN_FAILED',
      'LOGOUT_ALL',
      'REFRESH_REUSE_DETECTED',
      'PASSWORD_FORGOT_REQUESTED',
      'EMAIL_VERIFY_SEND',
      'EMAIL_VERIFIED',
      'PASSWORD_RESET',
      'EMAIL_CHANGE_REQUEST',
      'EMAIL_CHANGE_CONFIRMED',
      'MFA_TOTP_SETUP',
      'MFA_TOTP_ACTIVATE',
      'MFA_TOTP_DISABLE',
      'OAUTH_GOOGLE_LOGIN',
      'TOKEN_INVALID',
    ];

    for (const value of values) {
      await queryRunner.query(`ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS '${value}';`);
    }
  }

  public async down(): Promise<void> {
    // PostgreSQL enum values cannot be safely removed without recreating type.
  }
}
