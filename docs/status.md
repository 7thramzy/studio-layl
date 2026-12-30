# نقطة الاستئناف — استوديو ليل

## الوضع الحالي الآن (Resume Point)
- **الفرع:** `work/studio-layl-project-memory-and-delivery`
- **commit الأساس:** `606cdf1cb2a8dd1ac91d1038df1bd19f44ffa985` (`main` الذي تم التحقق منه عند بدء المهمة).
- **آخر commit معروف قبل تحديث هذه الوثيقة:** `481d9d03e42f40e0538d20c99fb1ad32031bcf97`.
- **آخر ملف عُدّل:** `supabase/tests/artist_linking.sql`؛ أضيف اختبار تكاملي rollback-safe. كما تم توسيع push trigger ليشمل `work/**` في `.github/workflows/quality.yml`.
- **آخر إنجاز:** جرد قاعدة الإنتاج بقراءة فقط، توثيق Supabase وmigrations، مراجعة محور الواجهة، إزالة fallback/demo order، وتفعيل quality workflow لفروع العمل.
- **الخطوة التالية المباشرة:** متابعة GitHub Actions على commit `97a681f...`، ثم إعادة تشغيله على آخر commit إن لزم. نحتاج موافقة صريحة على إنشاء Supabase test branch بتكلفة `$0.01344/hour` لاختبار migration الفنانين ورفع فيديو حقيقي وتشغيله؛ لن ننشئه قبل الموافقة.

## حالة المراحل
- المرحلة 1 — تأسيس الذاكرة: **مكتملة**.
- المرحلة 2 — المحور 1: الشيفرة والترحيل مكتوبان على الفرع؛ اختبار migration وCRUD ينتظر بيئة اختبار.
- المرحلة 2 — المحور 2: مراجعة الشيفرة والسياسات مكتملة؛ اختبار الفيديو الحقيقي ينتظر بيئة اختبار وواجهة متصفح.
- المرحلة 2 — المحور 3: جرد إنتاج قراءة فقط مكتمل؛ لا توجد مؤشرات نصية مباشرة على demo/test/sample، ولا حذف لأي بيانات.
- المرحلة 2 — المحور 4: مراجعة الشيفرة والملاحظات مكتملة؛ اختبارات إرسال الطلب وYouTube الفعلية متبقية.
- المرحلة 2 — المحور 5: توثيق قاعدة البيانات وStorage والمتغيرات مكتمل مبدئياً؛ مصالحة migration ledger لا تزال مفتوحة.
- المرحلة 3 — بناء Vercel Preview: **READY** على commit `f8536689dc8bee4ce9d6c19aaac8bd97df33de80`. نتيجة build أحدث بعد تغيير workflow لم تصل بعد.
- المرحلة 3 — typecheck/tests/lint/CI واختبارات responsive: لم تُثبت بعد.

## نتائج جرد الإنتاج (SELECT فقط)
- مشروع Supabase: `layal-studio`, ref `fjwhkxxvpqyospfjehik`, region `ap-northeast-2`, الحالة `ACTIVE_HEALTHY`.
- 19 عملاً، كلها منشورة وصوتية وقت الفحص؛ 7 لديها audio_path، و17 لديها YouTube URL، و8 لديها cover URL، ولا يوجد video_path.
- 8 فنانين و9 مناسبات، جميعها مفعلة؛ 5 بنرات لها image URLs.
- 6 أعمال فقط تطابق أسماء فنانين مسجلين بشكل فريد؛ 13 لا تطابق. لم يتم إنشاء فنانين أو تعديل أي سجل.
- لم تظهر كلمات demo/test/sample في العناوين أو الأوصاف.
- Buckets: `studio-images` public/WebP/10MiB، `track-audio` private/50MiB، `track-videos` private/200MiB مع WebM/MP4/QuickTime.

## اختلاف migrations — عائق قبل أي تطبيق قاعدة
- سجل Supabase الإنتاجي يحتوي 26 migration؛ مجلد `supabase/migrations` في main يحتوي 18 ملفاً.
- بعض الإصدارات المفقودة من مجلد Supabase لها ملفات مقابلة/قريبة في Drizzle، لكن أسماء/أرقام الإصدارات لا تتطابق، وبعضها لا يظهر له ملف مقابل واضح.
- يوجد اختلاف timestamp لترحيل `link_showcase_occasions_to_tracks`.
- وثّق ذلك في `docs/database.md`. لا تستخدم `supabase db push` ولا تطبق أي migration على الإنتاج قبل مصالحة كاملة.

## تغييرات الفرع
- migration `20261231000100_link_tracks_to_artists.sql` لإضافة artist_id مع backfill محافظ وtriggers.
- اختبار SQL rollback-safe في `supabase/tests/artist_linking.sql`، لم يُشغّل بعد لأنه يتطلب migration على قاعدة اختبار.
- تحديث Supabase types وPublicTrack وعمليات الإدارة واختيار الفنان بالـ ID؛ النص يبقى fallback.
- حماية حذف الفنان المرتبط من لوحة الإدارة.
- إزالة fallback بيانات DEMO للأعمال والتصنيفات والفنانين والمناسبات من واجهة الزوار.
- إزالة مسار `DEMO-PREVIEW` من الطلبات ومنع تمرير cart IDs غير المطابقة لكتالوج حقيقي.
- توحيد النصوص المرئية إلى «استوديو ليل».
- تأكيد وجود نموذج طلب صفحة واحدة وخيارات التسليم، SAR فقط، إرشادات الصور، وواجهة روابط YouTube المتعددة.
- إضافة `docs/database.md` مع جرد قاعدة الإنتاج وتحذير اختلاف migrations.
- تحديث `.github/workflows/quality.yml` ليعمل push على `work/**`.
- أحدث GitHub Actions Quality Checks على commit `97a681f...` بدأ (verify job in progress)؛ لا توجد نتيجة نهائية بعد.

## العوائق والقرارات المطلوبة
- **Supabase test branch:** السعر المقدر من Supabase هو `$0.01344/hour`. لا تُنشئ الفرع قبل موافقة المستخدم؛ احذفه بعد الاختبار لتجنب استمرار التكلفة.
- Vercel Preview التلقائي يعمل على متغيرات Preview الحالية؛ لا تستخدمه لإجراء عمليات إدارة/رفع حتى نتأكد أنه يشير إلى بيئة اختبار منفصلة.
- **رفع الفيديو من لوحة الإدارة:** يتطلب تسجيل دخول في preview وبيئة Supabase اختبار، بالإضافة إلى متصفح قادر على التفاعل. لا توجد حالياً أداة متصفح تفاعلية متاحة في وضع المحادثة؛ يمكن إكماله في Work أو بعد تمكين التحكم بالمتصفح.
- **migration ledger:** يلزم مصالحة Supabase/Drizzle قبل أي دفع/نشر قاعدة.
- لا توجد أي migration مطبقة على الإنتاج، ولا يوجد أي تعديل على بيانات الإنتاج.
- الاختبار SQL الذي أضيف لا ينفذ إلا على بيئة الاختبار ويحتوي rollback في النهاية.
- لم يتم الدمج إلى main. Vercel Preview يتولد تلقائياً من ربط GitHub؛ لا يوجد نشر Production مقصود.

## سجل الجلسة
- تأسيس الذاكرة الأربعة في `docs/`.
- تنفيذ أول دفعة علاقة الفنان/العمل وإزالة بيانات DEMO الثابتة.
- إصلاح تكرار state بعد أول فشل build؛ Vercel Preview أصبح READY.
- جرد Supabase production باستخدام SELECT فقط وإنشاء `docs/database.md`.
- تحديث مسار طلب العميل واسم العلامة، وتفعيل workflow لفروع `work/**`.
