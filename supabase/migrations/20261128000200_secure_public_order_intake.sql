-- Public order intake through a narrow SECURITY DEFINER RPC.
create or replace function public.submit_order(
  p_name text,
  p_work_type text,
  p_occasion text default '',
  p_event_date date default null,
  p_details text default '',
  p_version text default '',
  p_addons text[] default '{}'::text[],
  p_reference text default '',
  p_phone text default ''
)
returns table(order_number text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_number text;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80
     or char_length(btrim(coalesce(p_work_type, ''))) not between 1 and 80
     or char_length(coalesce(p_occasion, '')) > 160
     or char_length(coalesce(p_details, '')) > 1500
     or char_length(coalesce(p_version, '')) > 80
     or char_length(coalesce(p_reference, '')) > 200
     or char_length(coalesce(p_phone, '')) > 30
     or coalesce(cardinality(p_addons), 0) > 20 then
    raise exception 'Invalid order details' using errcode = '22023';
  end if;

  insert into public.orders (
    name, work_type, occasion, event_date, details, version, addons, reference, phone, status
  ) values (
    btrim(p_name), btrim(p_work_type), coalesce(p_occasion, ''), p_event_date,
    coalesce(p_details, ''), coalesce(p_version, ''), coalesce(p_addons, '{}'::text[]),
    coalesce(p_reference, ''), coalesce(p_phone, ''), 'new'
  ) returning public.orders.order_number into v_order_number;

  return query select v_order_number;
end;
$$;

revoke all on function public.submit_order(text,text,text,date,text,text,text[],text,text) from public;
grant execute on function public.submit_order(text,text,text,date,text,text,text[],text,text) to anon, authenticated, service_role;
revoke insert on public.orders from anon, authenticated;
drop policy if exists "Public can submit validated orders" on public.orders;
