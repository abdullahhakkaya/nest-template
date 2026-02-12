# Frontend Guide (Next.js) - Auth Backend Test Arayuzu

Bu dokumanin amaci, mevcut NestJS auth backend endpointlerini test etmek icin sifirdan bir Next.js frontend test ortami gelistirmektir.

Bu rehber, urun UI degil; yalnizca endpointleri hizli ve sistematik test edecek bir panel hedefler.

## 1) Hedef

Next.js tabanli bir test arayuzu gelistir:

- Tum auth endpointlerine form tabanli istek atabilsin
- Header/cookie/bearer akisini dogru yonetsin
- Response ve hata detaylarini goruntuleyebilsin
- Korunan endpointlerde token yonetimini yapabilsin
- Recaptcha gereken endpointler icin token uretebilsin

## 2) Onemli Backend Gercekleri

Backend davranisina gore frontend su kurallara uymali:

- Access token body ile doner (`accessToken`)
- Refresh token `__Host-rt` cookie ile doner (`HttpOnly`, `Secure`, `SameSite=Strict`)
- Refresh endpoint cookie’den okur, body beklemez
- Bircok endpoint `X-Recaptcha-Token` ister
- Hata mesajlari genelde generic doner:
- `Invalid request`
- `Invalid credentials`
- `Invalid token`
- `An error occurred`

## 3) Kritik Lokal Test Notu (Cookie)

Refresh cookie `Secure=true` oldugu icin duz `http` uzerinde browser cookie’yi set etmez.

Bu nedenle refresh/logout cookie akisini test etmek icin:

- Ya frontend ve backend’i `https` uzerinde calistir
- Ya da sadece lokal test icin backendde secure cookie flagini ortam bazli esnet (onerilmez, gecici)

Not: `SameSite=Strict` kullaniliyor. Site bazli ayni host yapisinda test et (en sagliklisi ayni domain/scheme).

## 4) Frontend Teknoloji Onerisi

- Next.js 14+ (App Router)
- TypeScript
- Basit UI (Tailwind opsiyonel)
- Fetch API (veya Axios) + tek merkez API client
- Durum yonetimi: React state yeterli (gerekirse Zustand)

## 5) Frontend Proje Kurulumu

```bash
npx create-next-app@latest auth-test-frontend --ts --eslint --app
cd auth-test-frontend
npm install uuid
```

## 6) Frontend .env Degiskenleri

`.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=https://localhost:3000
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=YOUR_RECAPTCHA_V3_SITE_KEY
NEXT_PUBLIC_GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID
```

## 7) Klasor Yapisi Onerisi

```text
src/
  app/
    page.tsx
    auth/
      page.tsx
  components/
    forms/
      RegisterForm.tsx
      LoginForm.tsx
      RefreshForm.tsx
      LogoutForm.tsx
      ForgotForm.tsx
      VerifySendForm.tsx
      VerifyConfirmForm.tsx
      ResetPasswordForm.tsx
      EmailChangeRequestForm.tsx
      EmailChangeConfirmForm.tsx
      OAuthGoogleForm.tsx
      MfaSetupForm.tsx
      MfaActivateForm.tsx
      MfaDisableForm.tsx
    common/
      ResponseViewer.tsx
      AuthTokenPanel.tsx
  lib/
    api-client.ts
    auth-store.ts
    recaptcha.ts
    google-oauth.ts
    types.ts
```

## 8) API Client Kurallari

Tek bir `api-client.ts` yaz:

- `baseURL = NEXT_PUBLIC_API_BASE_URL`
- Tum isteklerde `credentials: 'include'`
- JSON body + `Content-Type: application/json`
- Istek basina `x-correlation-id` gonder (istege bagli ama faydali)
- Bearer gerekiyorsa `Authorization: Bearer ...` ekle
- Recaptcha gereken endpointlerde `X-Recaptcha-Token` ekle

Tum response’lari standart parse et:

- `status`
- `headers`
- `body`
- `durationMs`

## 9) Auth State (Frontend)

`auth-store.ts`:

- `accessToken` state
- `setAccessToken(token)`
- `clearAccessToken()`
- Opsiyonel: son response, son error

Not: Refresh token frontend JS tarafindan okunamaz (HttpOnly). Bu dogru davranistir.

## 10) Endpoint Test Matrisi

Asagidaki endpointler icin ayri form/aksiyon olustur:

- `POST /auth/register` (recaptcha)
- `POST /auth/login` (recaptcha)
- `POST /auth/refresh` (cookie)
- `POST /auth/logout` (cookie)
- `POST /auth/logout-all` (bearer)
- `GET /auth/me` (bearer)
- `POST /auth/password/forgot` (recaptcha header yolla)
- `POST /auth/email/verify/send` (recaptcha header yolla)
- `POST /auth/email/verify/confirm`
- `POST /auth/password/reset` (recaptcha header yolla)
- `POST /auth/email/change/request` (bearer)
- `POST /auth/email/change/confirm`
- `POST /auth/oauth/google` (recaptcha + idToken + nonce)
- `POST /auth/mfa/totp/setup` (bearer)
- `POST /auth/mfa/totp/activate` (bearer)
- `POST /auth/mfa/totp/disable` (bearer)

## 11) Recaptcha v3 Entegrasyonu

`recaptcha.ts`:

- Google script yukle: `https://www.google.com/recaptcha/api.js?render=<site_key>`
- `grecaptcha.execute(siteKey, { action })` ile token al
- Action endpointe gore dogru olmali:
- `register`, `login`, `oauth-google`
- `forgot`, `send`, `reset` (servis tarafinda bunlar bekleniyor)

Tokeni header’a koy:

`X-Recaptcha-Token: <token>`

## 12) Google OAuth Test Akisi

Bu backend callback route kullanmiyor, dogrudan:

- `POST /auth/oauth/google`
- body: `{ idToken, nonce }`

Frontendde Google Identity Services ile `idToken` al, nonce uret ve sakla, sonra bu endpointe gonder.

## 13) UI Ekran Onerisi

Tek sayfada bolumler:

- Public Auth islemleri (register/login/oauth/forgot/send/confirm/reset)
- Session islemleri (refresh/logout/logout-all/me)
- MFA islemleri (setup/activate/disable)
- Email change islemleri
- Token paneli:
- mevcut access token
- clear token butonu
- response paneli:
- status code
- body pretty json
- response headers
- elapsed time

## 14) Beklenen Hata Davranisini Dogru Goster

Frontendde backend generic hata tasarimini bozma:

- `400 Invalid credentials` her login failure icin ayni
- `400 Invalid request` validasyon veya recaptcha fail gibi durumlar
- `500 An error occurred` ic hata

UI’da teknik stack trace bekleme; correlationId goruntulemek faydali.

## 15) Test Senaryolari (Minimum)

1. Register + Login basarili
2. Login hatali sifre -> `Invalid credentials`
3. Me endpointi bearer ile basarili
4. Refresh cookie var/yok senaryolari
5. Forgot endpointi her durumda `200 OK` davranisi
6. Email verify token invalid -> `Invalid token`
7. Password reset policy ihlali -> `Invalid request`
8. MFA setup -> activate -> disable akisi
9. OAuth google invalid idToken -> `Invalid credentials`
10. Rate limit asimi -> `429 Too many requests.`

## 16) Docker ile Frontend (Opsiyonel)

Istersen frontendi de containerize et. Ancak backend API ayrica ayakta olmali.

Minimal komut:

```bash
npm run dev
```

veya production:

```bash
npm run build
npm run start
```

## 17) Kabul Kriterleri (Done Definition)

- Tum endpointler UI uzerinden manuel tetiklenebiliyor
- Bearer/cookie akislari calisiyor
- Recaptcha token header dogru gonderiliyor
- Hata/success response’lari ham haliyle gorulebiliyor
- En az 10 temel smoke senaryosu test edildi
- README veya bu dosya uzerinden baska gelistirici 30 dk icinde ayaga kaldirabiliyor

## 18) Gelistiriciye Son Not

Bu panel bir urun UI degil; API kontratini hizli dogrulama aracidir.
Kod okunur, moduler ve sade olsun. En kritik hedef: endpoint test kapsami ve hata gorunurlugu.
