# قاعدة البيانات وإعداد Supabase — استوديو ليل

## حدود السلامة
- هذا المستند يجمع معلومات إعداد عامة وقراءة جردية فقط.
- لم تُطبّق أي migration جديدة على قاعدة الإنتاج أثناء هذه المهمة.
- لا تستخدم مفاتيح خدمة أو كلمات مرور داخل المستودع أو هذا المستند.
- لا تنفذ `supabase db push` على الإنتاج قبل حل اختلاف سجل migrations الموضح أدناه، واختبار الترحيل في بيئة منفصلة، والحصول على موافقة المالك.

## مشروع Supabase المرتبط
- اسم المشروع: `layal-studio`.
- Project ref: `fjwhkxxvpqyospfjehik`.
- المنطقة: `ap-northeast-2`.
- الحالة عند الفحص: `ACTIVE_HEALTHY`.
- النظام يستخدم مصادقة إدارية مخصصة عبر `admin_users` و`admin_sessions`، ولا يستخدم Supabase Auth.

## الجداول الأساسية المرصودة
- `tracks`: 19 عملاً في الكتالوج وقت الفحص.
- `categories`: تصنيفات الأعمال.
- `showcase_items`: 8 فنانين و9 مناسبات؛ كلها مفعلة في نتيجة الجرد.
- `orders`: طلبات العملاء مع snapshot للأسعار والعناصر.
- `hero_slides`: 5 شرائح بنرات في نتيجة الاستعلام الدقيق.
- `testimonials`: آراء العملاء.
- `admin_users`, `admin_sessions`: حسابات وجلسات الإدارة المخصصة.
- `order_status_history`, `order_intake_attempts`, `admin_login_attempts`, `audio_preview_attempts`, `mood_requests`: جداول مساندة.

## نتيجة مراجعة الكتالوج (قراءة فقط)
تم تنفيذ SELECT فقط على قاعدة الإنتاج؛ لم يتم تعديل أي سجل:
- 19 عملاً، جميعها `published` و`media_type='audio'` وقت الفحص.
- لا توجد أعمال ذات `video_path` حالياً.
- 7 أعمال لها `audio_path`، و17 لها رابط YouTube، و8 لها `cover_image_url`.
- 8 سجلات فنانين و9 مناسبات، كلها مفعلة.
- لم يظهر أي تطابق لكلمات `demo` أو `test` أو `sample` في عناوين الأعمال أو أوصافها.
- تطابق اسم الفنان النصي مع اسم فنان مسجل (بعد trim ومقارنة غير حساسة لحالة الأحرف) في 6 أعمال فقط؛ 13 عملاً لم يطابق اسمه فناناً مسجلاً بشكل فريد. لا تُنشئ أو تحذف سجلات تلقائياً لهذه الحالات؛ يبقى النص الاحتياطي حتى مراجعتها.
- جميع صور المناسبات والبنرات الخمسة كانت لها روابط صور في الاستعلام. لم يتم اختبار كل رابط صورة بصرياً.
- فحص كتالوج إضافي في 2026-12-31: 12 من 19 عملاً منشوراً بلا سعر محدد، و11 بلا غلاف، و2 بلا رابط YouTube، ورابط واحد يشير إلى Instagram، و5 روابط تشير إلى قناة YouTube بدلاً من فيديو محدد. لا يمكن عرض قناة YouTube داخل مشغل فيديو مضمن؛ يلزم رابط فيديو مباشر أو اعتماد رابط القناة كرابط خارجي.
- 9 أعمال تحمل قيمة الفنان النصية القديمة `استوديو ليل الأمسيات`. تمت معالجة عرض هذه القيمة في الواجهة والإدارة لتظهر `استوديو ليل` دون تعديل بيانات الإنتاج. لا توجد سجلات `showcase_items` باسم العلامة القديمة.
- لم تظهر خصومات غير صالحة، أو أعمال بلا تصنيف، أو مدد تتجاوز 15 دقيقة، أو أعمال منشورة غير مكتملة الحالة، وفق فحص SQL.
- عدم وجود كلمات demo/test/sample لا يثبت أن كل سجل إنتاجي؛ التصنيف النهائي يحتاج مراجعة مالك الكتالوج.

## Supabase Storage
| Bucket | Public | الحد الأقصى المرصود | MIME المسموح |
|---|---:|---:|---|
| `studio-images` | نعم | 10 MiB | `image/webp` |
| `track-audio` | لا | 50 MiB | `audio/mpeg`, `audio/mp4`, `audio/aac`, `audio/wav`, `audio/x-wav`, `audio/ogg`, `audio/flac` |
| `track-videos` | لا | 200 MiB | `video/webm`, `video/mp4`, `video/quicktime` |

الفيديوهات والصوتيات خاصة. روابط التشغيل/الرفع الموقعة تصدر من الخادم. لا تحوّل bucket الفيديو إلى public.

## اختلاف سجل migrations — يحتاج حلاً قبل أي نشر قاعدة
عند المقارنة بين سجل migrations الفعلي في Supabase ومجلد `supabase/migrations/` على `main` ظهر اختلاف مهم:
- سجل Supabase يحتوي 26 إصداراً.
- مجلد `supabase/migrations/` في `main` يحتوي 18 ملفاً.
- توجد إصدارات في سجل Supabase لا تحمل ملفات بنفس الإصدار في مجلد Supabase، منها:
  - `20261112214919 custom_admin_auth`
  - `20261112220639 seed_admin_user_h_shem`
  - `20261129183825 0006_cart_pricing`
  - `20261129185145 0007_dynamic_categories`
  - `20261129193003 0008_cinematic_manageable_hero`
  - `20261129195122 0009_track_discounts`
  - `20261129202053 add_secondary_admin_account`
  - `20261220191710 add_manageable_showcase_sections`
- توجد ملفات مقابلة/قريبة في `drizzle/migrations/` لبعض هذه التغييرات، لكن أسماءها وأرقامها لا تطابق سجل Supabase واحداً لواحد.
- يوجد أيضاً اختلاف إصدار في ترحيل ربط عناصر العرض بالأعمال: سجل Supabase يسجل `20261220195038 link_showcase_occasions_to_tracks`، بينما المستودع يحتوي `20261220225000_link_showcase_occasions_to_tracks.sql`. لا تعتبرهما ترحيلين مختلفين قبل مقارنة المحتوى.
- توجد ملفات Drizzle مزدوجة بأرقام بادئة مكررة (مثل 0002 و0006 و0007)، ما يؤكد ضرورة تحديد مصدر الحقيقة قبل استعمال Drizzle أو Supabase CLI.
- النتيجة: لا تزامن سجل migrations تلقائياً ولا تعِد تطبيق الملفات القديمة. يلزم تدقيق hash/content لكل إصدار وتوثيق mapping موحد قبل اعتماد مسار deploy.

## ترحيل علاقة الفنان بالعمل على فرع العمل
الملف الجديد:
`supabase/migrations/20261231000100_link_tracks_to_artists.sql`

يضيف:
- `tracks.artist_id` nullable FK إلى `showcase_items.id`.
- تحقق trigger أن السجل المشار إليه `kind='artist'`.
- backfill محافظ للمطابقات الفريدة بعد trim/lower فقط.
- مزامنة `tracks.artist` النصي عند ربط الفنان أو تغيير اسمه.
- منع تحويل فنان مرتبط إلى مناسبة.
- FK `ON DELETE SET NULL` يحافظ على النص الاحتياطي إذا حذف سجل الفنان خارج لوحة الإدارة.

**حالة الترحيل:** موجود في فرع GitHub فقط، ولم يُحفظ على Supabase الإنتاج أو يُسجل في migration ledger. إعادة فحص 2026-12-31 أكدت أن `artist_id` غير موجود، وعدد migration المسجلة بقي 26. في 2026-12-31 شُغّل نص الترحيل واختبار `supabase/tests/artist_linking.sql` داخل معاملة واحدة `BEGIN ... ROLLBACK` على المشروع المجاني؛ نجح التنفيذ، ثم تأكد استعلام مستقل أن العمود `tracks.artist_id` غير موجود بعد الاختبار. هذا يختبر SQL/القيود والـ triggers مؤقتاً، لكنه لا يختبر CRUD من لوحة الإدارة بشكل حي.

## متغيرات البيئة
أنشئ ملف `.env` محلياً من `.env.example` وضع القيم من مخزن أسرار آمن. الأسماء التي يستخدمها المشروع:
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — خادمي فقط، لا يُعرض في المتصفح.
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `DATABASE_URL` — اختياري حسب مسار Drizzle.
- `NITRO_PRESET` — إعداد بناء Vercel.

لا تضع قيمة حقيقية لأي متغير في Git أو لقطات الشاشة أو تقارير الدعم.

## الإعداد والتطوير
```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run lint
NITRO_PRESET=vercel npm run build
```

## النسخ الاحتياطي والاستعادة
1. خذ نسخة احتياطية من قاعدة البيانات وملفات Storage قبل أي تغيير إنتاجي.
2. أنشئ بيئة اختبار منفصلة لا تحمل بيانات العملاء أو بيانات إنتاج حساسة.
3. طابق سجل migrations مع ملفات Git، وحدد مساراً واحداً معتمداً.
4. طبّق migrations على بيئة الاختبار، ثم افحص schema وRLS وStorage واختبارات التطبيق.
5. استعد البيانات من النسخة الاحتياطية فقط في بيئة مصرح بها، ولا تنقل ملفات اختبار إلى الإنتاج.
6. تطبيق أي migration على الإنتاج يحتاج موافقة المالك وخطة rollback موثقة.

## المهام المفتوحة
- توحيد سجل migrations بين Supabase وDrizzle.
- تجهيز قناة اختبار آمنة لا تستخدم بيانات الإنتاج لإجراء CRUD/رفع الفيديو؛ المستخدم طلب عدم إنشاء فرع مدفوع.
- مصالحة migration ledger ثم تطبيق migration artist relation على بيئة اختبار دائمة واختبار backfill وCRUD الحي.
- اختبار رفع فيديو فعلي وتشغيله من واجهة الموقع على الجوال والكمبيوتر (لم يُنفذ بعد).

## تأكيد عدم تغيير الإنتاج بعد التحقق
- `storage.objects` في bucket `track-videos`: صفر ملفات.
- `tracks` حيث `media_type='video'` أو `video_path` غير فارغ: صفر.
- عمود `tracks.artist_id`: غير موجود بعد اختبار transaction rollback.
- سجل Supabase migrations: 26 إصداراً كما كان.


## جدول نصوص الموقع القابلة للتحرير (فرع feat/studio-layl-social-media-cms)
- أضيف ملف migration: `supabase/migrations/20261231000200_manageable_site_copy.sql`.
- الجدول `public.site_content` يخزن `content_key`, `label`, `section`, `content_value`, `is_public`, `sort_order`, و`updated_at`.
- RLS مفعّل. سياسة SELECT العامة تسمح فقط بالصفوف التي `is_public=true` لـ `anon, authenticated`. لا توجد سياسات كتابة عامة؛ تم سحب INSERT/UPDATE/DELETE من الأدوار العامة ومنح صلاحيات الجدول لـ `service_role` لاستخدام Server Functions بعد التحقق من جلسة الإدارة المخصصة.
- مفاتيح seed تغطي العناوين والأوصاف التحريرية الرئيسية للصفحة الرئيسية والتذييل. لا تشمل بعد كل نصوص الواجهات التشغيلية أو إنشاء أقسام CMS حرة.
- واجهة الزوار تعود للنصوص الافتراضية المدمجة إذا لم يكن الجدول متاحاً، لتجنب تعطيل الموقع قبل تطبيق migration.
- اختبار SQL rollback-safe في `supabase/tests/site_content.sql`.
- **الحالة:** migration غير مطبقة. لا تنفذها على الإنتاج قبل مصالحة سجل migrations وموافقة المالك.


### كتل المحتوى المخصصة
- يسمح Server Function `adminAddSiteContent` بإنشاء مفاتيح `home.custom.<uuid>` ضمن القسم `home.custom` بعد التحقق من جلسة الإدارة.
- تعرض الصفحة الرئيسية الصفوف العامة من هذا القسم بعد قسم التعريف. يمكن تعديل المحتوى أو إخفاؤه أو حذفه من لوحة الإدارة.
- لا تمنح أدوار `anon` أو `authenticated` صلاحيات كتابة؛ خدمة الخادم تستخدم `service_role` بعد تحقق نظام الإدارة المخصص.
