-- Restrict video objects to published catalogue records.
update storage.buckets set public = false where id = 'track-videos';

drop policy if exists "Public can read published track videos" on storage.objects;
create policy "Public can read published track videos"
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'track-videos'
  and exists (
    select 1 from public.tracks t
    where t.video_path = storage.objects.name
      and t.publication_status = 'published'
      and t.media_type = 'video'
  )
);
