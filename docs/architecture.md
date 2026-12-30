# معمارية مشروع استوديو ليل

## 1. الحالة المرجعية
- المستودع: `7thramzy/studio-layl`.
- الفرع المرجعي عند إنشاء هذه الوثيقة: `main`.
- commit الأساس: `606cdf1cb2a8dd1ac91d1038df1bd19f44ffa985`.
- التقنية: React 19 + TypeScript + TanStack Start/Router + Vite، Supabase PostgreSQL/Storage، والنشر عبر Vercel/Nitro.
- الوثيقة تفرق بين ما تم التحقق منه في الشيفرة وما هو تصميم مستهدف لم ينفذ بعد. جرد قاعدة الإنتاج وتفاصيل اختلاف سجل migrations في `docs/database.md`.

## 2. بنية المجلدات الحالية
- `src/components/`: الواجهات الأساسية؛ `StudioLayl.tsx` واجهة المتجر، `AdminDashboard.tsx` لوحة الإدارة، `ShowcaseAdmin.tsx` إدارة أقسام العرض، ومكونات مساعدة.
- `src/components/admin/`: مكونات الجداول وعناصر لوحة الإدارة.
- `src/components/ui/`: مكونات واجهة Radix/shadcn.
- `src/routes/`: المسارات، ومنها الصفحة الرئيسية، صفحة التصنيف، ولوحة الإدارة.
- `src/lib/`: وظائف الخادم والتحقق والمنطق؛ أهمها `admin.functions.ts` و`studio.functions.ts` و`studio.server.ts` وملفات المصادقة المخصصة وضغط الفيديو.
- `src/integrations/supabase/`: عميل Supabase وأنواع قاعدة البيانات.
- `src/hooks/`: hooks واجهة المستخدم.
- `public/`: الشعارات والصور والبنرات وأصول الموقع.
- `supabase/migrations/`: سجل migrations الخاص بقاعدة Supabase الإنتاجية.
- `drizzle/schema.ts` و`drizzle/migrations/`: مسار Drizzle موجود في المستودع؛ يلزم تحديد استخدامه الفعلي قبل توسيعه أو اعتباره مرجع الإنتاج.
- `docs/`: الذاكرة الدائمة للمشروع، ويشرح `docs/database.md` إعداد Supabase وجرد الإنتاج واختلاف سجل migrations.

## 3. الواجهات ومسارات البيانات
- واجهة الزوار: `src/components/StudioLayl.tsx` و`src/studio-layl.css`، مع routes في `src/routes/`.
- لوحة الإدارة: `src/components/AdminDashboard.tsx`، `ShowcaseAdmin.tsx`، `AdminUsersPanel.tsx` ومكونات `src/components/admin/`.
- عمليات الإدارة تتم عبر TanStack Server Functions في `src/lib/admin*.ts` وتتحقق من جلسة الإدارة والأدوار على الخادم.
- إعداد عميل Supabase الخادمي في `src/integrations/supabase/client.server.ts`، وعميل المتصفح في `client.ts`.
- الطلبات تُحفظ عبر مسار خادمي محمي ثم يتم تجهيز رسالة WhatsApp. لا تستخدم Supabase Auth؛ المصادقة الإدارية مخصصة.

## 4. جداول قاعدة البيانات والعلاقات المعروفة
الجداول التي ظهرت في migrations/الأنواع الحالية تشمل:
- `tracks`: الأعمال الصوتية والمرئية، بيانات النشر والتصنيف والأسعار والوسائط واسم الفنان النصي.
- `categories`: تصنيفات الأعمال؛ `tracks.category_id` مرتبط بالتصنيف.
- `showcase_items`: سجلات العرض من نوع `artist` أو `occasion`، تشمل الاسم والـ slug والصورة والترتيب والتفعيل، ولديها `track_id` اختياري لربط المناسبة بعمل.
- `orders`: طلبات العملاء وحالتها وتفاصيلها.
- `hero_slides`: شرائح البنرات، مع صورة سطح المكتب والجوال وبيانات CTA وعلاقات اختيارية.
- `testimonials`: آراء العملاء.
- `admin_users`, `admin_sessions`: إدارة الحسابات والجلسات المخصصة.
- توجد جداول مساندة مثل `mood_requests` وسجلات/محاولات إدارية حسب migrations.
- الأنواع الحالية تثبت وجود FK من `showcase_items.track_id` إلى `tracks.id`. هذا لا يمثل علاقة الفنان بالعمل.

### العلاقة المستهدفة بين الفنان والعمل
- إضافة `tracks.artist_id` nullable FK إلى `showcase_items.id`.
- يجب فرض أن السجل المشار إليه `kind = 'artist'`، عبر تحقق خادمي و/أو trigger/آلية قاعدة بيانات آمنة؛ FK وحده لا يكفي لأن `showcase_items` يحتوي فنانين ومناسبات.
- الإبقاء على `tracks.artist` كنص fallback وتوافق مع السجلات القديمة أو الفنانين الاستثنائيين.
- الترحيل المنشأ على فرع العمل يعبئ `artist_id` فقط عند تطابق فريد بعد `lower(trim(name))` مع `kind='artist'`؛ لا يستخدم fuzzy matching، وتبقى المطابقات الملتبسة/غير المطابقة NULL مع النص الأصلي.
- trigger قاعدة البيانات يتحقق أن المرجع فنان، ويزامن `tracks.artist` النصي عند ربط الفنان أو إعادة تسميته. يمنع تحويل فنان مرتبط إلى مناسبة. حذف فنان مرتبط محظور من لوحة الإدارة؛ التعطيل هو البديل الآمن.
- لا تحذف سجلات الفنانين المرتبطين من لوحة الإدارة؛ عطّل السجل مع الحفاظ على العلاقة. إذا حُذف عبر قاعدة البيانات/مسار آخر، FK يضع `artist_id` إلى NULL ويبقى النص الاحتياطي.

## 5. Supabase Storage والوسائط
Buckets المعروفة من migrations ووظائف الخادم:
- `track-audio`: خاص، لملفات الصوت.
- `track-videos`: خاص، حد الحجم المعلن في migration الحالية 200 MiB، أنواع WebM/MP4/QuickTime، وسياسة قراءة مقيدة بالأعمال المنشورة.
- `studio-images`: صور الإدارة/الموقع؛ رفع الصور يمر عبر تحقق WebP في الخادم.
- لا تعتبر روابط الملفات الخاصة عامة. إصدار signed URLs يتم من الخادم بحسب صلاحية الجلسة/النشر.

### مسار الفيديو الحالي المرصود
1. يختار المدير ملف فيديو في لوحة الإدارة.
2. `src/lib/video-compression.ts` يضغطه في المتصفح باستخدام MediaRecorder وCanvas، حتى 1280×720 و24fps، ويحدد سقفاً للمدة 15 دقيقة وحجم الملف المضغوط 200MB.
3. يتم توليد thumbnail WebP تلقائياً من إطار الفيديو؛ لا يلزم غلاف يدوي.
4. يرفع الفيديو المضغوط إلى `track-videos` الخاص، وتخزن بيانات `media_type`, `video_path`, `video_provider`, `video_uid`, `video_thumbnail_url`.
5. وظائف الخادم تصدر رابط تشغيل موقعاً للأعمال المسموح بعرضها.
6. الفيديو لا يحتاج ملف صوت مستخرج منفصل؛ مسار الضغط الحالي قد يحتفظ بمسار الصوت داخل ملف الفيديو النهائي.

### قابلية Cloudflare Stream المستقبلية
- حقلا `video_provider` و`video_uid` موجودان لتسهيل دعم مزود مختلف.
- لا يوجد افتراض أن Cloudflare مهيأ أو أن تكامله مفعل.
- عند اعتماده لاحقاً، يُضاف adapter لمزود الفيديو مع metadata وعمليات upload/playback/webhook دون تغيير نموذج العمل العام.

## 6. migrations وإعداد المشروع
- أُنشئ على فرع العمل migration باسم `20261231000100_link_tracks_to_artists.sql` لإضافة FK والفهارس وbackfill المحافظ والـ triggers. لم تُطبّق على أي قاعدة بيانات حتى الآن.
- سجل Supabase الحالي: `supabase/migrations/`، وترتيب الملفات بحسب timestamp هو المرجع.
- توجد ملفات Drizzle منفصلة/أقدم في `drizzle/migrations/`; يجب عدم خلطها مع سجل Supabase أو تكرار التغييرات بينها.
- لا تطبق migrations من هذا الفرع على الإنتاج؛ يراجعها مالك المشروع ويطبقها يدوياً بعد نسخة احتياطية واختبار بيئة منفصلة.
- متغيرات البيئة موثقة بأسماء فقط في `.env.example`: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL` الاختياري، و`NITRO_PRESET`.
- لا تضع قيم المفاتيح أو كلمات المرور في الوثائق. مفتاح الخدمة server-only.

## 7. أوامر التطوير والفحص
```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run lint
NITRO_PRESET=vercel npm run build
```

## 8. أهداف التحقق
- artist_id FK يطابق فقط سجلات artist ويحافظ على النص الاحتياطي.
- CRUD الإدارة لا يخلط المناسبات والفنانين ولا يفقد الأعمال.
- رفع الفيديو وتشغيله يختبران بملف اختبار في بيئة غير إنتاجية.
- كتالوج الزوار يعرض المنشور فقط، ولا تُحذف بيانات إنتاج أثناء التدقيق.
- الطلبات والأسعار والعملة وYouTube تبقى متوافقة مع متطلبات المنتج.
