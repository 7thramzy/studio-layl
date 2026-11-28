-- Moderated testimonials and atomic, privacy-preserving order intake throttling.
alter table public.testimonials
  add column if not exists status text not null default 'pending'
  check (status in ('pending','approved','rejected'));

drop policy if exists "Public can view testimonials" on public.testimonials;
create policy "Public can view approved testimonials" on public.testimonials
  for select to anon, authenticated using (status = 'approved');

-- Existing testimonials are not silently published. An admin must approve them.
update public.testimonials set status = 'pending' where status is distinct from 'pending';

-- The primary unique constraint already protects order_number; remove its redundant duplicate index.
drop index if exists public.orders_order_number_uidx;

create table if not exists public.order_intake_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_intake_attempts_ip_created_idx
  on public.order_intake_attempts (ip_hash, created_at desc);
alter table public.order_intake_attempts enable row level security;
revoke all on public.order_intake_attempts from public, anon, authenticated;
grant all on public.order_intake_attempts to service_role;

create or replace function public.consume_order_rate_limit(p_ip_hash text, p_limit integer default 8)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) <> 64 or p_limit < 1 or p_limit > 20 then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  delete from public.order_intake_attempts
    where created_at < now() - interval '24 hours';
  select count(*) into v_count
    from public.order_intake_attempts
    where ip_hash = p_ip_hash and created_at > now() - interval '15 minutes';
  if v_count >= p_limit then
    return false;
  end if;
  insert into public.order_intake_attempts (ip_hash) values (p_ip_hash);
  return true;
end;
$$;
revoke all on function public.consume_order_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function public.consume_order_rate_limit(text, integer) to service_role;
