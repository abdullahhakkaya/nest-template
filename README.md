# Auth Backend Template (NestJS + TypeORM)

Production-grade auth temelini sunan, API ve Worker ayrılmış bir backend template.

## Ne Sağlar?

- NestJS + TypeORM + PostgreSQL
- Redis tabanlı rate-limit + BullMQ queue altyapısı
- Ayrı worker process (mail job tüketimi)
- RS256 JWT altyapısı (`kid` destekli)
- reCAPTCHA v3 guard akışı
- Global exception filter (hata sızıntısını engelleyen generic cevaplar)
- Correlation-id ve yapılandırılmış JSON log
- Swagger dokümantasyonu (`/docs`)

## Mimari

- `src/main.ts`: HTTP API process
- `src/worker.ts`: BullMQ worker process
- DB: PostgreSQL (migration tabanlı)
- Queue + rate-limit: Redis

Bu template managed servislerle (Supabase + Upstash) kullanılacak şekilde hazırdır.

## Teknoloji Yığını

- Node.js 20+
- NestJS 11
- TypeORM 0.3
- PostgreSQL
- Redis / BullMQ
- Docker / Docker Compose

## Hızlı Başlangıç

1. Env dosyası oluştur:

```bash
cp .env.example .env
```

2. JWT key üret:

```bash
./scripts/generate-keys.sh
```

Üretilen dosyalar:

- `secrets/jwtRS256.key`
- `secrets/jwtRS256.key.pub`

3. Migration çalıştır:

```bash
npm run migration:run
```

4. Servisleri ayağa kaldır:

```bash
docker compose up -d --build
```

5. Swagger:

- `http://localhost:3000/docs`

## Docker Servisleri

Bu compose dosyası yalnızca uygulama servislerini çalıştırır:

- `api`
- `worker`

Postgres ve Redis dış managed servislerden (ör. Supabase / Upstash) beklenir.

## Managed Servis Ayarları

## Supabase (Postgres)

- `DATABASE_URL`: Supabase connection string
- `DATABASE_SSL=true`
- `DATABASE_SSL_REJECT_UNAUTHORIZED=false` (özel CA yönetmiyorsan)

## Upstash (Redis)

- `REDIS_URL=rediss://...`
- `REDIS_TLS=true`
- `REDIS_URL` varsa `REDIS_HOST/PORT/USERNAME/PASSWORD` doldurmak zorunlu değildir

## Çalıştırma Komutları

## Local geliştirme

```bash
npm run start:dev
npm run start:worker:dev
```

## Production process

```bash
npm run start:prod
npm run start:worker
```

## Test Komutları

```bash
npm run test:unit
npm run test:e2e
npm run test:all
```

Kapsam:

- Unit: auth/security çekirdek davranışları
- E2E (pipeline): validation, correlation-id, global error response
- Contract E2E iskeleti: `test/e2e/auth-contract.skeleton.e2e-spec.ts`

## Dokümantasyon

- Türkçe API dokümanı: `docs/api-dokumani-tr.md`
- Test checklist: `docs/testing-checklist.md`
- Frontend test panel rehberi: `frontend-guide.md`

## BullMQ Mail Job İsimleri

Queue adı: `mail`

- `MAIL_SEND_EMAIL_VERIFY`
- `MAIL_SEND_PASSWORD_RESET`
- `MAIL_SEND_NEW_EMAIL_VERIFY`
- `MAIL_NOTIFY_OLD_EMAIL_CHANGE`

## Audit Partition Notu

`audit_logs` partition tablosu raw SQL migration ile yönetilir.
Her ay için yeni partition migration eklenmelidir.

Örnek şablon: mevcut README geçmişi + migration dosya yapısı.

## Güvenlik Notları

- TypeORM `synchronize` daima `false`
- Refresh token ve user tokenlar hashlenmiş saklanır
- Global exception cevapları generic tutulur
- Mail loglarında alıcı email maskelenir

## Troubleshooting

## `ERR_SSL_PROTOCOL_ERROR` (frontend -> backend)

Sebep: frontend `https://localhost:3000` çağırıyor ama backend HTTP.

Çözüm:

- frontend base URL'i `http://localhost:3000` yap
- cookie tabanlı refresh akışı için HTTPS gereksinimini unutma (`Secure` cookie)

## `Origin not allowed by CORS`

Sebep: frontend origin `ALLOWED_ORIGINS` içinde değil.

Çözüm:

- `.env` içinde originleri birebir ekle:
- örn `ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001`

## Migration/DNS hataları

Sebep: dış servis DNS/erişim problemi.

Kontrol:

- Supabase host doğru mu
- Upstash host doğru mu
- Ağ/VPN/firewall engeli var mı

## Faydalı Operasyon Komutları

```bash
docker compose ps
docker compose logs -f api worker
npm run migration:run
```
