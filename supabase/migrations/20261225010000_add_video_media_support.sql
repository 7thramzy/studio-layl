-- Add first-party video media while keeping existing audio rows unchanged.
alter table public.tracks
  add column if not exists media_type text not null default 'audio',
  add column if not exists video_path text,
  add column if not exists video_provider text not null default 'supabase',
  add column if not exists video_uid text,
  add column if not exists video_thumbnail_url text;

alter table public.tracks alter column cover_image_url drop not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tracks_media_type_check') then
    alter table public.tracks add constraint tracks_media_type_check check (media_type in ('audio', 'video'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tracks_video_provider_check') then
    alter table public.tracks add constraint tracks_video_provider_check check (video_provider in ('supabase', 'cloudflare'));
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('track-videos', 'track-videos', false, 209715200, array['video/webm','video/mp4','video/quicktime'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Public visitors can request signed playback URLs only for published video records.
drop policy if exists "Public can read published track videos" on storage.objects;
create policy "Public can read published track videos"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'track-videos'
  and exists (
    select 1 from public.tracks t
    where t.video_path = storage.objects.name
      and t.publication_status = 'published'
      and t.media_type = 'video'
  )
);
