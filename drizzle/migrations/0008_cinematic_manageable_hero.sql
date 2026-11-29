CREATE TABLE IF NOT EXISTS public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kicker text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT 'اكتشف الأعمال',
  cta_action text NOT NULL DEFAULT 'category',
  target_category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  image_url text,
  preview_track_id uuid REFERENCES public.tracks(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hero_slides_kicker_length CHECK (char_length(btrim(kicker)) BETWEEN 1 AND 80),
  CONSTRAINT hero_slides_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  CONSTRAINT hero_slides_body_length CHECK (char_length(body) <= 600),
  CONSTRAINT hero_slides_cta_length CHECK (char_length(btrim(cta_label)) BETWEEN 1 AND 80),
  CONSTRAINT hero_slides_cta_action CHECK (cta_action IN ('category', 'request')),
  CONSTRAINT hero_slides_image_length CHECK (image_url IS NULL OR char_length(image_url) <= 1000),
  CONSTRAINT hero_slides_sort_order CHECK (sort_order BETWEEN 0 AND 9999)
);

CREATE INDEX IF NOT EXISTS hero_slides_public_order_idx
  ON public.hero_slides (is_active, sort_order, created_at);

ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active hero slides" ON public.hero_slides;
CREATE POLICY "Public can read active hero slides"
  ON public.hero_slides
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

GRANT SELECT ON public.hero_slides TO anon, authenticated;

INSERT INTO public.hero_slides
  (kicker, title, body, cta_label, cta_action, target_category_id, preview_track_id, sort_order, is_active)
SELECT
  'زفات الزواج',
  'لحظتكم تستحق صوتًا لا يُنسى.',
  'نصنع زفات تحمل أسماءكم وتفاصيل مناسبتكم، لتبقى أجمل لحظاتكم حاضرة في الذاكرة.',
  'اكتشف زفات الزواج',
  'category',
  c.id,
  (SELECT t.id FROM public.tracks t WHERE t.category = c.name ORDER BY t.featured DESC, t.sort_order, t.created_at DESC LIMIT 1),
  10,
  true
FROM public.categories c
WHERE c.slug = 'zafat-arayes';

INSERT INTO public.hero_slides
  (kicker, title, body, cta_label, cta_action, target_category_id, preview_track_id, sort_order, is_active)
SELECT
  'شيلات ومناسبات',
  'لكل إنجاز نغمة تليق به.',
  'شيلات بصوت الفخر، وكلمات تصنع للحظة حضورًا يليق بصاحبها.',
  'استكشف الشيلات',
  'category',
  c.id,
  (SELECT t.id FROM public.tracks t WHERE t.category = c.name ORDER BY t.featured DESC, t.sort_order, t.created_at DESC LIMIT 1),
  20,
  true
FROM public.categories c
WHERE c.slug = 'sheilat';

INSERT INTO public.hero_slides
  (kicker, title, body, cta_label, cta_action, preview_track_id, sort_order, is_active)
VALUES
  (
    'عمل يحمل اسمكم',
    'حكاية صوتية لا تشبه غيرها.',
    'من أول فكرة إلى آخر تفصيلة، نصنع العمل حول مناسبتكم وما تحبون أن يبقى منها.',
    'ابدأ طلبك الخاص',
    'request',
    (SELECT t.id FROM public.tracks t ORDER BY t.featured DESC, t.sort_order, t.created_at DESC LIMIT 1),
    30,
    true
  );
