# Multi-Tenant E-Commerce & SaaS Plan Purchasing Platform

Production-ready layer added **alongside** the existing storefront (buyer/seller/admin
product flows are untouched). Stack: Next.js 14 App Router · TypeScript · Tailwind v3
(platform UI only, preflight off so legacy CSS is unaffected) · Supabase (Postgres + Auth) ·
Razorpay **and** Stripe.

## Folder structure (platform additions)

```
frontend/
  supabase/migrations/20261220000000_platform_saas.sql   # full schema + RLS + seeds
  src/
    middleware.ts                                        # tenant host routing + www→apex
    lib/platform/
      types.ts        constants.ts (slugs/demo plans)   schemas.ts (Zod)
      pricing.ts      supabase-server.ts (SSR/admin/auth gate)
      billing-server.ts (webhook HMAC, DNS verify, activation)
      data.ts (client fetchers)  invoice.ts (jsPDF)
    components/platform/
      ui.tsx (shell, modals, meters)  PlanBuilder.tsx  CheckoutPanel.tsx  SessionBridge.tsx
    app/
      (saas)/pricing  (saas)/subscribe  (saas)/builder    # public plan purchase
      dashboard/            page · profile · billing · plan · builder · domains · store
      admin/                page · users · plans · domains · orders · settings
      store/[slug]/         tenant storefront (middleware rewrite target)
      api/platform/
        plans[/[id]]  addons  coupons[/validate]  checkout[/verify]  me  profile
        domains[/check-slug]  subscription  session
        admin[/impersonate]   webhooks/razorpay  webhooks/stripe
```

## Setup

```bash
cd frontend && npm install
cp .env.example .env.local   # fill Supabase + gateway keys (see below)
# 1) Apply the migration (Supabase SQL editor, or:)
npx supabase db push         # after linking your project
# 2) Promote yourself:  update public.users set role='super_admin' where email='you@…'  (or SUPER_ADMIN_EMAILS)
npm run dev                  # http://localhost:3000  →  tenant demo: http://mybrand.localhost:3000 (after claiming the slug)
```

### Environment variables (`.env.example` is canonical)

| Var | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY` | browser + SSR client |
| `SUPABASE_SERVICE_ROLE_KEY` | **server-only**; webhooks, pricing, activation |
| `NEXT_PUBLIC_ROOT_DOMAIN` | apex for `<slug>.<root>` (default `yourdomain.com`) |
| `SUPER_ADMIN_EMAILS` (+ legacy `NEXT_PUBLIC_ADMIN_EMAILS`) | boss allowlist |
| `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`, `RAZORPAY_CURRENCY` | Razorpay |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe |
| `SMTP_*` | invoice/account mail (optional in starter) |

Without `SUPABASE_SERVICE_ROLE_KEY`/migration the UI still renders with demo presets
and APIs return clear `503` setup errors — payments are never silently faked.

## Multi-tenancy: subdomains & custom domains

**How it works:** `src/middleware.ts` inspects `Host`:
`<slug>.yourdomain.com` (or `<slug>.localhost` in dev) → rewrite to `/store/<slug>…`,
with `x-tenant-slug` header. Reserved labels (`admin api www app mail login dashboard
support auth webhook(s) …`, plus rows in `reserved_slugs`) never resolve to tenants.
`www.` 308-redirects to the apex. Unknown custom hosts are looked up in
`domains.custom_domain` (verified rows only) via PostgREST and rewritten the same way.

### DNS + Vercel (production)

1. **Wildcard subdomain:** in your DNS provider add
   `*.yourdomain.com  CNAME  cname.vercel-dns.com` (TTL 300). Also keep the apex
   `yourdomain.com CNAME/A` pointing at Vercel.
2. **Vercel project → Settings → Domains:** add `yourdomain.com` and `*.yourdomain.com`.
   Vercel issues wildcard TLS automatically. (Custom domains added per-tenant below
   can be attached here too, or via the Vercel Domains API.)
3. **Custom domain (tenant):** user connects it in Dashboard → Domains. We issue a
   TXT token at `_pf-verify.<domain>`; the user adds it plus
   `CNAME <domain> → target.yourdomain.com` (subdomain) or an A-record to Vercel.
   “Verify DNS” checks CNAME/TXT server-side (`dns.resolveCname/resolveTxt`), then
   `verification_status='verified'`, `ssl_status='active'`.

Local dev: `http://mybrand.localhost:3000` — no hosts-file edits needed (`demo` is a reserved slug).

## Plans, builder & checkout flow

- **Super Admin → Plans:** visual CRUD — create/edit/duplicate/archive/delete, drag-reorder,
  billing cycle (one-time/monthly/yearly/custom days), INR/USD, compare-at price, limits
  (`max_products/seats/storage_mb/orders`, `-1` = unlimited) and feature flags
  (`custom_domain, white_label, analytics, priority_support`) — zero hardcoded values in UI.
- **Custom builder** (`/builder`, Dashboard → Builder): preset base (or none) + sliders for
  seats/storage/products + module toggles/quantities, live price via shared `pricing.ts`.
- **Checkout:** coupon validated server-side → pending `subscription_orders` row →
  Razorpay order (Checkout.js) or Stripe Checkout Session → **webhook** (HMAC verified:
  Razorpay `payment.captured/order.paid`, Stripe `checkout.session.completed`) →
  `activateSubscription()` (extends from current period end on renewal, bumps coupon
  redemptions, marks order paid). Free/0-price plans activate immediately (`manual`).
  Invoice PDFs are generated client-side with jsPDF (Dashboard → Billing).
- **Lifecycle:** upgrade = new checkout; downgrade = scheduled at renewal
  (`subscription.downgrade_schedule`); cancel at period end / immediately / reactivate
  in Dashboard → My Plan.

## Roles & security

- `/dashboard` and `/admin`: server layouts check the SSR session and (for admin)
  `users.role IN ('super_admin','admin')` or `SUPER_ADMIN_EMAILS`; non-admins redirect.
- Every `/api/platform/*` write re-verifies the caller server-side
  (`requireAuth/admin` — Bearer token **or** SSR cookie), Zod-validates input, recomputes
  prices from the DB (client amounts never trusted), and writes `audit_logs`.
- **Session bridge:** the legacy storefront login stores sessions in localStorage.
  `SessionBridge` POSTs that token to `/api/platform/session`, which verifies it and
  sets SSR cookies — so one login works everywhere, enforced server-side thereafter.
- **Impersonation is read-only by design:** Admin → Users → Impersonate calls an
  admin-only endpoint that returns a support preview + audit entry. It never mints
  the target's session, so no write API can be abused through it.

## Database schema

`supabase/migrations/20261220000000_platform_saas.sql` — additive (existing `users`/
product `orders` preserved; SaaS purchases use `subscription_orders` + `plan_orders` view):

`users`(+status/billing cols) · `plans` · `addon_modules` · `coupons` · `subscriptions` ·
`subscription_orders` · `domains`(+`settings_json` tenant theme/SEO) · `site_settings` ·
`audit_logs` · `reserved_slugs`, with RLS (public read of active plans; owner-scoped
subs/orders/domains; admin-all via `is_super_admin()`), indexes, `updated_at` triggers,
and seeded Starter/Growth/Scale plans + add-ons + default site settings.

## Payments webhook endpoints

| Provider | URL | Events | Secret env |
|---|---|---|---|
| Razorpay (storefront) | `/api/payments/razorpay/webhook` *(existing)* | payment.captured, order.paid | `RAZORPAY_WEBHOOK_SECRET` |
| Razorpay (SaaS) | `/api/platform/webhooks/razorpay` | payment.captured, order.paid | same |
| Stripe (SaaS) | `/api/platform/webhooks/stripe` | checkout.session.completed, charge.refunded | `STRIPE_WEBHOOK_SECRET` |

## Theme & storefront customisation (AJIO editorial theme)

The whole site uses the AJIO-inspired editorial design system: gallery-white canvas, ink
black `#141414`, flat squared edges, hairline borders, uppercase letter-spaced labels and a
muted brass accent (`#9a7b4f`). Tokens live in `src/styles/tokens.css`; overrides in
`src/styles/theme-ajio.css` (loaded last). The home page (`src/screens/HomePage.tsx`) and
the tenant storefront (`src/app/store/[slug]/page.tsx` + `store.css`) follow the same grid.

- **Sell-ready landing:** `/pricing` is a full funnel — scrollable nav, live subdomain
  checker, plan cards with compare-at prices, add-ons, features, how-it-works, FAQ and CTAs
  into `/subscribe?plan=...&slug=...` and `/builder`. Linked from the main navbar
  ("Business Plans"), footer and home page.
- **Store customisation:** Dashboard → Store Theme edits `domains.settings_json`
  (`store_name`, `tagline`, `hero_title`, `hero_subtitle`, `logo_url`, `theme_color`,
  `announcement`, `seo_title`, `seo_description`) with a live preview and colour presets.
  The storefront applies the accent colour, logo, hero copy, announcement bar and SEO
  metadata immediately (theme save requires a claimed domain row).
- **White-label:** when the owner's active plan (or custom add-on config) has
  `features_json.white_label = true`, the tenant storefront hides the "Powered by"
  platform footer.
- **Dynamic root domain:** UI and DNS instructions read the root host from
  `NEXT_PUBLIC_ROOT_DOMAIN` (`useRootHost` / `rootHost()` / `tenantUrl()` in
  `src/lib/platform/constants.ts`). With no env set on localhost, addresses display as
  `<slug>.localhost:3000`.
- **Subdomain auto-provisioning:** checkout claims the chosen `subdomain_slug` (or
  `ensureDefaultSubdomain` assigns one at activation), so every paying customer gets a
  live store address. Tenant storefronts fall back to the anon server client for public
  reads when `SUPABASE_SERVICE_ROLE_KEY` is absent.

## Known starter limitations (intentional, documented)

- Tenant storefront lists the owner's products (`products.user_id` filter, catalogue
  fallback for legacy rows) — per-tenant cart/checkout reuses the main storefront.
- Downgrade scheduling stores `scheduled_plan_id`; a cron (Vercel Cron → apply at
  `current_period_end`) is the natural next step, as is email/SMTP sending.
- MRR in Admin overview is approximated from paid orders until Stripe subscriptions
  with `price_id`s are wired for true recurring billing.
