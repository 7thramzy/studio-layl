-- Link catalogue works to registered artists without removing legacy artist text.
-- This migration is additive. Only unambiguous exact-name matches are backfilled.

alter table public.tracks
  add column if not exists artist_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tracks_artist_id_fkey'
      and conrelid = 'public.tracks'::regclass
  ) then
    alter table public.tracks
      add constraint tracks_artist_id_fkey
      foreign key (artist_id)
      references public.showcase_items(id)
      on delete set null;
  end if;
end
$$;

create index if not exists tracks_artist_id_idx
  on public.tracks(artist_id)
  where artist_id is not null;

-- Conservative backfill: case-insensitive trim-only matching, and only one artist
-- candidate per work. No fuzzy matching, no overwrite of an existing relation.
with unique_artist_matches as (
  select
    t.id as track_id,
    min(s.id::text)::uuid as artist_id
  from public.tracks t
  join public.showcase_items s
    on s.kind = 'artist'
   and lower(btrim(s.name)) = lower(btrim(t.artist))
  where t.artist_id is null
    and nullif(btrim(t.artist), '') is not null
  group by t.id
  having count(distinct s.id) = 1
)
update public.tracks t
set artist_id = m.artist_id
from unique_artist_matches m
where t.id = m.track_id
  and t.artist_id is null;

-- A plain FK cannot distinguish artist rows from occasion rows in showcase_items.
create or replace function public.validate_track_artist_reference()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  linked_kind text;
  linked_name text;
begin
  if new.artist_id is null then
    return new;
  end if;

  select kind, name into linked_kind, linked_name
  from public.showcase_items
  where id = new.artist_id;

  if linked_kind is distinct from 'artist' then
    raise exception 'tracks.artist_id must reference a showcase_items row with kind=artist'
      using errcode = '23514';
  end if;

  -- Keep the legacy text label synchronized for older readers and exports.
  new.artist := linked_name;
  return new;
end;
$$;

drop trigger if exists tracks_validate_artist_reference on public.tracks;
create trigger tracks_validate_artist_reference
before insert or update of artist_id on public.tracks
for each row execute function public.validate_track_artist_reference();

-- Do not allow an artist row to be converted into an occasion while works reference it.
create or replace function public.prevent_retyping_linked_artist()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.kind = 'artist'
     and new.kind <> 'artist'
     and exists (select 1 from public.tracks where artist_id = old.id) then
    raise exception 'Cannot change a linked artist into an occasion; reassign linked works first'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists showcase_items_protect_linked_artist on public.showcase_items;
create trigger showcase_items_protect_linked_artist
before update of kind on public.showcase_items
for each row execute function public.prevent_retyping_linked_artist();

comment on column public.tracks.artist_id is
  'Optional relational link to showcase_items.id where kind=artist; tracks.artist remains the legacy display fallback.';

-- Keep the legacy display label synchronized when a linked artist is renamed.
create or replace function public.sync_linked_track_artist_name()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kind = 'artist' and old.kind = 'artist'
     and new.name is distinct from old.name then
    update public.tracks
    set artist = new.name
    where artist_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists showcase_items_sync_linked_track_artist_name on public.showcase_items;
create trigger showcase_items_sync_linked_track_artist_name
after update of name on public.showcase_items
for each row execute function public.sync_linked_track_artist_name();
