-- Update the existing public-facing studio brand label without changing track data or order history.
alter table public.tracks
  alter column artist set default 'استوديو ليل';

update public.tracks
set artist = 'استوديو ليل'
where artist = 'استوديو ليال';
