-- Keep the public studio brand consistent in track credits and future defaults.
alter table public.tracks
  alter column artist set default 'استوديو ليل الأمسيات';

update public.tracks
set artist = 'استوديو ليل الأمسيات'
where artist = 'استوديو ليل';
