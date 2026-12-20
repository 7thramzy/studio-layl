-- Manageable homepage showcase sections: artists and specialized occasions.
create table if not exists public.showcase_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('artist','occasion')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  slug text not null,
  description text not null default '',
  image_url text not null default '',
  search_term text not null default '',
  sort_order integer not null default 0 check (sort_order between 0 and 9999),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(kind, slug)
);
create index if not exists showcase_items_kind_active_order_idx on public.showcase_items(kind, is_active, sort_order);
alter table public.showcase_items enable row level security;
revoke all on public.showcase_items from anon, authenticated;
grant select on public.showcase_items to anon, authenticated;
drop policy if exists "Public can read active showcase items" on public.showcase_items;
create policy "Public can read active showcase items" on public.showcase_items for select to anon, authenticated using (is_active = true);

insert into public.showcase_items(kind,name,slug,description,image_url,search_term,sort_order,is_active) values
('artist','عبدالمجيد عبدالله','abdulmajeed-abdullah','','/covers/khadhak-ya-hath-qalbah.webp','عبدالمجيد عبدالله',10,true),
('artist','حسين الجسمي','hussain-aljassmi','','/covers/aldar-althameen.webp','حسين الجسمي',20,true),
('artist','ديانا كرزون','diana-karazon','','/covers/badr-altamam.webp','ديانا كرزون',30,true),
('artist','محمد عبده','mohammed-abdu','','','محمد عبده',40,true),
('artist','راشد الماجد','rashed-almajid','','','راشد الماجد',50,true),
('artist','ماجد المهندس','majid-almuhandis','','','ماجد المهندس',60,true),
('artist','إسماعيل مبارك','ismail-mubarak','','','إسماعيل مبارك',70,true),
('artist','غناء المجموعة','group-vocals','','/covers/mzoon-alteeb.webp','غناء المجموعة',80,true),
('occasion','زفات طلة','bridal-entrance','زفات طلة ودخول العروس','/covers/aqbalat-bilhoun.webp','طلة',10,true),
('occasion','زفات مسار','bridal-procession','زفات المسار','/covers/khadhak-ya-hath-qalbah.webp','مسار',20,true),
('occasion','زفات كوشة','stage-zaffat','زفات الكوشة','/covers/ya-hathi-maak.webp','كوشة',30,true),
('occasion','زفات عريس','groom-zaffat','زفات خاصة بالعريس','/covers/aldar-althameen.webp','عريس',40,true),
('occasion','زفات وداعية','farewell-zaffat','زفات الوداعية','/covers/badr-altamam.webp','وداع',50,true),
('occasion','زفات ملكة','engagement-zaffat','زفات الملكة','/covers/mzoon-alteeb.webp','ملكة',60,true),
('occasion','زفات بدون موسيقى','music-free-zaffat','زفات بدون موسيقى','/covers/mahrouz-bilrahman.webp','بدون موسيقى',70,true),
('occasion','شيلات أفراح','celebration-sheilat','شيلات الأفراح','/banners/hero-sheilat-gold.webp','شيلة',80,true),
('occasion','معزوفات خاصة','custom-instrumentals','معزوفات خاصة','/banners/hero-poetry-quill.webp','معزوف',90,true)
on conflict(kind,slug) do nothing;
