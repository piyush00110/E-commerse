-- Extend reserved_slugs so the Super Admin panel can manage entries with
-- categories, descriptions and a system/custom flag.
begin;

alter table public.reserved_slugs
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists category text not null default 'custom',
  add column if not exists description text,
  add column if not exists is_system boolean not null default false;

update public.reserved_slugs set category = 'system', is_system = true
where is_system = false
  and slug in (
    'admin','api','www','app','mail','login','register','signup','dashboard',
    'support','help','billing','checkout','cart','orders','products','seller',
    'manage','shipping','delivery','static','assets','public','cdn','auth',
    'oauth','webhook','webhooks','superadmin','super-admin','root','system',
    'platform','shop','store','test','demo','settings','account','pricing'
  );

create unique index if not exists reserved_slugs_id_key on public.reserved_slugs (id);

commit;
