import { useMemo, useState } from "react";
import { Bot, ChevronDown, HelpCircle, MessageCircle, Send, X } from "lucide-react";

type AdminHelpAssistantProps = { activeTab: string };

type HelpItem = { tab: string; question: string; answer: string; steps: string[]; keywords: string[] };

const GUIDE: HelpItem[] = [
  { tab:"overview", question:"كيف أتنقل بين أقسام لوحة الإدارة؟", answer:"استخدم القائمة الجانبية للانتقال إلى القسم المطلوب. ستظهر أدوات كل قسم في مساحة العمل الرئيسية.", steps:["اختر اسم القسم من القائمة الجانبية.","راجع عنوان الصفحة للتأكد من القسم الحالي.","استخدم أزرار الإضافة أو التعديل داخل القسم."], keywords:["تنقل","الأقسام","القائمة"] },
  { tab:"tracks", question:"كيف أضيف عملاً صوتياً جديداً؟", answer:"اختر الفنان من قائمة الفنانين المسجلين، وارفع الملف ليتم استخراج مدته تلقائيًا. يمكنك إدخال اسم استثنائي عند الحاجة فقط.", steps:["افتح تبويب الأعمال الصوتية واختر إضافة عمل جديد.","حدد الفنان من القائمة والتصنيف المناسب.","ارفع الملف الصوتي؛ ستُقرأ المدة تلقائيًا والحد الأقصى 15 دقيقة.","ارفع صورة الغلاف أو أدخل رابطًا خارجيًا، ويمكن استيراد الرابط وتحويله إلى WebP إذا سمح مصدر الصورة.","أدخل السعر والخصم ثم احفظ العمل."], keywords:["اضافة","عمل","صوت","ملف","سعر","خصم","صورة","مدة","فنان","يوتيوب","تعديل","حذف"] },
  { tab:"tracks", question:"كيف أعدّل السعر أو الخصم أو بيانات عمل؟", answer:"افتح نموذج التعديل الخاص بالعمل، ثم غيّر الحقول المطلوبة واحفظ التغييرات.", steps:["ابحث عن العمل في القائمة.","اضغط أيقونة القلم بجانبه.","عدّل السعر أو الخصم أو العنوان أو الصورة.","اضغط حفظ التعديلات."], keywords:["سعر","خصم","تعديل","قلم"] },
  { tab:"categories", question:"كيف أضيف أو أعدّل تصنيفاً؟", answer:"إدارة التصنيفات تتيح إضافة اسم ورابط ووصف وصورة غلاف وترتيب الظهور.", steps:["افتح تبويب التصنيفات.","أدخل اسم التصنيف والرابط والوصف.","اختر صورة الغلاف وحدد ترتيب الظهور.","حدد إن كان التصنيف ظاهراً للزوار.","اضغط إضافة التصنيف. وللتعديل استخدم أيقونة القلم."], keywords:["اضافة","تصنيف","قسم","ترتيب","حذف"] },
  { tab:"artists", question:"كيف أضيف فناناً أو أعدّل بياناته؟", answer:"هذا القسم مخصص لعناصر كبار الفنانين التي تظهر في واجهة الموقع.", steps:["افتح تبويب كبار الفنانين.","استخدم نموذج إضافة عنصر جديد.","أدخل الاسم والوصف والصورة والترتيب حسب الحقول الظاهرة.","احفظ، أو استخدم زر التعديل لتحديث عنصر موجود."], keywords:["فنان","صورة","اضافة","تعديل","اخفاء"] },
  { tab:"occasions", question:"كيف أضيف مناسبة أو زفة متخصصة؟", answer:"يمكنك ربط بطاقة المناسبة بعمل منشور من مكتبة الأعمال، وستُعبأ بياناته تلقائيًا.", steps:["افتح تبويب الزفات والمناسبات المتخصصة.","اختر عملًا منشورًا من القائمة الاختيارية لتعبئة الاسم والصورة وكلمات البحث تلقائيًا، أو أنشئ بطاقة مستقلة.","راجع الاسم والرابط المختصر والوصف والصورة.","احفظ البطاقة ثم تحقق من ظهورها في الموقع."], keywords:["مناسبة","زفة","اضافة","تعديل","صورة","عمل منشور","ربط"] },
  { tab:"hero", question:"كيف أغيّر بنرات واجهة الموقع؟", answer:"يمكنك إدارة شرائح الواجهة من هذا القسم وإضافة شرائح أو تعديلها وترتيبها.", steps:["افتح تبويب واجهة الموقع.","لإضافة بنر استخدم نموذج إضافة شريحة.","ارفع الصورة واكتب العنوان والنص وحدد الإجراء أو الوجهة.","احفظ الشريحة.","استخدم أسهم الأعلى والأسفل لتغيير الترتيب، والقلم للتعديل."], keywords:["بنر","بانر","واجهة","صورة","ترتيب","شريحة"] },
  { tab:"tracks", question:"كيف أضيف فيديو من Instagram أو TikTok؟", answer:"أضف رابط منشور عام أو Reel أو رابط فيديو TikTok كامل داخل حقل روابط فيديو العمل. يجب أن يسمح المصدر بالتضمين.", steps:["افتح تبويب الأعمال الصوتية وأضف عملاً أو عدّل عملاً موجوداً.","في حقل روابط فيديو العمل اختر رابطاً عاماً من Instagram أو TikTok أو YouTube.","يمكن كتابة اسم وصفي ثم | ثم الرابط، ورابط واحد في كل سطر.","احفظ العمل ثم افتح تفاصيله لمعاينة الفيديو داخل الموقع.","روابط الحسابات والروابط المختصرة غير مدعومة؛ وقد تمنع المنشورات الخاصة أو قيود المنصة التضمين."], keywords:["انستجرام","انستغرام","instagram","تيك توك","tiktok","reel","فيديو","رابط"] },
  { tab:"media", question:"ماذا تعرض مكتبة الوسائط؟", answer:"تعرض فيديوهات الأعمال وصور المحتوى المرتبطة ومكتبة صور WebP التي رفعها المدير.", steps:["افتح تبويب مكتبة الوسائط.","راجع معاينات الفيديوهات وروابط الشبكات الاجتماعية والصور المستخدمة.","يمكن حذف صورة من ملفات التخزين فقط إذا لم تكن مرتبطة بأي محتوى.","لتعديل فيديو أو حذفه، ارجع إلى تبويب الأعمال حتى لا ينفصل الملف عن سجله."], keywords:["وسائط","صور","فيديو","مكتبة","حذف","تخزين"] },
  { tab:"content", question:"كيف أعدّل نصوص الموقع؟", answer:"يتيح محرر نصوص الموقع تعديل النصوص الرئيسية وإضافة كتل نصية مخصصة للصفحة الرئيسية أو إخفاءها أو حذفها.", steps:["افتح تبويب نصوص الموقع.","عدّل النص في الحقل المطلوب ثم اضغط حفظ النص.","لإضافة محتوى جديد، اكتب عنوان النص ومحتواه في نموذج الإضافة ثم احفظ.","حدد إن كان النص ظاهراً للزوار، ويمكن حذف النص عند الحاجة.","الكتل المخصصة تظهر في الصفحة الرئيسية بعد قسم التعريف.","إذا لم تظهر الحقول، فتأكد أن ترحيل site_content طُبق بعد مراجعة سجل الترحيلات."], keywords:["نص","محتوى","عنوان","وصف","تحرير","الصفحة الرئيسية"] },
  { tab:"orders", question:"كيف أتابع طلباً وأغيّر حالته؟", answer:"يعرض قسم الطلبات تفاصيل العميل ومحتويات السلة وسجل تغيّر الحالة.", steps:["افتح تبويب الطلبات وابحث بالاسم أو رقم الطلب أو الجوال.","راجع تفاصيل الطلب ومحتويات السلة.","غيّر الحالة من القائمة بجانب الطلب.","يمكنك إضافة ملاحظة داخلية ثم حفظها.","استخدم سجل الحالة لمراجعة التغييرات أو الأرشفة عند الانتهاء."], keywords:["طلب","حالة","عميل","واتساب","ملاحظة","ارشفة","تصدير"] },
  { tab:"reviews", question:"كيف أراجع آراء العملاء وأنشرها؟", answer:"لا يظهر رأي العميل للزوار إلا بعد الموافقة عليه.", steps:["افتح تبويب آراء العملاء.","راجع نص الرأي واسم صاحبه.","اضغط موافقة لنشره أو رفض النشر لإخفائه.","يمكنك حذف الرأي عند الحاجة."], keywords:["رأي","عميل","موافقة","نشر","رفض","حذف"] },
  { tab:"users", question:"كيف أضيف حساباً إدارياً أو أغيّر صلاحياته؟", answer:"إدارة المستخدمين متاحة لمدير النظام فقط. اختر صلاحية الحساب وفق مهامه.", steps:["افتح تبويب حسابات الإدارة.","استخدم نموذج إضافة مستخدم.","حدد اسم المستخدم وكلمة المرور والدور المناسب.","احفظ الحساب، وراجع الصلاحيات قبل مشاركة بيانات الدخول."], keywords:["مستخدم","حساب","كلمة مرور","صلاحية","ادمن"] },
];

const TAB_NAMES: Record<string,string> = { overview:"نظرة عامة", tracks:"الأعمال الصوتية", categories:"التصنيفات", artists:"كبار الفنانين", occasions:"الزفات والمناسبات المتخصصة", hero:"واجهة الموقع", orders:"الطلبات", reviews:"آراء العملاء", users:"حسابات الإدارة" };

export default function AdminHelpAssistant({ activeTab }: AdminHelpAssistantProps) {
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState<HelpItem | null>(null);
  const current = GUIDE.filter(item => item.tab === activeTab);
  const suggestions = current.length ? current : GUIDE.filter(item => item.tab === "overview");
  const results = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("ar");
    if (!q) return suggestions;
    return GUIDE.filter(item => [item.question,item.answer,...item.keywords].join(" ").toLocaleLowerCase("ar").includes(q));
  },[query,activeTab]);
  const choose = (item:HelpItem) => { setSelected(item); setQuery(""); };
  return <div className="admin-help-root" dir="rtl">
    {open && <section className="admin-help-panel" aria-label="مساعد استوديو ليل">
      <header className="admin-help-head"><div className="admin-help-avatar"><Bot size={19}/></div><div><strong>مساعد استوديو ليل</strong><small>دليل استخدام لوحة الإدارة · {TAB_NAMES[activeTab] ?? "الإدارة"}</small></div><button type="button" onClick={()=>{setOpen(false);setSelected(null);setQuery("");}} aria-label="إغلاق المساعد"><X size={18}/></button></header>
      <div className="admin-help-body">
        {selected ? <div className="admin-help-answer"><button className="admin-help-back" type="button" onClick={()=>setSelected(null)}>← العودة للأسئلة</button><h3>{selected.question}</h3><p>{selected.answer}</p><ol>{selected.steps.map((step,index)=><li key={index}>{step}</li>)}</ol><small>قد تختلف أسماء الأزرار بحسب صلاحية حسابك.</small></div> : <>
          <div className="admin-help-welcome"><span><HelpCircle size={17}/> أهلاً بك!</span><p>اسألني كيف تضيف أو تعدّل أو تدير أي شيء في لوحة الإدارة، وسأرشدك خطوة بخطوة.</p></div>
          <strong className="admin-help-label">{query ? "نتائج البحث" : "أسئلة مقترحة لهذا القسم"}</strong>
          <div className="admin-help-questions">{results.slice(0,7).map((item,index)=><button type="button" key={item.tab+item.question} onClick={()=>choose(item)}><MessageCircle size={15}/>{item.question}</button>)}</div>
          {!results.length && <p className="admin-help-empty">لم أجد إجابة مطابقة. جرّب كلمات مثل: إضافة، تعديل، صورة، سعر أو ترتيب.</p>}
        </>}
      </div>
      <form className="admin-help-compose" onSubmit={event=>{event.preventDefault();if(results[0])choose(results[0]);}}>
        <input value={query} onChange={event=>{setQuery(event.target.value);setSelected(null);}} placeholder="اكتب سؤالك هنا..." aria-label="اكتب سؤالك"/>
        <button type="submit" disabled={!query.trim()||!results.length} aria-label="بحث"><Send size={16}/></button>
      </form>
      <footer className="admin-help-foot">مساعد إرشادي محلي — لا يغيّر بيانات الموقع</footer>
    </section>}
    <button type="button" className={open?"admin-help-launcher is-open":"admin-help-launcher"} onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-label={open?"إغلاق مساعد الإدارة":"فتح مساعد الإدارة"}><span>{open?<ChevronDown size={20}/>:<MessageCircle size={21}/>}</span>{!open&&<b>تحتاج مساعدة؟</b>}</button>
  </div>;
}
