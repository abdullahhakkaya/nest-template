import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTables0021739293300000 implements MigrationInterface {
  name = 'CreateTables0021739293300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email citext NOT NULL UNIQUE,
        pending_email citext UNIQUE,
        email_verified_at timestamptz,
        role user_role_enum NOT NULL DEFAULT 'BUYER',
        status user_status_enum NOT NULL DEFAULT 'PENDING_VERIFICATION',
        password_hash text NOT NULL,
        password_changed_at timestamptz,
        token_version integer NOT NULL DEFAULT 1,
        global_logout_at timestamptz,
        failed_login_count integer NOT NULL DEFAULT 0,
        locked_until timestamptz,
        last_login_at timestamptz,
        mfa_enabled boolean NOT NULL DEFAULT false,
        mfa_enabled_at timestamptz,
        suspended_at timestamptz,
        suspend_reason text,
        deleted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await queryRunner.query(`
      CREATE TRIGGER trg_users_set_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW
      EXECUTE FUNCTION set_updated_at();
    `);

    await queryRunner.query(`
      CREATE TABLE oauth_accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        provider oauth_provider_enum NOT NULL,
        provider_subject text NOT NULL,
        email_at_provider citext,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_oauth_accounts_provider_subject UNIQUE (provider, provider_subject),
        CONSTRAINT uq_oauth_accounts_user_provider UNIQUE (user_id, provider)
      );
    `);

    await queryRunner.query(`
      CREATE TABLE user_tokens (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        purpose user_token_purpose_enum NOT NULL,
        token_hash bytea NOT NULL UNIQUE,
        meta jsonb NOT NULL DEFAULT '{}'::jsonb,
        expires_at timestamptz NOT NULL,
        consumed_at timestamptz,
        created_ip inet,
        created_ua text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_user_tokens_user_purpose_expires
      ON user_tokens(user_id, purpose, expires_at DESC);
    `);

    await queryRunner.query(`
      CREATE TABLE user_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        family_id uuid NOT NULL,
        refresh_token_hash bytea NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        last_seen_at timestamptz,
        rotated_at timestamptz,
        replaced_by_session_id uuid REFERENCES user_sessions(id) ON DELETE SET NULL,
        revoked_at timestamptz,
        revoked_reason text,
        created_ip inet,
        created_ua text,
        device_fingerprint bytea,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_user_sessions_user_family
      ON user_sessions(user_id, family_id);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_user_sessions_user_expires
      ON user_sessions(user_id, expires_at DESC);
    `);

    await queryRunner.query(`
      CREATE TABLE user_mfa_totp (
        user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        status mfa_totp_status_enum NOT NULL DEFAULT 'PENDING',
        secret_ciphertext bytea NOT NULL,
        secret_iv bytea NOT NULL,
        secret_tag bytea NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        activated_at timestamptz
      );
    `);

    await queryRunner.query(`
      CREATE TABLE user_mfa_recovery_codes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        code_hash bytea NOT NULL,
        used_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_user_mfa_recovery_codes_user_code_hash UNIQUE (user_id, code_hash)
      );
    `);

    await queryRunner.query(`
      CREATE TABLE user_password_history (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_user_password_history_user_created
      ON user_password_history(user_id, created_at DESC);
    `);

    await queryRunner.query(`
      CREATE TABLE audit_logs (
        id bigint GENERATED ALWAYS AS IDENTITY,
        user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        action audit_action_enum NOT NULL,
        success boolean NOT NULL,
        correlation_id uuid NOT NULL,
        ip inet,
        user_agent text,
        meta jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (id, created_at)
      ) PARTITION BY RANGE (created_at);
    `);

    await queryRunner.query(`
      CREATE TABLE audit_logs_2026_02
      PARTITION OF audit_logs
      FOR VALUES FROM ('2026-02-01 00:00:00+00') TO ('2026-03-01 00:00:00+00');
    `);

    await queryRunner.query(`
      CREATE INDEX idx_audit_logs_2026_02_user_created
      ON audit_logs_2026_02(user_id, created_at DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_audit_logs_2026_02_action_created
      ON audit_logs_2026_02(action, created_at DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_audit_logs_2026_02_correlation_id
      ON audit_logs_2026_02(correlation_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS audit_logs_2026_02;`);
    await queryRunner.query(`DROP TABLE IF EXISTS audit_logs;`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_user_password_history_user_created;`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_password_history;`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_mfa_recovery_codes;`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_mfa_totp;`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_user_sessions_user_expires;`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_user_sessions_user_family;`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_sessions;`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_user_tokens_user_purpose_expires;`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_tokens;`);
    await queryRunner.query(`DROP TABLE IF EXISTS oauth_accounts;`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_users_set_updated_at ON users;`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS set_updated_at;`);
    await queryRunner.query(`DROP TABLE IF EXISTS users;`);
  }
}
