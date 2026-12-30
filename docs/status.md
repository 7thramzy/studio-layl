# نقطة الاستئناف — استوديو ليل

## الوضع الحالي الآن (Resume Point)
- **الفرع:** `work/studio-layl-project-memory-and-delivery`
- **commit الأساس:** `606cdf1cb2a8dd1ac91d1038df1bd19f44ffa985` (أحدث main وقت إنشاء الفرع؛ main لم يتغير عند آخر تحقق).
- **آخر commit برمجي مختبر:** `3595acec67a3b8b6d2074afb43199f131a04b85e` (نجح CI). آخر تحديثات التوثيق: `14f2d7b4ff8562fd101b9077acd3b43cad44eeb6` و`da8065d45a427949b29cdd291d8229923bd971bb`.
- **آخر ملف عُدّل:** `src/components/StudioLayl.tsx`؛ أزيل مرجع أخير لقائمة المناسبات التجريبية واستبدل بقائمة المناسبات المدارة من قاعدة البيانات.
- **آخر إنجاز:** نجح GitHub Actions Quality Checks بالكامل: lint، TypeScript، 15 اختباراً، وProduction build.
- **الخطوة التالية:** اختبار ما يمكن بأمان على مشروع Supabase المجاني الحالي دون إنشاء فرع أو تعديل دائم للإنتاج. اختبار ترحيل الفنانين نُفذ داخل transaction وانتهى بـ ROLLBACK؛ رفع فيديو حقيقي ما زال يحتاج قناة رفع تفاعلية/Storage غير متاحة عبر أدوات الجلسة.

## حالة المراحل
- المرحلة 1 — تأسيس الذاكرة: **مكتملة**.
- المرحلة 2 — المحور 1: الشيفرة والترحيل واختبار SQL مكتوب ومشغّل بنجاح داخل transaction rollback على المشروع المجاني؛ لا يوجد artist_id بعد انتهاء الاختبار، ولم تُسجل migration في ledger.
- المرحلة 2 — المحور 2: مراجعة الكود ووجود bucket خاص وسياسة قراءة المنشور مؤكدة؛ رفع فيديو وتشغيله فعلياً ما زالا متبقيين.
- المرحلة 2 — المحور 3: جرد الإنتاج قراءة فقط مكتمل، ولا توجد مؤشرات نصية مباشرة على demo/test/sample؛ فحص الروابط بصرياً لم يكتمل.
- المرحلة 2 — المحور 4: مراجعة الكود مكتملة: SAR فقط، نموذج صفحة واحدة، خيارات التسليم، إرشادات المقاسات، YouTube متعدد، توحيد اسم العلامة، وإزالة مسار الطلب التجريبي. اختبار واجهة الطلب وYouTube عملياً متبقٍ.
- المرحلة 2 — المحور 5: توثيق قاعدة البيانات وStorage والمتغيرات مكتمل مبدئياً؛ مصالحة سجل migrations Supabase/Drizzle مفتوحة.
- المرحلة 3 — GitHub Actions Quality Checks: **نجاح كامل** على commit `3595acec67a3b8b6d2074afb43199f131a04b85e`.
- المرحلة 3 — Vercel Preview: تم إنشاء معاينات تلقائياً عبر تكامل GitHub. معاينة commit `97a681f...` كانت READY؛ تم إلغاء معاينة commit `eea6808...` و`3595ace...` لتجنب استمرار نشر معاينات جديدة. لا يوجد نشر Production مقصود.
- ملاحظة CI: lint صفر أخطاء مع 7 تحذيرات؛ TypeScript ناجح؛ 4 test files و15 tests ناجحة؛ Production build ناجح.

## نتائج جرد الإنتاج (SELECT فقط)
- مشروع Supabase: `layal-studio`, ref `fjwhkxxvpqyospfjehik`, region `ap-northeast-2`, الحالة `ACTIVE_HEALTHY`.
- 19 عملاً، كلها منشورة وصوتية وقت الفحص؛ 7 لديها audio_path، و17 لديها YouTube URL، و8 لديها cover URL، ولا يوجد video_path.
- 8 فنانين و9 مناسبات، جميعها مفعلة؛ 5 بنرات لها image URLs.
- 6 أعمال فقط تطابق أسماء فنانين مسجلين بشكل فريد؛ 13 لا تطابق. لم يتم إنشاء فنانين أو تعديل أي سجل.
- لم تظهر كلمات demo/test/sample في العناوين أو الأوصاف.
- Buckets: `studio-images` public/WebP/10MiB، `track-audio` private/50MiB، `track-videos` private/200MiB.

## اختلاف migrations — عائق قبل أي تطبيق قاعدة
- سجل Supabase الإنتاجي يحتوي 26 migration؛ مجلد `supabase/migrations` في main يحتوي 18 ملفاً.
- بعض الإصدارات المفقودة من مجلد Supabase لها ملفات مقابلة/قريبة في Drizzle، لكن أسماء/أرقام الإصدارات لا تتطابق، وبعضها لا يظهر له ملف مقابل واضح.
- يوجد اختلاف timestamp لترحيل `link_showcase_occasions_to_tracks`.
- التفاصيل والمقارنة في `docs/database.md`. لا تستخدم `supabase db push` ولا تطبق أي migration على الإنتاج قبل مصالحة كاملة.

## تغييرات الفرع
- `docs/agent.md`, `docs/architecture.md`, `docs/tasks.md`, `docs/status.md`: ذاكرة المشروع.
- `docs/database.md`: توثيق Supabase وجرد الإنتاج واختلاف migrations.
- `supabase/migrations/20261231000100_link_tracks_to_artists.sql`: artist_id FK وbackfill محافظ وtriggers.
- `supabase/tests/artist_linking.sql`: اختبار تكاملي rollback-safe؛ شُغّل مع migration داخل معاملة انتهت بـ ROLLBACK على مشروع Free.
- تحديث Supabase types وPublicTrack وعمليات الإدارة واختيار الفنان بالـ ID؛ النص يبقى fallback.
- حماية حذف الفنان المرتبط من لوحة الإدارة.
- إزالة fallback بيانات DEMO للأعمال والتصنيفات والفنانين والمناسبات من واجهة الزوار، وإزالة DEMO-PREVIEW من الطلبات.
- توحيد النصوص المرئية إلى «استوديو ليل».
- مراجعة واجهة SAR، نموذج الطلب، خيارات التسليم، إرشادات المقاسات، وروابط YouTube المتعددة.
- تحديث `.github/workflows/quality.yml` ليعمل push على `work/**`.

## العوائق والقرارات المطلوبة
- **اختبار Supabase:** المستخدم رفض إنشاء فرع مدفوع وطلب استخدام الموجود المجاني. منظمة `ssecond` وخطة المشروع `layal-studio` مؤكدة كـ `free`. استخدمنا اختبار SQL واحداً يجمع migration واختبار العلاقات داخل `BEGIN ... ROLLBACK`؛ النتيجة بلا أخطاء، وفحص ما بعده أكد أن `tracks.artist_id` غير موجود (أي أن التغييرات لم تبق).
- **اختبار الفيديو من لوحة الإدارة:** يتطلب بيئة Supabase اختبار وحساب دخول ومتصفح تفاعلي. أدوات المتصفح المتاحة في وضع المحادثة قراءة فقط؛ يلزم Work mode/تحكم متصفح تفاعلي أو إجراء المستخدم لخطوة الرفع.
- **migration ledger:** يلزم مصالحة Supabase/Drizzle قبل أي دفع/نشر قاعدة.
- لا توجد أي migration مطبقة على الإنتاج، ولا يوجد أي تعديل على بيانات الإنتاج.
- لا دمج إلى main ولا نشر Production دون موافقة.
- معاينات Vercel التي أنشأها التكامل تلقائياً ليست Production؛ تم إلغاء أحدث معاينات الفرع. لا تفتح أو تستخدم معاينة مرتبطة بقاعدة الإنتاج لإجراء CRUD.

## سجل الجلسة
- بدأ الفرع من `main@606cdf1cb2a8dd1ac91d1038df1bd19f44ffa985`.
- أنشئت ملفات الذاكرة الأربعة أولاً قبل تعديل الكود.
- نُفذت علاقة الفنان بالعمل وإزالة بيانات DEMO.
- اكتشف TypeScript مرجعاً متبقياً لـ `SUB_OCCASIONS`؛ تم إصلاحه، ثم نجحت جميع فحوص CI.
- تم جرد قاعدة الإنتاج بعمليات SELECT فقط؛ لم يتم تغيير بيانات أو Storage.


## تحديث التحقق على الخطة المجانية — 2026-12-31
- تأكيد خطة منظمة Supabase: `free`، والمشروع `layal-studio` نشط `ACTIVE_HEALTHY`.
- GitHub Actions run `52848472349` اكتمل `success`: Lint وTypeScript وUnit tests وProduction build جميعها ناجحة.
- شُغّل نص migration الفنانين واختبار SQL التكاملي في استدعاء SQL واحد داخل معاملة `BEGIN ... ROLLBACK` على قاعدة المشروع الحالية. نجح التنفيذ دون خطأ؛ استعلام ما بعد الاختبار أكد عدم وجود العمود `tracks.artist_id`، كما لم تُضف migration إلى سجل Supabase.
- فحص Storage قراءة فقط أكد `track-videos` خاص بحد 200 MiB وMIME: WebM/MP4/QuickTime، وسياسة SELECT تسمح بقراءة ملفات الأعمال المنشورة ذات `media_type='video'` فقط.
- لم يتم رفع ملف فيديو أو اختبار مشغل المتصفح فعلياً؛ أدوات Storage upload غير متاحة في الاتصال الحالي. لم تُغيّر أي بيانات إنتاج أو كائنات Storage.
- فحص Supabase Issues أظهر تحذيرين متعلقين بتعدد سياسات INSERT على `orders` (أداء)، وتحذيراً لتعطيل حماية كلمات المرور المسربة في Supabase Auth. لا نستخدم Supabase Auth في دخول لوحة الإدارة المخصص؛ لم تُجرَ أي تغييرات على الإعدادات.

- آخر مقارنة للفروع: `work/studio-layl-project-memory-and-delivery` متقدم عن `main` بـ 45 commit ولا يتأخر عنه؛ `main` بقي على commit الأساس `606cdf1cb2a8dd1ac91d1038df1bd19f44ffa985` أثناء التحقق. لم يتم الدمج أو نشر Production.
