create index if not exists hero_slides_preview_track_id_idx on public.hero_slides(preview_track_id);
create index if not exists hero_slides_target_category_id_idx on public.hero_slides(target_category_id);
create index if not exists order_status_history_changed_by_idx on public.order_status_history(changed_by);
