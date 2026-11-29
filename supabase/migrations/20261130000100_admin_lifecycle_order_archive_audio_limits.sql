-- Admin account lifecycle, order archive/audit, and audio-preview throttling.
alter table public.orders add column if not exists archived_at timestamptz;
create index if not exists orders_active_created_idx on public.orders(created_at desc) where archived_at is null;
create index if not exists orders_archived_created_idx on public.orders(created_at desc) where archived_at is not null;

create table if not exists public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists order_status_history_order_created_idx on public.order_status_history(order_id, created_at desc);
alter table public.order_status_history enable row level security;
revoke all on public.order_status_history from public, anon, authenticated;
grant all on public.order_status_history to service_role;

create or replace function public.log_order_status_change()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_status_history(order_id, old_status, new_status)
    values(new.id, old.status, new.status);
  end if;
  return new;
end;
$$;
drop trigger if exists orders_status_history_trigger on public.orders;
create trigger orders_status_history_trigger after update of status on public.orders
for each row execute function public.log_order_status_change();

create table if not exists public.audio_preview_attempts (
  id bigint generated always as identity primary key,
  key_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists audio_preview_attempts_key_created_idx on public.audio_preview_attempts(key_hash, created_at desc);
alter table public.audio_preview_attempts enable row level security;
revoke all on public.audio_preview_attempts from public, anon, authenticated;
grant all on public.audio_preview_attempts to service_role;

create or replace function public.consume_audio_preview_limit(p_key_hash text, p_limit integer default 20)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  if p_key_hash is null or length(p_key_hash) <> 64 or p_limit < 1 or p_limit > 60 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key_hash, 0));
  delete from public.audio_preview_attempts where created_at < now() - interval '24 hours';
  select count(*) into v_count from public.audio_preview_attempts
    where key_hash = p_key_hash and created_at > now() - interval '1 hour';
  if v_count >= p_limit then return false; end if;
  insert into public.audio_preview_attempts(key_hash) values(p_key_hash);
  return true;
end;
$$;
revoke all on function public.consume_audio_preview_limit(text, integer) from public, anon, authenticated;
grant execute on function public.consume_audio_preview_limit(text, integer) to service_role;
