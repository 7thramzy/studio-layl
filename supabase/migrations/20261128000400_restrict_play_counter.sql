-- Track play counts are incremented only by the trusted server function.
revoke all on function public.increment_plays(uuid) from public, anon, authenticated;
grant execute on function public.increment_plays(uuid) to service_role;
