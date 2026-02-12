import { z } from 'zod';

const toBoolean = (value: string): boolean => value.toLowerCase() === 'true';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  DATABASE_URL: z.string().url(),
  DATABASE_SSL: z
    .string()
    .default('false')
    .transform(toBoolean),
  DATABASE_SSL_REJECT_UNAUTHORIZED: z
    .string()
    .default('false')
    .transform(toBoolean),
  DATABASE_LOGGING: z
    .string()
    .default('false')
    .transform(toBoolean),
  DATABASE_MAX_CONNECTIONS: z.coerce.number().int().positive().default(20),

  REDIS_URL: z.string().url().optional(),
  REDIS_HOST: z.string().min(1).optional(),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_USERNAME: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_TLS: z
    .string()
    .default('false')
    .transform(toBoolean),
  BULLMQ_PREFIX: z.string().min(1).default('auth-template'),

  ALLOWED_ORIGINS: z
    .string()
    .min(1)
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: z
    .string()
    .default('false')
    .transform(toBoolean),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  APP_PEPPER: z.string().min(1),
  JWT_PRIVATE_KEY_PATH: z.string().min(1),
  JWT_PUBLIC_KEY_PATH: z.string().min(1),
  JWT_KID: z.string().min(1),
  JWT_ISSUER: z.string().default('auth-template'),
  JWT_AUDIENCE: z.string().default('auth-template-client'),
  JWT_ACCESS_TTL: z.string().default('10m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  MIN_REQUEST_DURATION_MS: z.coerce.number().int().positive().default(1000),
  MFA_ENCRYPTION_KEY: z.string().min(32),
  TOTP_ISSUER: z.string().default('AuthTemplate'),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_ALLOWED_ISSUERS: z
    .string()
    .default('https://accounts.google.com,accounts.google.com')
    .transform((value) =>
      value
        .split(',')
        .map((issuer) => issuer.trim())
        .filter(Boolean),
    ),
  RECAPTCHA_SECRET: z.string().optional(),
  RECATCHA_SECRET: z.string().optional(),
  RECAPTCHA_ALLOWED_HOSTNAMES: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((hostname) => hostname.trim())
        .filter(Boolean),
    ),
  HTTP_CLIENT_TIMEOUT_MS: z.coerce.number().int().positive().default(3000),
  HTTP_CLIENT_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_SECURE: z
    .string()
    .default('false')
    .transform(toBoolean),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().email(),
}).superRefine((value, ctx) => {
  if (!value.RECAPTCHA_SECRET && !value.RECATCHA_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['RECAPTCHA_SECRET'],
      message: 'RECAPTCHA_SECRET (or RECATCHA_SECRET) is required',
    });
  }

  if (!value.REDIS_URL && !value.REDIS_HOST) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['REDIS_URL'],
      message: 'REDIS_URL or REDIS_HOST is required',
    });
  }
});

export type EnvVars = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvVars {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const errors = parsed.error.errors
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${errors}`);
  }

  return parsed.data;
}
