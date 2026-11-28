-- Studio Layal production schema. Additive and safe to re-run.
create sequence if not exists public.order_number_seq;

create or replace function public.generate_order_number()
returns text
language sql
volatile
security definer
set search_path = public
as $$
  select 'LAYL-' || to_char(timezone('Asia/Riyadh', now()), 'YYYYMMDD') || '-' ||
         lpad(nextval('public.order_number_seq')::text, 5, '0')
$$;

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'زفات',
  duration text not null default '—',
  description text not null default '',
  audio_path text,
  featured boolean not null default false,
  sort_order integer not null default 0,
  artist text not null default 'استوديو ليال',
  versions text[] not null default array['fx']::text[],
  youtube_url text,
  lyrics text not null default '',
  plays integer not null default 0 check (plays >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default public.generate_order_number(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  work_type text not null check (char_length(work_type) between 1 and 80),
  occasion text not null default '' check (char_length(occasion) <= 160),
  event_date date,
  details text not null default '' check (char_length(details) <= 1500),
  version text not null default '' check (char_length(version) <= 80),
  addons text[] not null default '{}'::text[],
  reference text not null default '' check (char_length(reference) <= 200),
  status text not null default 'new' check (status in ('new','contacted','in_progress','awaiting_review','revision_requested','ready','delivered','cancelled')),
  phone text not null default '' check (char_length(phone) <= 30),
  created_at timestamptz not null default now()
);

alter table public.orders add column if not exists order_number text;
update public.orders set order_number = public.generate_order_number() where order_number is null;
alter table public.orders alter column order_number set default public.generate_order_number();
alter table public.orders alter column order_number set not null;
create unique index if not exists orders_order_number_uidx on public.orders(order_number);

create or replace function public.attach_order_number_to_details()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.order_number is null or new.order_number = '' then
    new.order_number := public.generate_order_number();
  end if;
  if position(new.order_number in coalesce(new.details, '')) = 0 then
    new.details := 'رقم الطلب: ' || new.order_number || E'\n' || coalesce(new.details, '');
  end if;
  return new;
end;
$$;
drop trigger if exists orders_attach_order_number on public.orders;
create trigger orders_attach_order_number before insert on public.orders
for each row execute function public.attach_order_number_to_details();

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  city text not null default '' check (char_length(city) <= 80),
  body text not null check (char_length(body) between 1 and 600),
  created_at timestamptz not null default now()
);

create table if not exists public.mood_requests (
  id uuid primary key default gen_random_uuid(),
  mood text not null check (char_length(mood) between 3 and 500),
  picks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tracks_sort_created_idx on public.tracks(sort_order, created_at desc);
create index if not exists tracks_category_idx on public.tracks(category);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists testimonials_created_at_idx on public.testimonials(created_at desc);

alter table public.tracks enable row level security;
alter table public.orders enable row level security;
alter table public.testimonials enable row level security;
alter table public.mood_requests enable row level security;

revoke all on public.tracks from anon, authenticated;
revoke all on public.orders from anon, authenticated;
revoke all on public.testimonials from anon, authenticated;
revoke all on public.mood_requests from anon, authenticated;
grant select on public.tracks to anon, authenticated;
grant insert on public.orders to anon, authenticated;
grant select on public.testimonials to anon, authenticated;
grant all on public.tracks, public.orders, public.testimonials, public.mood_requests to service_role;

drop policy if exists "Public can view published tracks" on public.tracks;
create policy "Public can view published tracks" on public.tracks
for select to anon, authenticated using (true);

drop policy if exists "Public can submit validated orders" on public.orders;
create policy "Public can submit validated orders" on public.orders
for insert to anon, authenticated
with check (
  status = 'new'
  and char_length(btrim(name)) between 1 and 80
  and char_length(work_type) between 1 and 80
  and char_length(details) <= 1500
  and char_length(phone) <= 30
);

drop policy if exists "Public can view testimonials" on public.testimonials;
create policy "Public can view testimonials" on public.testimonials
for select to anon, authenticated using (true);

create or replace function public.increment_plays(track_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.tracks set plays = plays + 1 where id = track_id;
$$;
revoke all on function public.increment_plays(uuid) from public;
grant execute on function public.increment_plays(uuid) to anon, authenticated, service_role;
revoke all on function public.generate_order_number() from public, anon, authenticated;
grant execute on function public.generate_order_number() to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('track-audio', 'track-audio', false, 52428800, array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav','audio/ogg','audio/flac'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Keep the catalogue useful on first deployment; these are the studio's existing named works, not synthetic previews.
insert into public.tracks (title, category, description, artist, versions, youtube_url, featured, sort_order)
select v.title, v.category, v.description, v.artist, v.versions, v.youtube_url, v.featured, v.sort_order
from (values
 ('ليلة عمر — زفة سمو الشيخة نوف','زفات','زفة كوشة وملكة','استوديو ليال',array['fx','daf','full']::text[],'https://www.youtube.com/watch?v=N2nvGNIbjGg',true,1),
 ('يا مرحبا ترحيبة العز والشان','شيلات','شيلة ترحيبية وعرضة سعودية','استوديو ليال',array['fx','daf','full']::text[],'https://www.youtube.com/@studio-layl',false,2),
 ('أصدح يا صوت الفخر والمهابة','شيلات','شيلة زواج ومدح قبائل','استوديو ليال',array['daf','full','pure']::text[],'https://www.youtube.com/@studio-layl',false,3),
 ('طلت سمو — مقدمة استعدادية 2027','زفات','زفة طلة عروس','استوديو ليال',array['fx','full']::text[],'https://www.youtube.com/watch?v=gU_frH_T6y8',false,4),
 ('أقبلت','زفات','زفة طلة عروس','زينة عماد وعبدالمجيد عبدالله',array['fx','daf','full']::text[],'https://www.youtube.com/watch?v=IKYvQuSgnIw',false,5),
 ('في حضورك','زفات','زفة كوشة وملكة','محمد عبده',array['fx','full']::text[],'https://www.youtube.com/watch?v=t1KEn96hig4',false,6),
 ('جمال ما يوصف','زفات','زفة مسار عروس','راشد الماجد',array['fx','daf','full']::text[],'https://www.youtube.com/watch?v=KVU5Ds0f4bw',false,7),
 ('تحرسك الأذكار','زفات','دخلة عروس','استوديو ليال',array['fx','pure']::text[],'https://www.youtube.com/watch?v=uUtuWuHKd1I',false,8),
 ('عن جمالك','زفات','زفة كوشة وملكة','استوديو ليال',array['fx','daf','full']::text[],'https://www.youtube.com/@studio-layl',false,9),
 ('عقد المحبة','زفات','زفة كوشة وملكة','استوديو ليال',array['fx','full']::text[],'https://www.youtube.com/@studio-layl',false,10),
 ('لبيه','زفات','زفة عروس','استوديو ليال',array['daf','full']::text[],'https://www.youtube.com/@studio-layl',false,11)
) as v(title,category,description,artist,versions,youtube_url,featured,sort_order)
where not exists (select 1 from public.tracks t where t.title = v.title);

