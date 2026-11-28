drop policy if exists "Deny public admin login attempts access" on public.admin_login_attempts;
create policy "Deny public admin login attempts access" on public.admin_login_attempts
  for all to anon, authenticated using (false) with check (false);
