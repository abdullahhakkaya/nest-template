import type { EnvVars } from './env.validation';

export const configuration = (env: EnvVars) => ({
  app: {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    trustProxy: env.TRUST_PROXY,
    allowedOrigins: env.ALLOWED_ORIGINS,
    logLevel: env.LOG_LEVEL,
  },
  database: {
    url: env.DATABASE_URL,
    ssl: env.DATABASE_SSL,
    sslRejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED,
    logging: env.DATABASE_LOGGING,
    maxConnections: env.DATABASE_MAX_CONNECTIONS,
    synchronize: false,
  },
  redis: {
    url: env.REDIS_URL || undefined,
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    username: env.REDIS_USERNAME || undefined,
    password: env.REDIS_PASSWORD || undefined,
    tls: env.REDIS_TLS,
  },
  bullmq: {
    prefix: env.BULLMQ_PREFIX,
  },
  security: {
    pepper: env.APP_PEPPER,
    jwtPrivateKeyPath: env.JWT_PRIVATE_KEY_PATH,
    jwtPublicKeyPath: env.JWT_PUBLIC_KEY_PATH,
    jwtKid: env.JWT_KID,
    jwtIssuer: env.JWT_ISSUER,
    jwtAudience: env.JWT_AUDIENCE,
    jwtAccessTtl: env.JWT_ACCESS_TTL,
    refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
    minRequestDurationMs: env.MIN_REQUEST_DURATION_MS,
    mfaEncryptionKey: env.MFA_ENCRYPTION_KEY,
    totpIssuer: env.TOTP_ISSUER,
    googleClientId: env.GOOGLE_CLIENT_ID,
    googleAllowedIssuers: env.GOOGLE_ALLOWED_ISSUERS,
    recaptcha: {
      secret: env.RECAPTCHA_SECRET || env.RECATCHA_SECRET,
      allowedHostnames: env.RECAPTCHA_ALLOWED_HOSTNAMES,
    },
  },
  httpClient: {
    timeoutMs: env.HTTP_CLIENT_TIMEOUT_MS,
    retries: env.HTTP_CLIENT_RETRIES,
  },
  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER || undefined,
    pass: env.SMTP_PASS || undefined,
    from: env.SMTP_FROM,
  },
});
