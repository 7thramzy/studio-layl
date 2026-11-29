-- Explicit deny policies document that these service-role-only tables are private.
drop policy if exists "Deny public order status history" on public.order_status_history;
create policy "Deny public order status history" on public.order_status_history
for all to anon, authenticated using (false) with check (false);
drop policy if exists "Deny public audio preview attempts" on public.audio_preview_attempts;
create policy "Deny public audio preview attempts" on public.audio_preview_attempts
for all to anon, authenticated using (false) with check (false);

create or replace function public.log_order_status_change()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history(order_id, old_status, new_status)
    values(new.id, null, new.status);
  elsif new.status is distinct from old.status then
    insert into public.order_status_history(order_id, old_status, new_status)
    values(new.id, old.status, new.status);
  end if;
  return new;
end;
$$;
drop trigger if exists orders_status_history_trigger on public.orders;
create trigger orders_status_history_trigger after insert or update of status on public.orders
for each row execute function public.log_order_status_change();
