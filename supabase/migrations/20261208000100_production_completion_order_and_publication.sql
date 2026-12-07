-- Production completion: Newdesign order fields, normalized track categories, and publication lifecycle.
-- Additive migration: existing tracks remain public by default to avoid an accidental blank catalogue.

alter table public.orders
  add column if not exists bride_name text not null default '' check (char_length(bride_name) <= 80),
  add column if not exists groom_name text not null default '' check (char_length(groom_name) <= 80),
  add column if not exists country text not null default '' check (char_length(country) <= 80),
  add column if not exists execution_mode text not null default 'تنفيذ حسب الطلب' check (execution_mode in ('تنفيذ حسب الطلب','جاهز مع تخصيص','استشارة قبل التنفيذ'));

alter table public.tracks
  add column if not exists category_id uuid references public.categories(id) on delete set null,
  add column if not exists publication_status text not null default 'published' check (publication_status in ('draft','published','archived')),
  add column if not exists artist_image_url text;

-- Preserve the existing free-text category while adding a stable relational link.
update public.tracks t
set category_id = c.id
from public.categories c
where t.category_id is null
  and (c.name = t.category or (t.category = 'زفات' and c.name = 'زفات عرايس'));

create index if not exists tracks_category_id_idx on public.tracks(category_id);
create index if not exists tracks_publication_status_sort_idx on public.tracks(publication_status, sort_order, created_at desc);
create index if not exists orders_country_idx on public.orders(country);

-- Public visitors must only receive published catalogue rows. Service-role admin queries remain unaffected.
drop policy if exists "Public can view published tracks" on public.tracks;
create policy "Public can view published tracks" on public.tracks
for select to anon, authenticated
using (publication_status = 'published');

-- Keep public order intake constrained to valid lifecycle values and bounded customer input.
drop policy if exists "Public can submit validated orders" on public.orders;
create policy "Public can submit validated orders" on public.orders
for insert to anon, authenticated
with check (
  status = 'new'
  and char_length(btrim(name)) between 1 and 80
  and char_length(bride_name) <= 80
  and char_length(groom_name) <= 80
  and char_length(country) <= 80
  and char_length(work_type) between 1 and 80
  and char_length(details) <= 1500
  and char_length(phone) <= 30
);

-- Seed only the approved Newdesign information architecture; no fabricated tracks or media are inserted.
-- Update matching names first because older deployments may use a different slug for the same category.
with seed(name, slug, subtitle, sort_order) as (values
  ('زفات عرايس', 'zafat-arayes', 'زفات تحمل أسماء العروسين وتفاصيل ليلة العمر.', 10),
  ('شيلات', 'sheilat', 'شيلات ترحيبية وفخر ومناسبات بصوت خليجي.', 20),
  ('زفات كورال', 'zafat-choral', 'تنفيذ جماعي يملأ لحظة الدخول بالحضور.', 30),
  ('معزوفات موسيقية', 'instrumentals', 'أجواء موسيقية هادئة وفخمة لمناسبتكم.', 40),
  ('إهداءات صوتية', 'audio-gifts', 'رسائل وإهداءات صوتية مصممة حول مناسبتكم.', 50),
  ('أعمال خاصة', 'custom-works', 'فكرة خاصة تبدأ من تفاصيلكم وتنتهي بعمل فريد.', 60)
)
update public.categories c
set slug = seed.slug, subtitle = seed.subtitle, sort_order = seed.sort_order, is_active = true, updated_at = now()
from seed
where c.name = seed.name;

with seed(name, slug, subtitle, sort_order) as (values
  ('زفات عرايس', 'zafat-arayes', 'زفات تحمل أسماء العروسين وتفاصيل ليلة العمر.', 10),
  ('شيلات', 'sheilat', 'شيلات ترحيبية وفخر ومناسبات بصوت خليجي.', 20),
  ('زفات كورال', 'zafat-choral', 'تنفيذ جماعي يملأ لحظة الدخول بالحضور.', 30),
  ('معزوفات موسيقية', 'instrumentals', 'أجواء موسيقية هادئة وفخمة لمناسبتكم.', 40),
  ('إهداءات صوتية', 'audio-gifts', 'رسائل وإهداءات صوتية مصممة حول مناسبتكم.', 50),
  ('أعمال خاصة', 'custom-works', 'فكرة خاصة تبدأ من تفاصيلكم وتنتهي بعمل فريد.', 60)
)
insert into public.categories (name, slug, subtitle, sort_order, is_active)
select seed.name, seed.slug, seed.subtitle, seed.sort_order, true
from seed
where not exists (select 1 from public.categories c where c.name = seed.name or c.slug = seed.slug);

update public.tracks t
set category_id = c.id
from public.categories c
where t.category_id is null
  and (c.name = t.category or (t.category = 'زفات' and c.name = 'زفات عرايس'));
