ALTER TABLE public.tracks
  ADD COLUMN price_sar numeric(10,2) CHECK (price_sar IS NULL OR price_sar >= 0),
  ADD COLUMN cover_image_url text NOT NULL DEFAULT '' CHECK (char_length(cover_image_url) <= 1000);

ALTER TABLE public.orders
  ADD COLUMN items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
  ADD COLUMN total_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0);

COMMENT ON COLUMN public.tracks.price_sar IS 'Public catalogue price in Saudi riyals; NULL means not yet configured.';
COMMENT ON COLUMN public.tracks.cover_image_url IS 'Optional public cover image URL for catalogue cards.';
COMMENT ON COLUMN public.orders.items IS 'Immutable item and price snapshot captured when the customer submits a cart.';
COMMENT ON COLUMN public.orders.total_amount IS 'Server-calculated cart total in Saudi riyals.';
