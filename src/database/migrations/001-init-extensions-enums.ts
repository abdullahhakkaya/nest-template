import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitExtensionsEnums0011739293200000 implements MigrationInterface {
  name = 'InitExtensionsEnums0011739293200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

    await queryRunner.query(`
      CREATE TYPE user_role_enum AS ENUM ('ADMIN', 'BUYER');
    `);

    await queryRunner.query(`
      CREATE TYPE user_status_enum AS ENUM (
        'PENDING_VERIFICATION',
        'ACTIVE',
        'SUSPENDED',
        'DELETED'
      );
    `);

    await queryRunner.query(`
      CREATE TYPE oauth_provider_enum AS ENUM ('GOOGLE');
    `);

    await queryRunner.query(`
      CREATE TYPE user_token_purpose_enum AS ENUM (
        'EMAIL_VERIFY',
        'PASSWORD_RESET',
        'NEW_EMAIL_VERIFY'
      );
    `);

    await queryRunner.query(`
      CREATE TYPE mfa_totp_status_enum AS ENUM ('PENDING', 'ACTIVE');
    `);

    await queryRunner.query(`
      CREATE TYPE audit_action_enum AS ENUM (
        'LOGIN',
        'LOGOUT',
        'TOKEN_REFRESH',
        'PASSWORD_CHANGE',
        'MFA_CHANGE',
        'EMAIL_CHANGE',
        'ACCOUNT_STATUS_CHANGE'
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TYPE IF EXISTS audit_action_enum;`);
    await queryRunner.query(`DROP TYPE IF EXISTS mfa_totp_status_enum;`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_token_purpose_enum;`);
    await queryRunner.query(`DROP TYPE IF EXISTS oauth_provider_enum;`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_status_enum;`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_role_enum;`);
  }
}
