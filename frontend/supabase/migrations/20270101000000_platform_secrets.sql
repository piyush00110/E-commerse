-- Admin-only storage for platform secrets edited from the Super Admin panel
-- (payment gateway secrets, SMTP password, reCAPTCHA secret, webhook secrets).
-- Public site_settings stays world-readable for storefront theming, so secrets
-- must never live there.
begin;

create table if not exists public.platform_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.platform_secrets enable row level security;

drop policy if exists platform_secrets_admin_all on public.platform_secrets;
create policy platform_secrets_admin_all on public.platform_secrets
  for all using (public.is_super_admin(auth.uid()))
  with check (public.is_super_admin(auth.uid()));

grant select, insert, update, delete on public.platform_secrets to authenticated;
revoke all on public.platform_secrets from anon;

commit;
