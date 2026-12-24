import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import type { AdminSession } from "@/lib/admin-auth.server";
import { adminListUsers, adminCreateUser, adminUpdateUser, adminDeleteUser, adminResetUserPassword, adminChangeOwnPassword } from "@/lib/admin-users.functions";
type AdminRole = "admin" | "editor" | "viewer";
type AdminUserRow = { id:string; username:string; display_name:string; role:AdminRole; is_active:boolean; created_at:string; last_login_at:string|null };
export default function AdminUsersPanel({session,onLogout}:{session:AdminSession;onLogout:(confirm?:boolean)=>void}) {
 const qc=useQueryClient(); const {data:users=[],isLoading}=useQuery({queryKey:["admin-users"],queryFn:()=>adminListUsers()});
 const [username,setUsername]=useState(""); const [displayName,setDisplayName]=useState(""); const [role,setRole]=useState<AdminRole>("editor"); const [password,setPassword]=useState("");
 const [editing,setEditing]=useState<AdminUserRow|null>(null); const [resetTarget,setResetTarget]=useState<AdminUserRow|null>(null); const [resetPassword,setResetPassword]=useState(""); const [resetConfirm,setResetConfirm]=useState(""); const [currentPassword,setCurrentPassword]=useState(""); const [newPassword,setNewPassword]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
 const refresh=()=>qc.invalidateQueries({queryKey:["admin-users"]}); const roleLabel=(v:string)=>v==="admin"?"مدير النظام":v==="editor"?"محرر المحتوى":"مشاهدة فقط";
 const create=async()=>{setBusy(true);setMessage("");try{await adminCreateUser({data:{username,displayName,role,password}});setUsername("");setDisplayName("");setPassword("");setRole("editor");await refresh();setMessage("تم إنشاء الحساب بنجاح.");}catch(e){setMessage(e instanceof Error?e.message:"تعذر إنشاء الحساب.");}finally{setBusy(false);}};
 return <div className="admin-section-stack">
  <div className="admin-panel-card admin-form-card"><div className="admin-card-heading"><div><span className="admin-kicker">صلاحيات الوصول</span><h3>إضافة حساب إداري</h3></div><ShieldCheck size={20}/></div>
   <div className="admin-form-grid"><label>اسم المستخدم<input dir="ltr" autoComplete="off" value={username} onChange={e=>setUsername(e.target.value.toLowerCase())} placeholder="new.admin"/></label><label>الاسم الظاهر<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="اسم الموظف"/></label><label>الصلاحية<select value={role} onChange={e=>setRole(e.target.value as AdminRole)}><option value="admin">مدير النظام</option><option value="editor">محرر المحتوى</option><option value="viewer">مشاهدة فقط</option></select></label><label>كلمة مرور مؤقتة<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="12 حرفاً على الأقل"/></label></div>
   <div className="admin-form-actions"><button className="admin-primary" disabled={busy||username.trim().length<3||!displayName.trim()||password.length<12} onClick={()=>void create()}><Plus size={16}/>{busy?"جارٍ الإنشاء...":"إنشاء الحساب"}</button></div>
  </div>
  <div className="admin-panel-card admin-form-card"><div className="admin-card-heading"><div><span className="admin-kicker">أمان الحساب الشخصي</span><h3>تغيير كلمة مروري</h3></div><ShieldCheck size={20}/></div>
   <div className="admin-form-grid"><label>كلمة المرور الحالية<input type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label><label>كلمة المرور الجديدة<input type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="12 حرفاً على الأقل"/></label></div>
   <div className="admin-form-actions"><button className="admin-secondary" disabled={busy||!currentPassword||newPassword.length<12} onClick={async()=>{setBusy(true);setMessage("");try{await adminChangeOwnPassword({data:{currentPassword,newPassword}});setMessage("تم تغيير كلمة المرور. سجّل الدخول مجدداً.");onLogout(false);}catch(e){setMessage(e instanceof Error?e.message:"تعذر تغيير كلمة المرور.");}finally{setBusy(false);}}}>تغيير كلمة المرور</button></div>
  </div>
  <div className="admin-panel-card"><div className="admin-card-heading"><div><span className="admin-kicker">المستخدمون والصلاحيات</span><h3>حسابات الإدارة ({users.length})</h3></div></div>
   {isLoading?<div className="admin-empty">جارٍ تحميل الحسابات...</div>:<div className="admin-table">{users.map(user=><div className="admin-table-row" key={user.id}>
    <div className="admin-order-avatar"><Users size={15}/></div><div className="admin-table-main"><strong>{user.display_name} {user.id===session.id?"(حسابك)":""}</strong><span dir="ltr">{user.username} · {roleLabel(user.role)}</span><small>{user.is_active?"نشط":"معطّل"} · آخر دخول: {user.last_login_at?new Date(user.last_login_at).toLocaleString("ar-SA"):"لم يسجل الدخول بعد"}</small></div>
    <button className="admin-icon-edit" aria-label="تعديل الحساب" onClick={()=>setEditing(user)}><Pencil size={15}/></button>
    <button className="admin-secondary" disabled={user.id===session.id} onClick={()=>{setResetTarget(user);setResetPassword("");setResetConfirm("");}}>إعادة كلمة المرور</button>
    <button className="admin-secondary" onClick={async()=>{try{await adminUpdateUser({data:{id:user.id,displayName:user.display_name,role:user.role,isActive:!user.is_active}});await refresh();setMessage("تم تحديث حالة الحساب.");}catch(e){setMessage(e instanceof Error?e.message:"تعذر تحديث الحساب.");}}}>{user.is_active?"تعطيل":"تفعيل"}</button>
    <button className="admin-icon-danger" aria-label="حذف الحساب" disabled={user.id===session.id} onClick={async()=>{if(!window.confirm("هل تريد حذف حساب "+user.username+"؟"))return;try{await adminDeleteUser({data:{id:user.id}});await refresh();setMessage("تم حذف الحساب.");}catch(e){setMessage(e instanceof Error?e.message:"تعذر حذف الحساب.");}}}><Trash2 size={15}/></button>
   </div>)}</div>}
   {editing&&<div className="admin-user-edit"><h4>تعديل {editing.username}</h4><div className="admin-form-grid"><label>الاسم الظاهر<input value={editing.display_name} onChange={e=>setEditing({...editing,display_name:e.target.value})}/></label><label>الصلاحية<select value={editing.role} onChange={e=>setEditing({...editing,role:e.target.value as AdminRole})}><option value="admin">مدير النظام</option><option value="editor">محرر المحتوى</option><option value="viewer">مشاهدة فقط</option></select></label><label><input type="checkbox" checked={editing.is_active} onChange={e=>setEditing({...editing,is_active:e.target.checked})}/> الحساب نشط</label></div><div className="admin-form-actions"><button className="admin-primary" disabled={busy||!editing.display_name.trim()} onClick={async()=>{setBusy(true);try{await adminUpdateUser({data:{id:editing.id,displayName:editing.display_name,role:editing.role,isActive:editing.is_active}});setEditing(null);await refresh();setMessage("تم تحديث بيانات الحساب.");}catch(e){setMessage(e instanceof Error?e.message:"تعذر التحديث.");}finally{setBusy(false);}}}>حفظ التعديل</button><button className="admin-secondary" onClick={()=>setEditing(null)}>إلغاء</button></div></div>}
  </div>{message&&<p className="admin-inline-error" role="status">{message}</p>}
  {resetTarget&&<div className="admin-password-modal-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setResetTarget(null);}}>
   <section className="admin-password-modal" role="dialog" aria-modal="true" aria-labelledby="admin-reset-password-title">
    <h3 id="admin-reset-password-title">إعادة تعيين كلمة المرور</h3>
    <p>الحساب: <bdi dir="ltr">{resetTarget.username}</bdi></p>
    <label>كلمة المرور الجديدة<input autoFocus type="password" autoComplete="new-password" value={resetPassword} onChange={event=>setResetPassword(event.target.value)} /></label>
    <label>تأكيد كلمة المرور<input type="password" autoComplete="new-password" value={resetConfirm} onChange={event=>setResetConfirm(event.target.value)} /></label>
    {resetPassword&&resetPassword.length<12&&<small>يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل.</small>}
    {resetConfirm&&resetPassword!==resetConfirm&&<small>كلمتا المرور غير متطابقتين.</small>}
    <div className="admin-form-actions">
     <button className="admin-primary" disabled={busy||resetPassword.length<12||resetPassword!==resetConfirm} onClick={async()=>{setBusy(true);setMessage("");try{await adminResetUserPassword({data:{id:resetTarget.id,password:resetPassword}});setMessage("تم تغيير كلمة المرور وإبطال الجلسات.");setResetTarget(null);}catch(e){setMessage(e instanceof Error?e.message:"تعذر تغيير كلمة المرور.");}finally{setBusy(false);}}}>{busy?"جارٍ الحفظ...":"حفظ كلمة المرور"}</button>
     <button className="admin-secondary" onClick={()=>setResetTarget(null)}>إلغاء</button>
    </div>
   </section>
  </div>}
 </div>;
}