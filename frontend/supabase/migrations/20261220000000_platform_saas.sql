-- =====================================================================
-- Multi-tenant SaaS Plan Purchasing Platform
-- Additive migration: safe to run on the existing storefront schema.
-- Existing `users` and product `orders` tables are extended, not replaced.
-- SaaS purchases live in `subscription_orders` (the spec's `orders` for
-- plan purchases) to avoid colliding with storefront product orders.
-- =====================================================================
begin;

-- ---------- extensions on existing users ----------
alter table public.users add column if not exists status text not null default 'active'
  check (status in ('active','suspended','banned','pending'));
alter table public.users add column if not exists updated_at timestamptz not null default now();
alter table public.users add column if not exists stripe_customer_id text;
alter table public.users add column if not exists razorpay_customer_id text;
alter table public.users add column if not exists billing_email text;
-- legacy roles are kept ('admin' = super_admin alias); widen the check to allow 'super_admin'.
comment on column public.users.role is 'user | seller | admin (legacy super-admin alias) | super_admin';
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'users_role_check' and conrelid = 'public.users'::regclass) then
    execute 'alter table public.users drop constraint users_role_check';
  end if;
  execute 'alter table public.users add constraint users_role_check check (role in (''user'',''admin'',''seller'',''super_admin''))';
exception when others then null; -- older schemas without the constraint: app-level role checks still apply
end $$;

-- ---------- plans ----------
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  badge text,
  billing_cycle text not null default 'monthly' check (billing_cycle in ('one_time','monthly','yearly','custom')),
  custom_duration_days int check (custom_duration_days is null or custom_duration_days > 0),
  price numeric(12,2) not null default 0 check (price >= 0),
  currency text not null default 'INR' check (currency in ('INR','USD')),
  compare_at_price numeric(12,2),
  limits_json jsonb not null default '{"max_products":50,"max_seats":1,"storage_mb":1024,"max_orders_per_month":100}'::jsonb,
  features_json jsonb not null default '{"custom_domain":false,"white_label":false,"analytics":false,"priority_support":false}'::jsonb,
  is_active boolean not null default true,
  is_custom boolean not null default false,
  sort_order int not null default 0,
  stripe_price_id text,
  razorpay_plan_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- add-on modules ----------
create table if not exists public.addon_modules (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text,
  price_per_unit numeric(12,2) not null default 0 check (price_per_unit >= 0),
  unit_type text not null default 'flat' check (unit_type in ('per_seat','per_gb','per_product','flat','per_1000_orders')),
  currency text not null default 'INR' check (currency in ('INR','USD')),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- coupons ----------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text,
  discount_type text not null check (discount_type in ('percentage','fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  currency text not null default 'INR',
  max_redemptions int,
  redeemed_count int not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  plan_ids uuid[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- subscriptions ----------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete set null,
  custom_config_json jsonb not null default '{}'::jsonb,
  status text not null default 'trialing' check (status in ('trialing','active','past_due','cancelled','expired','paused')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  payment_provider text check (payment_provider in ('razorpay','stripe','manual')),
  provider_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_subscriptions_user on public.subscriptions(user_id);
create index if not exists idx_subscriptions_status on public.subscriptions(status);

-- ---------- subscription orders (SaaS purchases) ----------
create table if not exists public.subscription_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  plan_id uuid references public.plans(id) on delete set null,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'INR',
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text,
  discount_amount numeric(12,2) not null default 0,
  payment_provider text not null check (payment_provider in ('razorpay','stripe','manual')),
  payment_id text,
  provider_order_id text,
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded','cancelled')),
  invoice_url text,
  custom_config_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_sub_orders_user on public.subscription_orders(user_id);
create index if not exists idx_sub_orders_provider_order on public.subscription_orders(provider_order_id);

-- spec-named view so `orders` shape exists for reporting without breaking store orders
create or replace view public.plan_orders as select * from public.subscription_orders;

-- ---------- domains ----------
create table if not exists public.domains (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  subdomain_slug text unique,
  custom_domain text unique,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','failed')),
  ssl_status text not null default 'pending' check (ssl_status in ('pending','active','failed')),
  is_primary boolean not null default true,
  verification_token text,
  settings_json jsonb not null default '{}'::jsonb, -- tenant store theme/SEO/logo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (subdomain_slug is not null or custom_domain is not null),
  check (subdomain_slug is null or subdomain_slug ~ '^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$')
);

-- ---------- site settings (singleton id=1) ----------
create table if not exists public.site_settings (
  id int primary key default 1,
  settings_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  check (id = 1)
);

-- ---------- audit logs ----------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  target text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on public.audit_logs(created_at desc);

-- reserved slugs (also enforced in app code)
create table if not exists public.reserved_slugs (
  slug text primary key,
  created_at timestamptz not null default now()
);
insert into public.reserved_slugs(slug) values
  ('admin'),('api'),('www'),('app'),('mail'),('login'),('register'),('dashboard'),('support'),
  ('billing'),('checkout'),('auth'),('webhook'),('webhooks'),('root'),('system'),('superadmin')
on conflict (slug) do nothing;

-- trigger: keep updated_at fresh
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['plans','addon_modules','coupons','subscriptions','subscription_orders','domains','site_settings','users']
  loop
    execute format('drop trigger if exists trg_touch_%s on public.%s', t, t);
    execute format('create trigger trg_touch_%s before update on public.%s for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------- seeds ----------
insert into public.plans(name,slug,description,badge,billing_cycle,price,currency,compare_at_price,limits_json,features_json,sort_order) values
  ('Starter','starter','For a first store',null,'monthly',999,'INR',1499,
   '{"max_products":50,"max_seats":1,"storage_mb":1024,"max_orders_per_month":100}'::jsonb,
   '{"custom_domain":false,"white_label":false,"analytics":false,"priority_support":false}'::jsonb,1),
  ('Growth','growth','For scaling brands','Most Popular','monthly',2499,'INR',3499,
   '{"max_products":1000,"max_seats":5,"storage_mb":10240,"max_orders_per_month":5000}'::jsonb,
   '{"custom_domain":true,"white_label":true,"analytics":true,"priority_support":false}'::jsonb,2),
  ('Scale','scale','High volume','Best value','yearly',19999,'INR',29999,
   '{"max_products":-1,"max_seats":25,"storage_mb":102400,"max_orders_per_month":-1}'::jsonb,
   '{"custom_domain":true,"white_label":true,"analytics":true,"priority_support":true}'::jsonb,3)
on conflict (slug) do nothing;

insert into public.addon_modules(key,name,description,price_per_unit,unit_type,currency,sort_order) values
  ('extra_seats','Extra team seats','Per seat / month',299,'per_seat','INR',1),
  ('extra_storage','Extra storage (per 10 GB block)','Per 10 GB',499,'per_gb','INR',2),
  ('extra_products','Extra product slots (per 500)','Block of 500',399,'per_product','INR',3),
  ('custom_domain','Custom domain','Connect your own domain + SSL',0,'flat','INR',4),
  ('white_label','White-label branding','Remove platform branding',799,'flat','INR',5),
  ('advanced_analytics','Advanced analytics','Reports & exports',599,'flat','INR',6)
on conflict (key) do nothing;

insert into public.site_settings(id,settings_json) values (1,
  '{"hero_title":"Launch your store in minutes","hero_subtitle":"Pick a plan, claim your subdomain, and start selling.","announcement_banner":"","footer_text":"Built for commerce.","seo_title":"ShopSmart — E-Commerce & SaaS Plans","seo_description":"Create your online store with flexible plans.","maintenance_mode":false,"support_email":"support@shopsmart.store"}'::jsonb)
on conflict (id) do nothing;

-- ---------- Row Level Security ----------
alter table public.plans enable row level security;
alter table public.addon_modules enable row level security;
alter table public.coupons enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_orders enable row level security;
alter table public.domains enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.reserved_slugs enable row level security;

create or replace function public.is_super_admin(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = uid and role in ('super_admin','admin'));
$$;

-- plans / addons: public read (active), admin write
drop policy if exists plans_public_read on public.plans;
create policy plans_public_read on public.plans for select using (is_active or public.is_super_admin(auth.uid()));
drop policy if exists plans_admin_write on public.plans;
create policy plans_admin_write on public.plans for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

drop policy if exists addons_public_read on public.addon_modules;
create policy addons_public_read on public.addon_modules for select using (is_active or public.is_super_admin(auth.uid()));
drop policy if exists addons_admin_write on public.addon_modules;
create policy addons_admin_write on public.addon_modules for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

-- coupons: admin only via client; validation happens server-side (service role)
drop policy if exists coupons_admin_all on public.coupons;
create policy coupons_admin_all on public.coupons for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

-- subscriptions / orders / domains: owner read, admin all; writes via API (service role / owner insert pending)
drop policy if exists subs_owner_read on public.subscriptions;
create policy subs_owner_read on public.subscriptions for select using (user_id = auth.uid() or public.is_super_admin(auth.uid()));
drop policy if exists subs_owner_insert on public.subscriptions;
create policy subs_owner_insert on public.subscriptions for insert with check (user_id = auth.uid());
drop policy if exists subs_admin_all on public.subscriptions;
create policy subs_admin_all on public.subscriptions for update using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

drop policy if exists suborders_owner_read on public.subscription_orders;
create policy suborders_owner_read on public.subscription_orders for select using (user_id = auth.uid() or public.is_super_admin(auth.uid()));
drop policy if exists suborders_owner_insert on public.subscription_orders;
create policy suborders_owner_insert on public.subscription_orders for insert with check (user_id = auth.uid());
drop policy if exists suborders_admin_all on public.subscription_orders;
create policy suborders_admin_all on public.subscription_orders for update using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

drop policy if exists domains_owner_rw on public.domains;
create policy domains_owner_rw on public.domains for all using (user_id = auth.uid() or public.is_super_admin(auth.uid())) with check (user_id = auth.uid() or public.is_super_admin(auth.uid()));
-- public read for tenant routing resolution (slug/custom_domain -> user)
drop policy if exists domains_public_resolve on public.domains;
create policy domains_public_resolve on public.domains for select using (verification_status = 'verified' or subdomain_slug is not null);

drop policy if exists settings_public_read on public.site_settings;
create policy settings_public_read on public.site_settings for select using (true);
drop policy if exists settings_admin_write on public.site_settings;
create policy settings_admin_write on public.site_settings for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

drop policy if exists audit_admin_read on public.audit_logs;
create policy audit_admin_read on public.audit_logs for select using (public.is_super_admin(auth.uid()));
drop policy if exists audit_insert on public.audit_logs;
create policy audit_insert on public.audit_logs for insert with check (true); -- API also writes via service role

drop policy if exists reserved_public_read on public.reserved_slugs;
create policy reserved_public_read on public.reserved_slugs for select using (true);
drop policy if exists reserved_admin_write on public.reserved_slugs;
create policy reserved_admin_write on public.reserved_slugs for insert with check (public.is_super_admin(auth.uid()));

-- owner updates for billing state changes made via authenticated API (RLS enforced)
drop policy if exists subs_owner_update on public.subscriptions;
create policy subs_owner_update on public.subscriptions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists subs_admin_insert on public.subscriptions;
create policy subs_admin_insert on public.subscriptions for insert with check (public.is_super_admin(auth.uid()));
drop policy if exists suborders_owner_update on public.subscription_orders;
create policy suborders_owner_update on public.subscription_orders for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- users: owner can read/update own profile fields via API; role/status changes are admin/service-role only.
-- (Existing storefront policies on public.users are untouched.)

-- ---------- security-definer helpers (work without service-role key) ----------
-- Treat super_admin as admin for the existing storefront admin RLS policies.
create or replace function public.get_user_role(uid uuid) returns text
language sql stable set search_path = public as $$
  select case when role in ('admin','super_admin') then 'admin' else coalesce(role,'user') end
  from public.users where id = uid;
$$;
grant execute on function public.get_user_role(uuid) to anon, authenticated;

-- Validate a coupon by exact code without exposing the coupons table.
create or replace function public.lookup_coupon(p_code text) returns setof public.coupons
language sql stable security definer set search_path = public as $$
  select * from public.coupons where code = upper(trim(p_code)) and is_active = true limit 1;
$$;
grant execute on function public.lookup_coupon(text) to anon, authenticated;

-- Increment redemption count atomically on activation.
create or replace function public.redeem_coupon(p_coupon uuid) returns void
language sql volatile security definer set search_path = public as $$
  update public.coupons set redeemed_count = coalesce(redeemed_count, 0) + 1, updated_at = now() where id = p_coupon;
$$;
grant execute on function public.redeem_coupon(uuid) to authenticated;

-- Public (anon-safe) plan features for a tenant storefront (white-label etc.).
create or replace function public.tenant_features(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select coalesce(p.features_json, '{}'::jsonb)
      || case when coalesce((s.custom_config_json->'addons'->>'white_label')::int, 0) > 0
              then '{"white_label":true}'::jsonb else '{}'::jsonb end
    from public.subscriptions s
    left join public.plans p on p.id = s.plan_id
    where s.user_id = p_user and s.status = 'active'
    order by s.created_at desc limit 1
  ), '{}'::jsonb);
$$;
grant execute on function public.tenant_features(uuid) to anon, authenticated;

commit;
