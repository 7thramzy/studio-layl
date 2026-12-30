-- Editable public-facing copy for the storefront.
-- Apply only after the existing Supabase migration ledger has been reconciled.
create table if not exists public.site_content (
  content_key text primary key,
  label text not null,
  section text not null default 'home',
  content_value text not null default '',
  is_public boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint site_content_key_length check (char_length(btrim(content_key)) between 2 and 120),
  constraint site_content_label_length check (char_length(btrim(label)) between 1 and 120),
  constraint site_content_value_length check (char_length(content_value) <= 5000),
  constraint site_content_section_length check (char_length(btrim(section)) between 1 and 80)
);

alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
revoke insert, update, delete on public.site_content from anon, authenticated;
grant all on public.site_content to service_role;

drop policy if exists "Public can read published site content" on public.site_content;
create policy "Public can read published site content"
  on public.site_content for select
  to anon, authenticated
  using (is_public = true);

insert into public.site_content (content_key, label, section, content_value, sort_order)
values
  ('home.best_sellers.eyebrow','النص الصغير لقسم الأكثر استماعاً','home','اختيارات ليل',10),
  ('home.best_sellers.title','عنوان قسم الأكثر استماعاً','home','الأكثر استماعاً',20),
  ('home.artists.eyebrow','النص الصغير لقسم الفنانين','home','أصوات الخليج',30),
  ('home.artists.title','عنوان قسم الفنانين','home','كبار الفنانين',40),
  ('home.about.eyebrow','عنوان ترحيب قسم التعريف','home','أهلاً بكم في عالم استوديو ليل',50),
  ('home.about.title','عنوان قسم التعريف','home','ليلتك تستحق زفّة استثنائية',60),
  ('home.about.description','وصف قسم التعريف','home','زفات خاصة تُنفّذ باسم العروس والعريس، وأعذب الأصوات الخليجية، ومعزوفات وشيلات تليق بأجمل مناسباتكم.',70),
  ('home.preview.title','عنوان قسم المعاينات الموسيقية','home','استمع لأجواء استوديو ليل',80),
  ('home.preview.description','وصف قسم المعاينات الموسيقية','home','مقاطع صوتية حقيقية من مكتبة الاستوديو بتوزيع نقي وجودة احترافية.',90),
  ('home.library.eyebrow','النص الصغير لقسم مكتبة الأعمال','home','مكتبة الاستوديو',100),
  ('home.library.title','عنوان قسم مكتبة الأعمال','home','أعمال تلامس الإحساس',110),
  ('home.library.description','وصف قسم مكتبة الأعمال','home','استكشف نماذج من أعمالنا، لتحديد الإحساس الأقرب إلى المناسبة.',120),
  ('home.categories.eyebrow','النص الصغير لقسم المناسبات','home','تصفح حسب القسم',130),
  ('home.categories.title','عنوان قسم المناسبات','home','تصفح المناسبات',140),
  ('home.versions.eyebrow','النص الصغير لقسم النسخ الصوتية','home','تصفح حسب النسخة',150),
  ('home.versions.title','عنوان قسم النسخ الصوتية','home','تصفح حسب النسخة الصوتية',160),
  ('home.versions.description','وصف قسم النسخ الصوتية','home','موسيقى كاملة، إيقاع ودف، مؤثرات بدون موسيقى، أو صوت صافي.',170),
  ('home.special.eyebrow','النص الصغير لقسم الزفة الخاصة','home','زفّتك الخاصة',180),
  ('home.special.title','عنوان قسم الزفة الخاصة','home','زفّتك الخاصة تبدأ من هنا',190),
  ('home.special.description','وصف قسم الزفة الخاصة','home','تحديد العمل المناسب، وتدوين اسم العروس واسم المعرس، مع ترك تفاصيل التنفيذ والتجهيز علينا.',200),
  ('home.special.cta','نص زر طلب الزفة الخاصة','home','اطلب زفّتك الخاصة',210),
  ('home.steps.eyebrow','النص الصغير لقسم خطوات الطلب','home','خطوات واضحة',220),
  ('home.steps.title','عنوان قسم خطوات الطلب','home','كيف تطلب زفّتك؟',230),
  ('home.steps.description','وصف قسم خطوات الطلب','home','رحلة سلسة من اختيار العمل حتى استلام النسخة النهائية.',240),
  ('home.quote.text','الاقتباس التعريفي','home','ليست مجرد زفة؛ إنها نغمة تبقى كلما عادت الذاكرة إلى تلك الليلة.',250),
  ('home.quote.signature','التوقيع أسفل الاقتباس','home','استوديو ليل — نصنع صوت لحظتكم',260),
  ('footer.description.title','عنوان تذييل الموقع','footer','زفات خاصة، كورال، شيلات ومعزوفات',270),
  ('footer.description.body','وصف تذييل الموقع','footer','بكل حب لأجمل لياليكم • تواصلوا معنا مباشرة عبر القناة الأنسب لكم.',280)
on conflict (content_key) do nothing;

create index if not exists site_content_public_order_idx
  on public.site_content (is_public, section, sort_order);
