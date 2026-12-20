-- Optional link from a specialized occasion tile to an existing catalogue work.
-- Existing showcase items remain unchanged and may continue using their own search terms.
alter table public.showcase_items
  add column if not exists track_id uuid references public.tracks(id) on delete set null;

create index if not exists showcase_items_track_id_idx
  on public.showcase_items(track_id)
  where track_id is not null;
