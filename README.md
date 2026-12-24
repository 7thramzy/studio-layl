# Studio Layl

منصة عربية لإنتاج وإدارة الأعمال الصوتية والزفات والشيلات، مبنية على React وTanStack Start وSupabase، ومهيأة للنشر على Vercel عبر Nitro.

## التشغيل المحلي

```bash
npm ci
npm run dev
```

## البناء والنشر

```bash
NITRO_PRESET=vercel npm run build
```

يُحفظ مفتاح Supabase للخدمة على الخادم فقط. يحتاج التطبيق إلى `SUPABASE_URL` و`SUPABASE_PUBLISHABLE_KEY` و`SUPABASE_SERVICE_ROLE_KEY`، إضافة إلى نسختي المتصفح `VITE_SUPABASE_URL` و`VITE_SUPABASE_PUBLISHABLE_KEY`.

## قاعدة البيانات

مخطط الإنتاج وتغييرات قاعدة البيانات موجودة في `supabase/migrations/` وتُطبّق بالترتيب حسب أرقامها. الملفات الصوتية في Bucket خاص باسم `track-audio`. الفيديوهات المضغوطة تُرفع إلى Bucket خاص باسم `track-videos`، ويُنشأ لها غلاف WebP تلقائيًا. لا تُعرض روابط الفيديو إلا للأعمال المنشورة عبر روابط تشغيل موقعة. نظام دخول الإدارة مخصص ولا يستخدم Supabase Auth.

## تجربة المستخدم

تُحفظ الطلبات أولًا في قاعدة البيانات ثم يُفتح WhatsApp برسالة جاهزة تتضمن رقم الطلب. لا تحتوي المنصة على أسعار أو سلة أو دفع إلكتروني؛ استكمال التفاصيل يتم عبر WhatsApp.

## الاختبارات

```bash
npm run lint
npm test -- --run
npm run build
```
