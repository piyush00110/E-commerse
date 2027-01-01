-- Complete Super Admin (owner console) write access for tables edited from
-- the panel: reserved slugs update/delete, and hard-delete of user profiles.
begin;

drop policy if exists reserved_admin_update on public.reserved_slugs;
create policy reserved_admin_update on public.reserved_slugs
  for update using (public.is_super_admin(auth.uid()))
  with check (public.is_super_admin(auth.uid()));

drop policy if exists reserved_admin_delete on public.reserved_slugs;
create policy reserved_admin_delete on public.reserved_slugs
  for delete using (public.is_super_admin(auth.uid()));

drop policy if exists users_admin_delete on public.users;
create policy users_admin_delete on public.users
  for delete using (public.is_super_admin(auth.uid()));

commit;
