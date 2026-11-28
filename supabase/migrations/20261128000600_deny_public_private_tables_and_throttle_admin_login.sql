-- Explicitly deny direct API access to private operational tables.
drop policy if exists "Deny public admin users access" on public.admin_users;
create policy "Deny public admin users access" on public.admin_users
  for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny public admin sessions access" on public.admin_sessions;
create policy "Deny public admin sessions access" on public.admin_sessions
  for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny public order access" on public.orders;
create policy "Deny public order access" on public.orders
  for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny public mood request access" on public.mood_requests;
create policy "Deny public mood request access" on public.mood_requests
  for all to anon, authenticated using (false) with check (false);

drop policy if exists "Deny public order intake attempt access" on public.order_intake_attempts;
create policy "Deny public order intake attempt access" on public.order_intake_attempts
  for all to anon, authenticated using (false) with check (false);

-- Hash-only admin login throttling, scoped to the username + requester IP.
create table if not exists public.admin_login_attempts (
  id bigint generated always as identity primary key,
  key_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists admin_login_attempts_key_created_idx
  on public.admin_login_attempts (key_hash, created_at desc);
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_login_attempts from public, anon, authenticated;
grant all on public.admin_login_attempts to service_role;

create or replace function public.consume_admin_login_attempt(p_key_hash text, p_limit integer default 5)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_key_hash is null or length(p_key_hash) <> 64 or p_limit < 1 or p_limit > 10 then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key_hash, 0));
  delete from public.admin_login_attempts
    where created_at < now() - interval '24 hours';
  select count(*) into v_count
    from public.admin_login_attempts
    where key_hash = p_key_hash and created_at > now() - interval '15 minutes';
  if v_count >= p_limit then
    return false;
  end if;
  insert into public.admin_login_attempts (key_hash) values (p_key_hash);
  return true;
end;
$$;
revoke all on function public.consume_admin_login_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.consume_admin_login_attempt(text, integer) to service_role;
