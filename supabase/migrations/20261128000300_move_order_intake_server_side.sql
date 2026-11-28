-- Orders are now accepted by the server function using the service-role client.
-- Remove the exposed SECURITY DEFINER endpoint; public roles retain no direct table access.
drop function if exists public.submit_order(text,text,text,date,text,text,text[],text,text);
revoke all on public.orders from anon, authenticated;
