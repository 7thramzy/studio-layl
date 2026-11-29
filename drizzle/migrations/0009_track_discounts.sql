ALTER TABLE public.tracks
  ADD COLUMN IF NOT EXISTS discount_price_sar numeric;

ALTER TABLE public.tracks
  DROP CONSTRAINT IF EXISTS tracks_discount_price_sar_check;

ALTER TABLE public.tracks
  ADD CONSTRAINT tracks_discount_price_sar_check
  CHECK (
    discount_price_sar IS NULL
    OR (
      price_sar IS NOT NULL
      AND discount_price_sar >= 0
      AND discount_price_sar < price_sar
    )
  );

COMMENT ON COLUMN public.tracks.discount_price_sar IS
  'Optional promotional price in SAR. When present it must be lower than the regular price_sar; server-calculated order totals use this value.';
