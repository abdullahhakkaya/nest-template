# Comprehensive Testing Checklist

## Build and static checks

- `npm run build`
- `npm run lint`

## Unit tests (fast)

- Password policy and hashing helpers
- Refresh rotation and reuse detection logic
- Enumeration-safe forgot/send behavior
- Token-version invalidation guards
- MFA activate/disable core paths
- reCAPTCHA guard behavior

## E2E pipeline tests (no external infra)

- ValidationPipe behavior (`whitelist=true`, `forbidNonWhitelisted=true`)
- Correlation id middleware header propagation
- Global exception filter generic 400/500 output

## Full integration tests (requires docker services)

Prerequisites:

- `docker compose up -d postgres redis`
- API + worker running
- migrations applied

Scenarios:

- Register/login/refresh/logout cookie contract
- Refresh token rotation + reuse detection side effects
- Enumeration-safe forgot and verify-send timing parity
- Token confirm flows for email verify and password reset
- Email change request/confirm with logout-all effects
- MFA setup/activate/disable + exactly 10 recovery codes
- Google OAuth with invalid token and nonce mismatch paths
- BullMQ mail jobs consumed by worker

## Security regression set

- CORS allowlist enforcement
- Rate-limit thresholds by IP/user key
- Recaptcha failure mapped to generic failures
- Internal errors never leak stack/details
