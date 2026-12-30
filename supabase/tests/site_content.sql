-- Run only against an isolated test database after applying the site_content migration.
-- The transaction is always rolled back and creates no lasting content.
begin;

insert into public.site_content (content_key, label, section, content_value, is_public, sort_order)
values ('test.cms.roundtrip', 'اختبار مدير المحتوى', 'test', 'قبل التعديل', false, 9999)
on conflict (content_key) do update set content_value = excluded.content_value;

insert into public.site_content (content_key, label, section, content_value, is_public, sort_order)
values ('test.cms.custom', 'نص مخصص', 'home.custom', 'نص جديد', true, 500);

update public.site_content
set content_value = 'بعد التعديل'
where content_key = 'test.cms.roundtrip';

do $$
begin
  if not exists (
    select 1 from public.site_content
    where content_key = 'test.cms.custom'
      and section = 'home.custom'
      and content_value = 'نص جديد'
  ) then
    raise exception 'site_content custom insert failed';
  end if;
  if not exists (
    select 1 from public.site_content
    where content_key = 'test.cms.roundtrip'
      and content_value = 'بعد التعديل'
      and is_public = false
  ) then
    raise exception 'site_content admin roundtrip failed';
  end if;
end $$;

rollback;
