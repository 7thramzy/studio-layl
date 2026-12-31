ALTER TABLE public.tracks
  ADD COLUMN IF NOT EXISTS show_new_badge boolean NOT NULL DEFAULT false;
