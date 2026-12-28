ALTER TABLE public.hero_slides
  ADD COLUMN IF NOT EXISTS mobile_image_url text;

ALTER TABLE public.hero_slides
  ADD CONSTRAINT hero_slides_mobile_image_length
  CHECK (mobile_image_url IS NULL OR char_length(mobile_image_url) <= 1000);
