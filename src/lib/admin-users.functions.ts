import { createServerFn } from "@tanstack/react-start";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";

type AdminRole = "admin" | "editor" | "viewer";
function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$16384$8$1$${salt}$${derived.toString("hex")}`;
}
function verifyPassword(password: string, encoded: string) {
  const parts = encoded.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt" || parts[1] !== "16384" || parts[2] !== "8" || parts[3] !== "1" || !parts[4] || !parts[5]) return false;
  try {
    const actual = scryptSync(password, parts[4], 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const expected = Buffer.from(parts[5], "hex");
    return expected.length === actual.length && timingSafeEqual(actual, expected);
  } catch { return false; }
}
async function adminContext() {
  const { getAdminSession } = await import("./admin-auth.server");
  const session = await getAdminSession();
  if (!session || session.role !== "admin") throw new Error("Admin access required");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { session, db: supabaseAdmin };
}
const usernameSchema = z.string().trim().toLowerCase().min(3).max(40).regex(/^[a-z0-9._-]+$/,"اسم المستخدم يقبل الحروف الإنجليزية والأرقام والنقطة والشرطة فقط.");
const passwordSchema = z.string().min(12,"كلمة المرور يجب ألا تقل عن 12 حرفاً.").max(200);

export const adminListUsers = createServerFn({method:"GET"}).handler(async()=>{
  const {db}=await adminContext();
  const {data,error}=await db.from("admin_users").select("id,username,display_name,role,is_active,created_at,last_login_at").order("created_at");
  if(error)throw new Error("تعذر تحميل حسابات الإدارة");
  return data??[];
});

export const adminCreateUser = createServerFn({method:"POST"})
.inputValidator(z.object({username:usernameSchema,displayName:z.string().trim().min(1).max(100),role:z.enum(["admin","editor","viewer"]),password:passwordSchema}))
.handler(async({data})=>{
  const {db}=await adminContext();
  const {data:row,error}=await db.from("admin_users").insert({username:data.username,display_name:data.displayName,role:data.role,password_hash:passwordHash(data.password),is_active:true}).select("id").single();
  if(error||!row)throw new Error(error?.code==="23505"?"اسم المستخدم مستخدم بالفعل":"تعذر إنشاء الحساب");
  return {id:row.id};
});

export const adminUpdateUser = createServerFn({method:"POST"})
.inputValidator(z.object({id:z.string().uuid(),displayName:z.string().trim().min(1).max(100),role:z.enum(["admin","editor","viewer"]),isActive:z.boolean()}))
.handler(async({data})=>{
  const {session,db}=await adminContext();
  if(data.id===session.id && (!data.isActive || data.role!=="admin"))throw new Error("لا يمكنك تعطيل حسابك أو إزالة صلاحية المدير عن نفسك.");
  const {data:target,error:readError}=await db.from("admin_users").select("role,is_active").eq("id",data.id).maybeSingle();
  if(readError||!target)throw new Error("الحساب غير موجود");
  if(target.role==="admin"&&target.is_active&&(!data.isActive||data.role!=="admin")){
    const {count,error}=await db.from("admin_users").select("id",{count:"exact",head:true}).eq("role","admin").eq("is_active",true);
    if(error)throw new Error("تعذر التحقق من حسابات المديرين");
    if((count??0)<=1)throw new Error("يجب إبقاء حساب مدير واحد نشط على الأقل.");
  }
  const {error}=await db.from("admin_users").update({display_name:data.displayName,role:data.role,is_active:data.isActive}).eq("id",data.id);
  if(error)throw new Error("تعذر تحديث الحساب");
  if(!data.isActive){const {error:revokeError}=await db.from("admin_sessions").update({revoked_at:new Date().toISOString()}).eq("user_id",data.id);if(revokeError)throw new Error("تم تعطيل الحساب لكن تعذر إبطال جلساته؛ أعد المحاولة فوراً.");}
  return {ok:true};
});

export const adminResetUserPassword = createServerFn({method:"POST"})
.inputValidator(z.object({id:z.string().uuid(),password:passwordSchema}))
.handler(async({data})=>{
  const {session,db}=await adminContext();
  if(data.id===session.id)throw new Error("استخدم نموذج تغيير كلمة مرورك بدلاً من إعادة تعيينها من هنا.");
  const {data:user,error}=await db.from("admin_users").update({password_hash:passwordHash(data.password)}).eq("id",data.id).select("id").maybeSingle();
  if(error||!user)throw new Error("تعذر تغيير كلمة المرور");
  const {error:revokeError}=await db.from("admin_sessions").update({revoked_at:new Date().toISOString()}).eq("user_id",data.id);
  if(revokeError)throw new Error("تم تغيير كلمة المرور لكن تعذر إبطال الجلسات؛ راجع الحساب فوراً.");
  return {ok:true};
});

export const adminDeleteUser = createServerFn({method:"POST"})
.inputValidator(z.object({id:z.string().uuid()}))
.handler(async({data})=>{
  const {session,db}=await adminContext();
  if(data.id===session.id)throw new Error("لا يمكنك حذف الحساب الذي تستخدمه حالياً.");
  const {data:target,error:readError}=await db.from("admin_users").select("role,is_active").eq("id",data.id).maybeSingle();
  if(readError||!target)throw new Error("الحساب غير موجود");
  if(target.role==="admin"&&target.is_active){
    const {count,error}=await db.from("admin_users").select("id",{count:"exact",head:true}).eq("role","admin").eq("is_active",true);
    if(error)throw new Error("تعذر التحقق من حسابات المديرين");
    if((count??0)<=1)throw new Error("لا يمكن حذف آخر حساب مدير نشط.");
  }
  const {error}=await db.from("admin_users").delete().eq("id",data.id);
  if(error)throw new Error("تعذر حذف الحساب");
  return {ok:true};
});

export const adminChangeOwnPassword = createServerFn({method:"POST"})
.inputValidator(z.object({currentPassword:z.string().min(1).max(200),newPassword:passwordSchema}))
.handler(async({data})=>{
  const {session,db}=await adminContext();
  const {data:user,error}=await db.from("admin_users").select("password_hash").eq("id",session.id).maybeSingle();
  if(error||!user||!verifyPassword(data.currentPassword,user.password_hash))throw new Error("كلمة المرور الحالية غير صحيحة.");
  const {error:updateError}=await db.from("admin_users").update({password_hash:passwordHash(data.newPassword)}).eq("id",session.id);
  if(updateError)throw new Error("تعذر تغيير كلمة المرور");
  await db.from("admin_sessions").update({revoked_at:new Date().toISOString()}).eq("user_id",session.id);
  const {logoutAdmin}=await import("./admin-auth.server");
  await logoutAdmin();
  return {ok:true};
});
