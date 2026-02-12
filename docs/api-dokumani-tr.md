# Auth API Dokümantasyonu (Türkçe)

Bu doküman, mevcut backend implementasyonuna göre hazırlanmıştır.

## 1) Genel Bilgiler

- Base URL (lokal): `http://localhost:3000`
- Swagger: `GET /docs`
- İçerik tipi: `application/json`
- Versiyon: bu doküman kod tabanındaki mevcut durumu anlatır

## 2) Kimlik Doğrulama

- Access Token: `Authorization: Bearer <JWT>`
- Refresh Token: `__Host-rt` isimli `HttpOnly` cookie
- Refresh cookie ayarları:
- `HttpOnly=true`
- `Secure=true`
- `SameSite=Strict`
- `Path=/`

## 3) Ortak Güvenlik Davranışları

- ValidationPipe:
- `whitelist=true`
- `forbidNonWhitelisted=true`
- `transform=true`
- Helmet aktif
- CORS allowlist `ALLOWED_ORIGINS` üzerinden
- Her isteğe `x-correlation-id` atanır (varsa gelen header korunur)
- IP çözümleme `TRUST_PROXY` ve `x-forwarded-for` ile

## 4) Hata Formatı

Tüm hatalar global filter ile tek formatta döner:

```json
{
  "statusCode": 400,
  "message": "Invalid request",
  "correlationId": "uuid",
  "path": "/auth/login",
  "timestamp": "2026-02-11T23:49:16.116Z"
}
```

Hariciye dönen temel mesajlar:

- `Invalid request`
- `Invalid credentials`
- `Invalid token`
- `Authentication required.`
- `You do not have access to this resource.`
- `Too many requests.`
- `An error occurred`

## 5) Rate Limit Kuralları

- `POST /auth/login`
- IP bazlı: `5 / 60 sn`
- Kullanıcı anahtarı (email) bazlı: `5 / 15 dk`
- `POST /auth/password/forgot`
- IP bazlı: `3 / 5 dk`
- `POST /auth/email/verify/send`
- IP bazlı: `3 / 5 dk`
- `POST /auth/email/verify/confirm`
- IP bazlı: `3 / 5 dk` (verify aksiyonu)
- `POST /auth/register`
- IP bazlı: `3 / 30 dk`

## 6) reCAPTCHA Kuralları

Header:

- `X-Recaptcha-Token: <token>`

Doğrulama koşulları:

- `success === true`
- `action` beklenen action ile aynı
- `score >= 0.7`
- `challenge_ts` son 2 dakika içinde
- `hostname` allowlist (`RECAPTCHA_ALLOWED_HOSTNAMES`) ile uyumlu (liste boşsa gevşek mod)

reCAPTCHA zorunlu endpointler:

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/oauth/google`

Not:

- `POST /auth/password/forgot`, `POST /auth/email/verify/send`, `POST /auth/password/reset` endpointlerinde recaptcha guard değil servis içi `verifySoft` kullanılır.

## 7) Şifre Politikası

Regex:

`^(?=.{8,72}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[^ \t\r\n]+$`

Koşullar:

- Min 8, max 72 karakter
- En az 1 küçük harf
- En az 1 büyük harf
- En az 1 rakam
- En az 1 özel karakter
- Boşluk/tab/yeni satır yok

## 8) JWT Özeti

- Algoritma: `RS256`
- Header `kid`: `JWT_KID`
- Claimler:
- `sub` (user id)
- `tv` (token version)
- `role` (opsiyonel)
- `iat`, `exp`
- Doğrulama:
- `issuer` ve `audience` kontrol edilir
- `tv` kullanıcı `token_version` ile eşleşmeli
- `global_logout_at` sonrası tokenlar geçersiz

## 9) Endpoint Sözleşmesi

## 9.1 Auth

### POST `/auth/register`

- Guard: `RecaptchaGuard`, `RateLimitGuard`
- Header: `X-Recaptcha-Token`
- Body:

```json
{
  "email": "user@example.com",
  "password": "StrongPass1!"
}
```

- Başarılı:
- `201`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid request`
- `500 An error occurred`

### POST `/auth/login`

- Guard: `RecaptchaGuard`, `RateLimitGuard`
- Header: `X-Recaptcha-Token`
- Body:

```json
{
  "email": "user@example.com",
  "password": "StrongPass1!",
  "mfaCode": "123456"
}
```

- Başarılı:
- `200`
- Body:

```json
{
  "accessToken": "jwt",
  "expiresInSeconds": 600
}
```

- Ayrıca `Set-Cookie: __Host-rt=...`
- Hata:
- `400 Invalid credentials`

### POST `/auth/refresh`

- Cookie: `__Host-rt`
- Body yok
- Başarılı:
- `200`
- Body:

```json
{
  "accessToken": "jwt",
  "expiresInSeconds": 600
}
```

- Ayrıca rotate edilmiş yeni refresh cookie döner
- Hata:
- `400 Invalid credentials`
- Hata halinde refresh cookie temizlenir

### POST `/auth/logout`

- Cookie: `__Host-rt`
- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Refresh cookie temizlenir

### POST `/auth/logout-all`

- Guard: `JwtAuthGuard`, `ActiveUserGuard`
- Header: `Authorization: Bearer <token>`
- Başarılı:
- `200`
- Body: `{ "message": "OK" }`

### GET `/auth/me`

- Guard: `JwtAuthGuard`, `ActiveUserGuard`
- Header: `Authorization: Bearer <token>`
- Başarılı:
- `200`
- Body:

```json
{
  "id": "uuid",
  "email": "user@example.com",
  "role": "BUYER",
  "status": "ACTIVE",
  "mfaEnabled": false
}
```

## 9.2 Şifre ve Email

### POST `/auth/password/forgot`

- Guard: `RateLimitGuard`
- Min süre interceptor: aktif (`EnforceMinDuration`)
- Header: `X-Recaptcha-Token` (servis içinde soft verify)
- Body:

```json
{
  "email": "user@example.com"
}
```

- Cevap:
- `200`
- Body: `{ "message": "OK" }`
- Enumeration-safe yaklaşım uygulanır

### POST `/auth/email/verify/send`

- Guard: `RateLimitGuard`
- Min süre interceptor: aktif
- Header: `X-Recaptcha-Token` (servis içinde soft verify)
- Body:

```json
{
  "email": "user@example.com"
}
```

- Cevap:
- `200`
- Body: `{ "message": "OK" }`

### POST `/auth/email/verify/confirm`

- Guard: `RateLimitGuard`
- Body:

```json
{
  "token": "plain-token-value"
}
```

- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid token`

### POST `/auth/password/reset`

- Header: `X-Recaptcha-Token` (servis içinde soft verify)
- Body:

```json
{
  "token": "plain-token-value",
  "newPassword": "NewStrongPass1!"
}
```

- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid token`
- `500 An error occurred`

### POST `/auth/email/change/request`

- Guard: `JwtAuthGuard`, `ActiveUserGuard`
- Header: `Authorization: Bearer <token>`
- Body:

```json
{
  "newEmail": "new-email@example.com"
}
```

- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid request`

### POST `/auth/email/change/confirm`

- Body:

```json
{
  "token": "plain-token-value"
}
```

- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid token`

## 9.3 Google OAuth

### POST `/auth/oauth/google`

- Guard: `RecaptchaGuard`
- Header: `X-Recaptcha-Token`
- Body:

```json
{
  "idToken": "google-id-token",
  "nonce": "nonce-value"
}
```

- Başarılı:
- `200`
- Body:

```json
{
  "accessToken": "jwt",
  "expiresInSeconds": 600
}
```

- Ayrıca `Set-Cookie: __Host-rt=...`
- Hata:
- `400 Invalid credentials`

## 9.4 MFA

### POST `/auth/mfa/totp/setup`

- Tag: `MFA`
- Guard: `JwtAuthGuard`, `ActiveUserGuard`
- Header: `Authorization: Bearer <token>`
- Başarılı:
- `200`
- Body:

```json
{
  "otpauthUrl": "otpauth://totp/...",
  "qrData": "data:image/png;base64,..."
}
```

### POST `/auth/mfa/totp/activate`

- Tag: `MFA`
- Guard: `JwtAuthGuard`, `ActiveUserGuard`
- Header: `Authorization: Bearer <token>`
- Body:

```json
{
  "code": "123456"
}
```

- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid request`

### POST `/auth/mfa/totp/disable`

- Tag: `MFA`
- Guard: `JwtAuthGuard`, `ActiveUserGuard`
- Header: `Authorization: Bearer <token>`
- Body:

```json
{
  "codeOrRecovery": "123456-or-recovery-code"
}
```

- Başarılı:
- `200`
- Body: `{ "message": "OK" }`
- Hata:
- `400 Invalid request`

## 10) Davranış Notları

- Refresh token ve user token değerleri düz metin saklanmaz, hash saklanır.
- Refresh reuse tespitinde session family revoke edilir, token version artırılır.
- `forgot` ve `verify/send` yollarında dummy work ve min duration ile enumeration riski azaltılır.
- Audit log kayıtları güvenlik olayları için tutulur.

## 11) Örnek cURL

Kayıt:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -H "X-Recaptcha-Token: <token>" \
  -d '{"email":"user@example.com","password":"StrongPass1!"}'
```

Login:

```bash
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -H "X-Recaptcha-Token: <token>" \
  -d '{"email":"user@example.com","password":"StrongPass1!"}'
```

Me:

```bash
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer <access-token>"
```
