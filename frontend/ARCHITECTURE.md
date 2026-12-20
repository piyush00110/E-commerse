# Final Technology Architecture —Status & Migration Plan

Target stack (agreed) vs. current state. The app keeps running at every phase:
each layer is additive with a fallback until its server/config is provided.

| Component | Target | Current | Status |
|---|---|---|---|
| Frontend | Next.js App Router | Next.js 14 App Router | ✅ done |
| Language | TypeScript | TypeScript (strict) | ✅ done |
| UI | Tailwind CSS + shadcn/ui | Tailwind v3 + custom CSS design system; **shadcn primitives added** (`components.json`, `ui/shadcn-button`, `ui/shadcn-card`, `cn` via clsx+tailwind-merge); pricing CTA migrated as reference | 🔄 phase 2: migrate screens page-by-page |
| Animation | Motion | **Motion wired** (`motion/react`) for route transitions; CSS animations remain elsewhere | 🔄 phase 2: component-level motion |
| Backend | Next.js Route Handlers | Route Handlers (`/api/platform/*`, `/api/payments/*`) | ✅ done |
| Database | PostgreSQL | PostgreSQL (Supabase) | ✅ done |
| ORM | Prisma | **Prisma schema + client added** (`prisma/schema.prisma` maps existing tables via `@map`); queries still via Supabase JS | 🔄 phase 2: module-by-module query migration (needs `DATABASE_URL`/`DIRECT_URL`) |
| Cache | Redis | **Cache layer added** (`src/lib/cache.ts`): real Redis when `REDIS_URL` set, memory fallback otherwise; plans API cached 60s + busted on mutation | 🔄 set `REDIS_URL` (Upstash/local) to activate |
| Search | Meilisearch | **Search service added** (`src/lib/search.ts`, `/api/platform/search`): Meilisearch index when `MEILI_HOST` set, Postgres ILIKE fallback today | 🔄 set `MEILI_HOST`, index products |
| Authentication | Auth.js | Supabase Auth (email/password + SSR cookies + session bridge) | ⏳ phase 3: Auth.js dual-run (Credentials/Prisma adapter), then cutover |
| Indian payments | Razorpay | Razorpay (orders, Checkout.js, HMAC webhooks) | ✅ done |
| International payments | Stripe *(subject to merchant eligibility)* | Stripe Checkout + signature-verified webhooks, gated on `STRIPE_SECRET_KEY` | ✅ code done, activate with keys |

## Phases

1. **Phase 1 (done):** Motion, Redis cache layer, Meilisearch service, Prisma schema/client, shadcn foundation — all behind env switches with fallbacks.
2. **Phase 2:** Provide `DATABASE_URL`/`DIRECT_URL`, `REDIS_URL`, `MEILI_HOST`; migrate queries to Prisma module-by-module; replace custom CSS screens with shadcn components; index products into Meilisearch on write.
3. **Phase 3:** Auth.js alongside Supabase Auth (same users table via Prisma adapter), migrate sessions, remove bridge. Stripe stays key-gated until merchant eligibility/active keys exist.

## Runbook

```bash
npm install
npx prisma generate          # after setting DATABASE_URL in .env.local
npm run build && npm run start
# Redis (local):  docker run -p 6379:6379 redis
# Meilisearch:    docker run -p 7700:7700 getmeili/meilisearch
# Then set REDIS_URL / MEILI_HOST and restart — no code changes needed.
```
