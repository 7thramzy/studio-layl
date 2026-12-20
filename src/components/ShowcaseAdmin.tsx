import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAddShowcaseItem, adminDeleteShowcaseItem, adminListShowcaseItems, adminUpdateShowcaseItem } from "@/lib/admin.functions";

type Kind = "artist" | "occasion";
type Item = {id:string;kind:Kind;name:string;slug:string;description:string;image_url:string;search_term:string;sort_order:number;is_active:boolean};
export default function ShowcaseAdmin({kind,readOnly,canDelete}:{kind:Kind;readOnly:boolean;canDelete:boolean}){
 const qc=useQueryClient(); const key=["showcase-admin",kind];
 const {data:items=[],isLoading}=useQuery({queryKey:key,queryFn:()=>adminListShowcaseItems({data:{kind}})});
 const [editing,setEditing]=useState<Item|null>(null); const [name,setName]=useState(""); const [slug,setSlug]=useState(""); const [description,setDescription]=useState(""); const [imageUrl,setImageUrl]=useState(""); const [searchTerm,setSearchTerm]=useState(""); const [sortOrder,setSortOrder]=useState("0"); const [isActive,setIsActive]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
 const title=kind==="artist"?"كبار الفنانين":"الزفات والمناسبات المتخصصة";
 const reset=()=>{setEditing(null);setName("");setSlug("");setDescription("");setImageUrl("");setSearchTerm("");setSortOrder("0");setIsActive(true);setError("");};
 const edit=(item:Item)=>{setEditing(item);setName(item.name);setSlug(item.slug);setDescription(item.description);setImageUrl(item.image_url);setSearchTerm(item.search_term);setSortOrder(String(item.sort_order));setIsActive(item.is_active);setError("");};
 const save=async()=>{setBusy(true);setError("");try{const payload={kind,name,slug,description,imageUrl,searchTerm,sortOrder:Number(sortOrder)||0,isActive};if(editing)await adminUpdateShowcaseItem({data:{...payload,id:editing.id}});else await adminAddShowcaseItem({data:payload});await qc.invalidateQueries({queryKey:key});reset();}catch(e){setError(e instanceof Error?e.message:"تعذر الحفظ");}finally{setBusy(false);}};
 const remove=async(item:Item)=>{if(!window.confirm("حذف هذا العنصر نهائيًا؟"))return;try{await adminDeleteShowcaseItem({data:{id:item.id}});await qc.invalidateQueries({queryKey:key});}catch(e){setError(e instanceof Error?e.message:"تعذر الحذف");}};
 return <div className="admin-section">
  <div className="admin-card-heading"><div><span className="admin-kicker">إدارة محتوى الموقع</span><h2>{title}</h2><p>إضافة وتعديل الصور والوصف وترتيب العرض والتحكم في النشر.</p></div></div>
  {!readOnly&&<section className="admin-panel-card" style={{marginBottom:20}}><h3>{editing?"تعديل العنصر":"إضافة عنصر جديد"}</h3>
   <div className="admin-form-grid">
    <label>الاسم<input value={name} onChange={e=>setName(e.target.value)} placeholder={kind==="artist"?"اسم الفنان":"مثال: زفات طلة"}/></label>
    <label>الرابط المختصر (slug)<input dir="ltr" value={slug} onChange={e=>setSlug(e.target.value)} placeholder="artist-name"/></label>
    <label>رابط الصورة<input dir="ltr" value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://... أو مسار صورة"/></label>
    <label>كلمة البحث المرتبطة<input value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} placeholder="تستخدم لتصفية الأعمال"/></label>
    <label>ترتيب العرض<input type="number" min="0" max="9999" value={sortOrder} onChange={e=>setSortOrder(e.target.value)}/></label>
    <label className="admin-checkbox"><input type="checkbox" checked={isActive} onChange={e=>setIsActive(e.target.checked)}/> ظاهر في الموقع</label>
    <label className="admin-form-wide">الوصف<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3}/></label>
   </div>
   {error&&<p role="alert" className="admin-inline-error">{error}</p>}
   <div className="admin-form-actions"><button className="admin-primary" disabled={busy||name.trim().length===0||slug.trim().length===0} onClick={()=>void save()}>{busy?"جارٍ الحفظ...":editing?"حفظ التعديلات":"إضافة للقسم"}</button>{editing&&<button className="admin-secondary" onClick={reset}>إلغاء</button>}</div>
  </section>}
  {isLoading?<div className="admin-empty">جارٍ تحميل العناصر...</div>:items.length===0?<div className="admin-empty">لا توجد عناصر محفوظة في هذا القسم بعد.</div>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>العنصر</th><th>الترتيب</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{items.map(item=><tr key={item.id}><td><div className="admin-item-title">{item.image_url&&<img src={item.image_url} alt="" width="52" height="52"/>}<div><strong>{item.name}</strong><small>{item.slug}</small></div></div></td><td>{item.sort_order}</td><td>{item.is_active?"ظاهر":"مخفي"}</td><td>{!readOnly&&<><button className="admin-secondary" onClick={()=>edit(item)}>تعديل</button>{canDelete&&<button className="admin-danger" onClick={()=>void remove(item)}>حذف</button>}</>}</td></tr>)}</tbody></table></div>}
 </div>;
}
