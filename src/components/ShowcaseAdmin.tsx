import { useState } from "react";
import type { ComponentType } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAddShowcaseItem, adminDeleteShowcaseItem, adminListShowcaseItems, adminUpdateShowcaseItem } from "@/lib/admin.functions";
import type { PublicTrack } from "@/lib/studio.server";

type Kind = "artist" | "occasion";
type Item = {id:string;kind:Kind;name:string;slug:string;description:string;image_url:string;search_term:string;track_id:string|null;sort_order:number;is_active:boolean};
type ImageFieldProps = {label:string;value:string;onChange:(url:string)=>void;disabled?:boolean};
type PublishedTrack = Pick<PublicTrack,"id"|"title"|"category"|"description"|"artist"|"coverImageUrl"|"duration">;
function makeSlug(value:string){
 const map:Record<string,string>={ا:"a",أ:"a",إ:"i",آ:"a",ب:"b",ت:"t",ث:"th",ج:"j",ح:"h",خ:"kh",د:"d",ذ:"dh",ر:"r",ز:"z",س:"s",ش:"sh",ص:"s",ض:"d",ط:"t",ظ:"z",ع:"a",غ:"gh",ف:"f",ق:"q",ك:"k",ل:"l",م:"m",ن:"n",ه:"h",ة:"h",و:"w",ؤ:"w",ي:"y",ى:"a",ئ:"y"};
 return value.toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640]/g,"").split("").map(ch=>map[ch]??ch).join("").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}
export default function ShowcaseAdmin({kind,readOnly,canDelete,ImageField,tracks=[]}:{kind:Kind;readOnly:boolean;canDelete:boolean;ImageField:ComponentType<ImageFieldProps>;tracks?:PublishedTrack[]}){
 const qc=useQueryClient(); const key=["showcase-admin",kind];
 const {data:items=[],isLoading}=useQuery({queryKey:key,queryFn:()=>adminListShowcaseItems({data:{kind}})});
 const [editing,setEditing]=useState<Item|null>(null); const [name,setName]=useState(""); const [slug,setSlug]=useState(""); const [slugTouched,setSlugTouched]=useState(false); const [description,setDescription]=useState(""); const [imageUrl,setImageUrl]=useState(""); const [searchTerm,setSearchTerm]=useState(""); const [trackId,setTrackId]=useState(""); const [sortOrder,setSortOrder]=useState("0"); const [isActive,setIsActive]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
 const title=kind==="artist"?"كبار الفنانين":"الزفات والمناسبات المتخصصة";
 const reset=()=>{setEditing(null);setName("");setSlug("");setSlugTouched(false);setDescription("");setImageUrl("");setSearchTerm("");setTrackId("");setSortOrder("0");setIsActive(true);setError("");};
 const edit=(item:Item)=>{setEditing(item);setName(item.name);setSlug(item.slug);setSlugTouched(true);setDescription(item.description);setImageUrl(item.image_url);setSearchTerm(item.search_term);setTrackId(item.track_id??"");setSortOrder(String(item.sort_order));setIsActive(item.is_active);setError("");};
 const chooseTrack=(id:string)=>{setTrackId(id);const work=tracks.find(item=>item.id===id);if(!work)return;setName(work.title);if(!slugTouched)setSlug(makeSlug(work.title));setDescription(work.description||"");setImageUrl(work.coverImageUrl||"");setSearchTerm([work.title,work.artist,work.category].filter(Boolean).join(" "));};
 const save=async()=>{const finalSlug=(slug||makeSlug(name)).trim();if(!finalSlug){setError("تعذر إنشاء الرابط المختصر تلقائيًا. أدخل رابطًا بالإنجليزية.");return;}setBusy(true);setError("");try{const payload={kind,name,slug:finalSlug,description,imageUrl,searchTerm,trackId:kind==="occasion"?(trackId||null):null,sortOrder:Number(sortOrder)||0,isActive};if(editing)await adminUpdateShowcaseItem({data:{...payload,id:editing.id}});else await adminAddShowcaseItem({data:payload});await qc.invalidateQueries({queryKey:key});reset();}catch(e){setError(e instanceof Error?e.message:"تعذر الحفظ");}finally{setBusy(false);}};
 const remove=async(item:Item)=>{if(!window.confirm("حذف هذا العنصر نهائيًا؟"))return;try{await adminDeleteShowcaseItem({data:{id:item.id}});await qc.invalidateQueries({queryKey:key});}catch(e){setError(e instanceof Error?e.message:"تعذر الحذف");}};
 return <div className="admin-section">
  <div className="admin-card-heading"><div><span className="admin-kicker">إدارة محتوى الموقع</span><h2>{title}</h2><p>إضافة وتعديل الصور والوصف وترتيب العرض والتحكم في النشر.</p></div></div>
  {!readOnly&&<section className="admin-panel-card" style={{marginBottom:20}}><h3>{editing?"تعديل العنصر":"إضافة عنصر جديد"}</h3>
   <div className="admin-form-grid">
    {kind==="occasion"&&<label className="admin-form-wide">اختيار عمل منشور (اختياري)<select value={trackId} onChange={e=>chooseTrack(e.target.value)}><option value="">إنشاء مناسبة بدون ربط بعمل</option>{tracks.map(work=><option key={work.id} value={work.id}>{work.title} · {work.artist} · {work.category}</option>)}</select><small>عند اختيار العمل تُسحب بياناته تلقائيًا لتجنب إعادة كتابة العنوان والصورة وكلمات البحث.</small></label>}
    <label>الاسم<input value={name} onChange={e=>{setName(e.target.value);if(!slugTouched)setSlug(makeSlug(e.target.value));}} placeholder={kind==="artist"?"اسم الفنان":"مثال: زفات طلة"}/></label>
    <label>الرابط المختصر (تلقائي)<input dir="ltr" value={slug} onChange={e=>{setSlug(makeSlug(e.target.value));setSlugTouched(true);}} placeholder="artist-name"/><small>يُنشأ من الاسم ويمكنك تعديله عند الحاجة.</small></label>
    <ImageField label={kind === "artist" ? "صورة الفنان (800×800)" : "صورة المناسبة (1200×750)"} value={imageUrl} onChange={setImageUrl}/>
    <label>كلمة البحث المرتبطة<input value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} placeholder="تُستخدم لتصفية الأعمال"/></label>
    <label>ترتيب العرض<input type="number" min="0" max="9999" value={sortOrder} onChange={e=>setSortOrder(e.target.value)}/></label>
    <label className="admin-checkbox"><input type="checkbox" checked={isActive} onChange={e=>setIsActive(e.target.checked)}/> ظاهر في الموقع</label>
    <label className="admin-form-wide">الوصف<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3}/></label>
   </div>
   {error&&<p role="alert" className="admin-inline-error">{error}</p>}
   <div className="admin-form-actions"><button className="admin-primary" disabled={busy||name.trim().length===0} onClick={()=>void save()}>{busy?"جارٍ الحفظ...":editing?"حفظ التعديلات":"إضافة للقسم"}</button>{editing&&<button className="admin-secondary" onClick={reset}>إلغاء</button>}</div>
  </section>}
  {isLoading?<div className="admin-empty">جارٍ تحميل العناصر...</div>:items.length===0?<div className="admin-empty">لا توجد عناصر محفوظة في هذا القسم بعد.</div>:<div className="admin-table-wrap admin-showcase-table-wrap"><table className="admin-table"><thead><tr><th>العنصر</th><th>الترتيب</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{items.map(item=><tr key={item.id}><td data-label="العنصر"><div className="admin-item-title">{item.image_url&&<img src={item.image_url} alt="" width="52" height="52"/>}<div><strong>{item.name}</strong><small>{item.slug}{item.track_id?" · مرتبط بعمل منشور":""}</small></div></div></td><td data-label="الترتيب">{item.sort_order}</td><td data-label="الحالة">{item.is_active?"ظاهر":"مخفي"}</td><td data-label="الإجراءات" className="admin-showcase-actions">{!readOnly&&<><button className="admin-secondary" onClick={()=>edit(item)}>تعديل</button>{canDelete&&<button className="admin-danger" onClick={()=>void remove(item)}>حذف</button>}</>}</td></tr>)}</tbody></table></div>}
 </div>;
}
