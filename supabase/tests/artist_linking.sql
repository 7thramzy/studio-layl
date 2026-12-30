-- Manual integration assertions for the artist relation migration.
-- Run ONLY on an isolated Supabase test branch after applying
-- 20261231000100_link_tracks_to_artists.sql. This script rolls back all test rows.
begin;

do $$
declare
  artist_id uuid := gen_random_uuid();
  occasion_id uuid := gen_random_uuid();
  track_id uuid := gen_random_uuid();
  artist_name text;
  artist_fk uuid;
begin
  insert into public.showcase_items(id, kind, name, slug, description, image_url, search_term, sort_order, is_active)
  values
    (artist_id, 'artist', 'اختبار فنان مؤقت', 'test-artist-' || replace(artist_id::text, '-', ''), '', '', '', 9998, true),
    (occasion_id, 'occasion', 'اختبار مناسبة مؤقتة', 'test-occasion-' || replace(occasion_id::text, '-', ''), '', '', '', 9999, true);

  -- A linked work must synchronize the legacy artist text from the artist row.
  insert into public.tracks(id, title, artist, artist_id)
  values (track_id, 'عمل اختبار مؤقت', 'نص قديم', artist_id);

  select artist into artist_name from public.tracks where id = track_id;
  if artist_name <> 'اختبار فنان مؤقت' then
    raise exception 'artist label was not synchronized on insert';
  end if;

  -- Renaming an artist must update the fallback label for linked works.
  update public.showcase_items set name = 'اختبار فنان بعد التعديل' where id = artist_id;
  select artist into artist_name from public.tracks where id = track_id;
  if artist_name <> 'اختبار فنان بعد التعديل' then
    raise exception 'artist label was not synchronized after rename';
  end if;

  -- Occasion rows must never be accepted as a track artist.
  begin
    insert into public.tracks(id, title, artist, artist_id)
    values (gen_random_uuid(), 'عمل يجب رفضه', 'اختبار', occasion_id);
    raise exception 'occasion reference unexpectedly accepted';
  exception when check_violation then
    null;
  end;

  -- A linked artist cannot be converted into an occasion.
  begin
    update public.showcase_items set kind = 'occasion' where id = artist_id;
    raise exception 'linked artist was unexpectedly converted to occasion';
  exception when check_violation then
    null;
  end;

  -- Deleting the artist outside the admin UI must preserve the text fallback.
  delete from public.showcase_items where id = artist_id;
  select t.artist_id, t.artist into artist_fk, artist_name from public.tracks t where t.id = track_id;
  if artist_fk is not null or artist_name <> 'اختبار فنان بعد التعديل' then
    raise exception 'artist delete did not preserve fallback text and clear FK';
  end if;

  delete from public.tracks where id = track_id;
  delete from public.showcase_items where id = occasion_id;
end;
$$;

rollback;
