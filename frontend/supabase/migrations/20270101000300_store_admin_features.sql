-- Store staff (sub-users) managed by each store owner
create table if not exists public.store_staff (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null default 'staff' check (role in ('admin','manager','staff')),
  status text not null default 'invited' check (status in ('invited','active','inactive')),
  permissions text[] not null default '{}',
  invited_at timestamptz not null default now(),
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, email)
);
alter table public.store_staff enable row level security;
drop policy if exists store_staff_owner_all on public.store_staff;
create policy store_staff_owner_all on public.store_staff
  for all using (owner_id = auth.uid() or is_super_admin(auth.uid()))
  with check (owner_id = auth.uid() or is_super_admin(auth.uid()));

-- Platform invites created by super admin
create table if not exists public.platform_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null default 'user' check (role in ('user','admin','super_admin')),
  token uuid not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.platform_invites enable row level security;
drop policy if exists platform_invites_admin_all on public.platform_invites;
create policy platform_invites_admin_all on public.platform_invites
  for all using (is_super_admin(auth.uid())) with check (is_super_admin(auth.uid()));

-- Public-safe coupon list (no internal fields exposed)
create or replace function public.list_public_coupons()
returns table(code text, description text, discount_type text, discount_value numeric, currency text, expires_at timestamptz, plan_ids uuid[])
language sql stable security definer set search_path to 'public'
as $$
  select c.code, c.description, c.discount_type, c.discount_value, c.currency, c.expires_at, c.plan_ids
  from public.coupons c
  where c.is_active = true
    and (c.expires_at is null or c.expires_at > now())
    and (c.max_redemptions is null or c.redeemed_count < c.max_redemptions)
  order by c.created_at desc
  limit 100;
$$;
grant execute on function public.list_public_coupons() to anon, authenticated;

-- Store owners (users who claimed a subdomain / store) can administer shared store resources
create or replace function public.is_store_owner(uid uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select exists (
    select 1 from public.domains d where d.user_id = uid and d.subdomain_slug is not null
  ) or exists (
    select 1 from public.subscriptions s where s.user_id = uid and s.status = 'active'
  );
$$;
grant execute on function public.is_store_owner(uuid) to anon, authenticated;

drop policy if exists products_store_owner_all on public.products;
create policy products_store_owner_all on public.products for all
  using (is_store_owner(auth.uid())) with check (is_store_owner(auth.uid()));

drop policy if exists categories_store_owner_all on public.categories;
create policy categories_store_owner_all on public.categories for all
  using (is_store_owner(auth.uid())) with check (is_store_owner(auth.uid()));

drop policy if exists orders_store_owner_select on public.orders;
create policy orders_store_owner_select on public.orders for select
  using (is_store_owner(auth.uid()));
drop policy if exists orders_store_owner_update on public.orders;
create policy orders_store_owner_update on public.orders for update
  using (is_store_owner(auth.uid())) with check (is_store_owner(auth.uid()));

drop policy if exists order_items_store_owner_select on public.order_items;
create policy order_items_store_owner_select on public.order_items for select
  using (is_store_owner(auth.uid()));

drop policy if exists users_select_store_owner on public.users;
create policy users_select_store_owner on public.users for select
  using (is_store_owner(auth.uid()));
