import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PublicTrack } from "./studio.server";
import { isSupportedExternalVideoLinks } from "./external-video-embeds";

type AdminRole = "admin" | "editor" | "viewer";
const displayArtistName = (value: string) => value === "استوديو ليل الأمسيات" ? "استوديو ليل" : value;
async function requireAdmin(allowedRoles: AdminRole[] = ["admin"]) {
  const { getAdminSession } = await import("./admin-auth.server");
  const session = await getAdminSession();
  if (!session || !allowedRoles.includes(session.role)) throw new Error("Admin access required");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const adminListTracks = createServerFn({ method: "GET" }).handler(async () => {
  const db = await requireAdmin(["admin", "editor", "viewer"]);
  const { data, error } = await db
    .from("tracks")
    .select("id,title,category,category_id,publication_status,duration,description,featured,sort_order,audio_path,media_type,video_path,video_provider,video_uid,video_thumbnail_url,artist,artist_id,versions,youtube_url,lyrics,plays,price_sar,discount_price_sar,cover_image_url")
    .order("sort_order")
    .order("created_at", { ascending: false });
  if (error) throw new Error("تعذر تحميل مكتبة الأعمال");
  return Promise.all((data ?? []).map(async (t): Promise<PublicTrack> => {
    const signedVideo = t.video_path ? await db.storage.from("track-videos").createSignedUrl(t.video_path, 3600) : null;
    return {
    id: t.id, title: t.title, category: t.category, categoryId: t.category_id,
    publicationStatus: t.publication_status, duration: t.duration, description: t.description,
    featured: t.featured, sortOrder: t.sort_order, audioUrl: null,
    hasAudioPreview: Boolean(t.audio_path), artist: displayArtistName(t.artist), artistId: t.artist_id, versions: t.versions,
    youtubeUrl: t.youtube_url, lyrics: t.lyrics, plays: t.plays,
    priceSAR: t.price_sar === null ? null : Number(t.price_sar),
    discountPriceSAR: t.discount_price_sar === null ? null : Number(t.discount_price_sar),
    coverImageUrl: t.video_thumbnail_url ?? t.cover_image_url ?? "",
    mediaType: t.media_type,
    videoUrl: signedVideo?.data?.signedUrl ?? null,
    videoThumbnailUrl: t.video_thumbnail_url,
  };
  }));
});


function studioImagePath(url: string) {
  try { const parsed=new URL(url); const base=process.env["SUPABASE_URL"]; if(!base||parsed.origin!==new URL(base).origin)return null; const prefix="/storage/v1/object/public/studio-images/"; if(!parsed.pathname.startsWith(prefix))return null; const path=decodeURIComponent(parsed.pathname.slice(prefix.length)); return path.startsWith("admin/")&&!path.includes("..")?path:null; } catch { return null; }
}
async function cleanupImageIfUnused(db: Awaited<ReturnType<typeof requireAdmin>>,url: string|null|undefined) {
  if(!url)return; const path=studioImagePath(url); if(!path)return;
  const checks=await Promise.all([db.from("tracks").select("id",{count:"exact",head:true}).eq("cover_image_url",url),db.from("tracks").select("id",{count:"exact",head:true}).eq("video_thumbnail_url",url),db.from("categories").select("id",{count:"exact",head:true}).eq("cover_image_url",url),db.from("hero_slides").select("id",{count:"exact",head:true}).eq("image_url",url),db.from("hero_slides").select("id",{count:"exact",head:true}).eq("mobile_image_url",url),db.from("showcase_items").select("id",{count:"exact",head:true}).eq("image_url",url)]);
  if(checks.some((r)=>r.error)||(checks.some((r)=>(r.count??0)>0)))return;
  await db.storage.from("studio-images").remove([path]);
}
export const adminUploadImage = createServerFn({ method: "POST" })
  .inputValidator(z.object({ dataUrl: z.string().min(30).max(14_000_000), originalName: z.string().trim().max(180).default("image") }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const match = data.dataUrl.match(/^data:image\/webp;base64,([A-Za-z0-9+/]+=*)$/);
    if (!match?.[1]) throw new Error("الصورة يجب أن تكون بصيغة WebP.");
    const bytes = Buffer.from(match[1], "base64");
    if (bytes.byteLength < 16 || bytes.byteLength > 10 * 1024 * 1024 || bytes.toString("ascii",0,4)!=="RIFF" || bytes.toString("ascii",8,12)!=="WEBP") throw new Error("ملف WebP غير صالح أو يتجاوز الحجم المسموح.");
    const path = `admin/${crypto.randomUUID()}.webp`;
    const { error } = await db.storage.from("studio-images").upload(path, bytes, { contentType:"image/webp", cacheControl:"31536000", upsert:false });
    if (error) throw new Error("تعذر رفع الصورة إلى مساحة التخزين.");
    const { data: asset } = db.storage.from("studio-images").getPublicUrl(path);
    return { url:asset.publicUrl, path };
  });

export const adminListImageAssets = createServerFn({method:"GET"}).handler(async()=>{
 const db=await requireAdmin(["admin","editor","viewer"]);
 const {data,error}=await db.storage.from("studio-images").list("admin",{limit:100,sortBy:{column:"created_at",order:"desc"}});
 if(error)throw new Error("تعذر تحميل مكتبة الصور");
 return (data??[]).filter((f)=>f.name?.endsWith(".webp")).map((f)=>{const path="admin/"+f.name;const {data:asset}=db.storage.from("studio-images").getPublicUrl(path);return {path,url:asset.publicUrl,createdAt:f.created_at??null,size:f.metadata?.size??null};});
});
export const adminDeleteImageAsset = createServerFn({method:"POST"}).inputValidator(z.object({path:z.string().min(10).max(220).refine((v)=>v.startsWith("admin/")&&v.endsWith(".webp")&&!v.includes("..")&&!v.includes("\\"))})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]); const url=db.storage.from("studio-images").getPublicUrl(data.path).data.publicUrl;
 const checks=await Promise.all([db.from("tracks").select("id",{count:"exact",head:true}).eq("cover_image_url",url),db.from("tracks").select("id",{count:"exact",head:true}).eq("video_thumbnail_url",url),db.from("categories").select("id",{count:"exact",head:true}).eq("cover_image_url",url),db.from("hero_slides").select("id",{count:"exact",head:true}).eq("image_url",url),db.from("hero_slides").select("id",{count:"exact",head:true}).eq("mobile_image_url",url),db.from("showcase_items").select("id",{count:"exact",head:true}).eq("image_url",url)]);
 if(checks.some((r)=>r.error))throw new Error("تعذر التحقق من ارتباط الصورة"); if(checks.some((r)=>(r.count??0)>0))throw new Error("لا يمكن حذف الصورة لأنها مستخدمة في الموقع");
 const {error}=await db.storage.from("studio-images").remove([data.path]); if(error)throw new Error("تعذر حذف الصورة"); return {ok:true};
});
const trackInput = z.object({
  title: z.string().trim().min(1).max(160),
  mediaType: z.enum(["audio", "video"]).default("audio"),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500),
  artistId: z.string().uuid().nullable().default(null),
  artist: z.string().trim().max(120).default(""),
  youtubeUrl: z.string().trim().max(5000).default("").refine(isSupportedExternalVideoLinks, "استخدم روابط YouTube أو Instagram أو TikTok العامة المدعومة."),
  lyrics: z.string().trim().max(5000),
  featured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  priceSAR: z.number().min(0).max(1000000).nullable().default(null),
  discountPriceSAR: z.number().min(0).max(1000000).nullable().default(null),
  coverImageUrl: z.string().trim().max(1000).default(""),
  publicationStatus: z.enum(["draft", "published", "archived"]).default("published"),
  duration: z.string().trim().max(24).default("03:30").refine((value) => {
    if (value === "—") return true;
    const match = value.match(/^(\d{1,2}):([0-5]\d)$/);
    return Boolean(match && Number(match[1]) * 60 + Number(match[2]) <= 15 * 60);
  }, "الحد الأقصى لمدة العمل هو 15:00 دقيقة."),
  versions: z.array(z.enum(["full", "daf", "fx", "pure"])).min(1).default(["full", "daf", "fx"]),
});
const validateTrackPricing = (
  data: { priceSAR: number | null; discountPriceSAR: number | null },
  context: z.RefinementCtx,
) => {
  if (data.discountPriceSAR !== null && (data.priceSAR === null || data.discountPriceSAR >= data.priceSAR)) {
    context.addIssue({
      code: "custom",
      path: ["discountPriceSAR"],
      message: "سعر الخصم يجب أن يكون أقل من السعر الأصلي، وحدد السعر الأصلي أولاً.",
    });
  }
};

export const adminAddTrack = createServerFn({ method: "POST" })
  .inputValidator(trackInput.superRefine(validateTrackPricing))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: categoryRow } = await db.from("categories").select("id").eq("name", data.category).maybeSingle();
    let artistName = data.artist.trim();
    if (data.artistId) {
      const { data: linkedArtist, error: artistError } = await db.from("showcase_items").select("id,name,kind").eq("id", data.artistId).maybeSingle();
      if (artistError || !linkedArtist || linkedArtist.kind !== "artist") throw new Error("اختر فناناً مسجلاً من قائمة الفنانين.");
      artistName = linkedArtist.name;
    } else if (!artistName) {
      throw new Error("اختر فناناً مسجلاً أو أدخل اسم المؤدي للحالة الاستثنائية.");
    }
    const { data: track, error } = await db
      .from("tracks")
      .insert({
        title: data.title,
        category: data.category,
        category_id: categoryRow?.id ?? null,
        publication_status: data.publicationStatus,
        media_type: data.mediaType,
        description: data.description,
        artist_id: data.artistId,
        artist: artistName,
        youtube_url: data.youtubeUrl || null,
        lyrics: data.lyrics,
        featured: data.featured,
        sort_order: data.sortOrder,
        price_sar: data.priceSAR,
        discount_price_sar: data.discountPriceSAR,
        cover_image_url: data.mediaType === "video" ? null : (data.coverImageUrl || null),
        duration: data.duration || "03:30",
        versions: data.versions,
      })
      .select("id")
      .single();
    if (error) throw new Error("تعذر إضافة العمل");
    return track;
  });

export const adminUpdateTrack = createServerFn({ method: "POST" })
  .inputValidator(trackInput.extend({ id: z.string().uuid() }).superRefine(validateTrackPricing))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: categoryRow } = await db.from("categories").select("id").eq("name", data.category).maybeSingle();
    let artistName = data.artist.trim();
    if (data.artistId) {
      const { data: linkedArtist, error: artistError } = await db.from("showcase_items").select("id,name,kind").eq("id", data.artistId).maybeSingle();
      if (artistError || !linkedArtist || linkedArtist.kind !== "artist") throw new Error("اختر فناناً مسجلاً من قائمة الفنانين.");
      artistName = linkedArtist.name;
    } else if (!artistName) {
      throw new Error("اختر فناناً مسجلاً أو أدخل اسم المؤدي للحالة الاستثنائية.");
    }
    const { data: previousTrack, error: previousTrackError } = await db.from("tracks").select("cover_image_url,video_path,video_thumbnail_url").eq("id", data.id).maybeSingle();
    if (previousTrackError || !previousTrack) throw new Error("العمل غير موجود");
    const { data: track, error } = await db
      .from("tracks")
      .update({
        title: data.title,
        category: data.category,
        category_id: categoryRow?.id ?? null,
        publication_status: data.publicationStatus,
        media_type: data.mediaType,
        ...(data.mediaType === "audio" ? { video_path: null, video_thumbnail_url: null, video_uid: null } : {}),
        description: data.description,
        artist_id: data.artistId,
        artist: artistName,
        youtube_url: data.youtubeUrl || null,
        lyrics: data.lyrics,
        featured: data.featured,
        sort_order: data.sortOrder,
        price_sar: data.priceSAR,
        discount_price_sar: data.discountPriceSAR,
        cover_image_url: data.mediaType === "video" ? null : (data.coverImageUrl || null),
        duration: data.duration || "03:30",
        versions: data.versions,
      })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error || !track) throw new Error("تعذر تحديث بيانات العمل");
    if (data.mediaType === "audio" && previousTrack.video_path) await db.storage.from("track-videos").remove([previousTrack.video_path]);
    if (data.mediaType === "audio" && previousTrack.video_thumbnail_url) await cleanupImageIfUnused(db, previousTrack.video_thumbnail_url);
    if (previousTrack.cover_image_url !== (data.coverImageUrl || null)) await cleanupImageIfUnused(db, previousTrack.cover_image_url);
    return { ok: true };
  });

export const adminCreateTrackUpload = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      trackId: z.string().uuid(),
      extension: z.enum(["mp3", "m4a", "aac", "wav", "ogg", "flac"]),
      contentType: z.enum(["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/x-wav", "audio/ogg", "audio/flac"]),
    }).superRefine(({ extension, contentType }, context) => {
      const allowed: Record<string, string[]> = { mp3: ["audio/mpeg"], m4a: ["audio/mp4"], aac: ["audio/aac"], wav: ["audio/wav", "audio/x-wav"], ogg: ["audio/ogg"], flac: ["audio/flac"] };
      if (!allowed[extension]?.includes(contentType)) context.addIssue({ code: "custom", message: "Audio extension and MIME type do not match" });
    }),
  )
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: existingTrack, error: trackError } = await db.from("tracks").select("id").eq("id", data.trackId).maybeSingle();
    if (trackError || !existingTrack) throw new Error("العمل غير موجود");
    const path = `${data.trackId}/${crypto.randomUUID()}.${data.extension}`;
    const { data: signed, error } = await db.storage
      .from("track-audio")
      .createSignedUploadUrl(path, { upsert: false });
    if (error || !signed) throw new Error("تعذر تجهيز رفع الملف الصوتي");
    return { path, token: signed.token };
  });

export const adminAttachTrackAudio = createServerFn({ method: "POST" })
  .inputValidator(z.object({ trackId: z.string().uuid(), path: z.string().min(1).max(500) }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    if (!data.path.startsWith(`${data.trackId}/`) || data.path.includes("..") || data.path.includes("\\")) throw new Error("Invalid audio path");
    const fileName = data.path.slice(data.trackId.length + 1);
    if (!fileName || fileName.includes("/")) throw new Error("Invalid audio path");
    const { data: files, error: listError } = await db.storage.from("track-audio").list(data.trackId, { limit: 100, search: fileName });
    if (listError || !files?.some((file) => file.name === fileName)) throw new Error("الملف الصوتي غير موجود");
    const { data: previous, error: previousError } = await db
      .from("tracks")
      .select("audio_path")
      .eq("id", data.trackId)
      .maybeSingle();
    if (previousError || !previous) throw new Error("العمل غير موجود");
    const { data: track, error } = await db
      .from("tracks")
      .update({ audio_path: data.path })
      .eq("id", data.trackId)
      .select("id")
      .single();
    if (error || !track) throw new Error("تعذر ربط الملف بالعمل");
    if (previous?.audio_path && previous.audio_path !== data.path) {
      const { error: removeError } = await db.storage.from("track-audio").remove([previous.audio_path]);
      if (removeError) console.warn("[Admin] Old audio cleanup failed", removeError);
    }
    return { ok: true };
  });

export const adminCreateTrackVideoUpload = createServerFn({ method: "POST" })
  .inputValidator(z.object({ trackId: z.string().uuid(), extension: z.enum(["webm", "mp4"]), contentType: z.enum(["video/webm", "video/mp4"]) }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: track, error: trackError } = await db.from("tracks").select("id").eq("id", data.trackId).maybeSingle();
    if (trackError || !track) throw new Error("العمل غير موجود");
    const path = `${data.trackId}/${crypto.randomUUID()}.${data.extension}`;
    const { data: signed, error } = await db.storage.from("track-videos").createSignedUploadUrl(path, { upsert: false });
    if (error || !signed) throw new Error("تعذر تجهيز رفع الفيديو");
    return { path, token: signed.token };
  });

export const adminAttachTrackVideo = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    trackId: z.string().uuid(),
    path: z.string().min(1).max(500),
    duration: z.string().regex(/^\d{1,2}:[0-5]\d$/),
    thumbnailUrl: z.string().url().max(1000),
  }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    if (!data.path.startsWith(`${data.trackId}/`) || data.path.includes("..") || data.path.includes("\\")) throw new Error("مسار الفيديو غير صالح");
    const fileName = data.path.slice(data.trackId.length + 1);
    if (!fileName || fileName.includes("/")) throw new Error("مسار الفيديو غير صالح");
    const { data: files, error: listError } = await db.storage.from("track-videos").list(data.trackId, { limit: 100, search: fileName });
    if (listError || !files?.some((file) => file.name === fileName)) throw new Error("ملف الفيديو غير موجود");
    const { data: previous, error: previousError } = await db.from("tracks").select("video_path,audio_path,video_thumbnail_url").eq("id", data.trackId).maybeSingle();
    if (previousError || !previous) throw new Error("العمل غير موجود");
    const { data: track, error } = await db.from("tracks").update({
      media_type: "video", video_path: data.path, video_provider: "supabase",
      video_uid: null, video_thumbnail_url: data.thumbnailUrl, duration: data.duration,
      audio_path: null, cover_image_url: null,
    }).eq("id", data.trackId).select("id").maybeSingle();
    if (error || !track) throw new Error("تعذر ربط الفيديو بالعمل");
    if (previous.video_path && previous.video_path !== data.path) await db.storage.from("track-videos").remove([previous.video_path]);
    if (previous.video_thumbnail_url && previous.video_thumbnail_url !== data.thumbnailUrl) await cleanupImageIfUnused(db, previous.video_thumbnail_url);
    if (previous.audio_path) await db.storage.from("track-audio").remove([previous.audio_path]);
    return { ok: true };
  });

export const adminCleanupUnattachedTrackVideo = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    trackId: z.string().uuid(),
    path: z.string().min(1).max(500),
    thumbnailUrl: z.string().url().max(1000).optional(),
  }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    if (!data.path.startsWith(`${data.trackId}/`) || data.path.includes("..") || data.path.includes("\\")) {
      throw new Error("مسار الفيديو غير صالح");
    }
    const { data: track, error } = await db.from("tracks").select("video_path").eq("id", data.trackId).maybeSingle();
    if (error) throw new Error("تعذر التحقق من ارتباط الفيديو");
    // The attach request may have succeeded even if the browser lost its response.
    // Never delete an object that the database already references.
    if (track?.video_path !== data.path) {
      const { error: removeError } = await db.storage.from("track-videos").remove([data.path]);
      if (removeError) throw new Error("تعذر تنظيف ملف الفيديو غير المرتبط");
    }
    if (data.thumbnailUrl) await cleanupImageIfUnused(db, data.thumbnailUrl);
    return { ok: true };
  });

export const adminDeleteTrack = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: existingTrack, error: trackError } = await db.from("tracks").select("id,cover_image_url,video_path,video_thumbnail_url").eq("id", data.id).maybeSingle();
    if (trackError || !existingTrack) throw new Error("العمل غير موجود");
    const videoFiles: string[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data: page, error: listError } = await db.storage.from("track-videos").list(data.id, { limit: 100, offset });
      if (listError) throw new Error("تعذر فحص ملفات الفيديو");
      videoFiles.push(...(page ?? []).map((file) => `${data.id}/${file.name}`));
      if (!page || page.length < 100) break;
    }
    if (videoFiles.length) {
      const { error: removeError } = await db.storage.from("track-videos").remove(videoFiles);
      if (removeError) throw new Error("تعذر حذف ملفات الفيديو");
    }
    const files: string[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data: page, error: listError } = await db.storage.from("track-audio").list(data.id, { limit: 100, offset });
      if (listError) throw new Error("تعذر فحص ملفات العمل");
      files.push(...(page ?? []).map((file) => `${data.id}/${file.name}`));
      if (!page || page.length < 100) break;
    }
    if (files.length) {
      const { error: removeError } = await db.storage.from("track-audio").remove(files);
      if (removeError) throw new Error("تعذر حذف الملف الصوتي");
    }
    const { data: deleted, error } = await db.from("tracks").delete().eq("id", data.id).select("id").maybeSingle();
    if (error || !deleted) throw new Error("تعذر حذف العمل");
    await cleanupImageIfUnused(db, existingTrack.cover_image_url);
    await cleanupImageIfUnused(db, existingTrack.video_thumbnail_url);
    return { ok: true };
  });

export const adminMoveTrack = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid(),direction:z.enum(["up","down"])})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]); const {data:current,error}=await db.from("tracks").select("id,sort_order").eq("id",data.id).maybeSingle(); if(error||!current)throw new Error("العمل غير موجود");
 const {data:rows,error:readError}=await db.from("tracks").select("id,sort_order").order("sort_order").limit(1000); if(readError)throw new Error("تعذر ترتيب الأعمال");
 const ordered=(rows??[]).sort((a,b)=>a.sort_order-b.sort_order); const index=ordered.findIndex(x=>x.id===data.id); const target=ordered[index+(data.direction==="up"?-1:1)]; if(!target)return {ok:true};
 const {error:first}=await db.from("tracks").update({sort_order:target.sort_order}).eq("id",current.id); if(first)throw new Error("تعذر تحديث ترتيب العمل"); const {error:second}=await db.from("tracks").update({sort_order:current.sort_order}).eq("id",target.id); if(second)throw new Error("تم تحديث عنصر واحد؛ أعد تحميل القائمة لمراجعة الترتيب"); return {ok:true};
});
export const adminMoveCategory = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid(),direction:z.enum(["up","down"])})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]); const {data:current,error}=await db.from("categories").select("id,sort_order").eq("id",data.id).maybeSingle(); if(error||!current)throw new Error("التصنيف غير موجود");
 const {data:rows,error:readError}=await db.from("categories").select("id,sort_order").order("sort_order"); if(readError)throw new Error("تعذر ترتيب التصنيفات"); const index=(rows??[]).findIndex(x=>x.id===data.id); const target=(rows??[])[index+(data.direction==="up"?-1:1)]; if(!target)return {ok:true};
 const {error:first}=await db.from("categories").update({sort_order:target.sort_order}).eq("id",current.id); if(first)throw new Error("تعذر تحديث ترتيب التصنيف"); const {error:second}=await db.from("categories").update({sort_order:current.sort_order}).eq("id",target.id); if(second)throw new Error("تعذر إكمال تغيير الترتيب"); return {ok:true};
});
export const adminMoveHeroSlide = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid(),direction:z.enum(["up","down"])})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]); const {data:current,error}=await db.from("hero_slides").select("id,sort_order").eq("id",data.id).maybeSingle(); if(error||!current)throw new Error("الشريحة غير موجودة");
 const {data:rows,error:readError}=await db.from("hero_slides").select("id,sort_order").order("sort_order"); if(readError)throw new Error("تعذر ترتيب الشرائح"); const index=(rows??[]).findIndex(x=>x.id===data.id); const target=(rows??[])[index+(data.direction==="up"?-1:1)]; if(!target)return {ok:true};
 const {error:first}=await db.from("hero_slides").update({sort_order:target.sort_order}).eq("id",current.id); if(first)throw new Error("تعذر تحديث ترتيب الشريحة"); const {error:second}=await db.from("hero_slides").update({sort_order:current.sort_order,updated_at:new Date().toISOString()}).eq("id",target.id); if(second)throw new Error("تعذر إكمال تغيير الترتيب"); return {ok:true};
});

export const adminAddReview = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(1).max(80),
      city: z.string().trim().max(80),
      body: z.string().trim().min(1).max(600),
    }),
  )
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: review, error } = await db.from("testimonials").insert({ ...data, status: "pending" }).select("id").single();
    if (error || !review) throw new Error("تعذر إضافة الرأي");
    return { ok: true };
  });

export const adminListReviews = createServerFn({ method: "GET" }).handler(async () => {
  const db = await requireAdmin(["admin", "editor", "viewer"]);
  const { data, error } = await db
    .from("testimonials")
    .select("id,name,city,body,status,created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error("تعذر تحميل آراء العملاء");
  return data ?? [];
});

export const adminUpdateReviewStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: review, error } = await db.from("testimonials").update({ status: data.status }).eq("id", data.id).select("id").maybeSingle();
    if (error || !review) throw new Error("تعذر تحديث حالة الرأي");
    return { ok: true };
  });

export const adminDeleteReview = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: deleted, error } = await db.from("testimonials").delete().eq("id", data.id).select("id").maybeSingle();
    if (error || !deleted) throw new Error("تعذر حذف الرأي");
    return { ok: true };
  });

export const adminListOrders = createServerFn({ method: "GET" }).handler(async () => {
  const db = await requireAdmin(["admin", "editor", "viewer"]);
  const { data, error } = await db
    .from("orders")
    .select(
      "id,order_number,created_at,details,event_date,name,bride_name,groom_name,country,execution_mode,occasion,work_type,version,addons,reference,status,phone,admin_notes,items,total_amount,archived_at",
    )
    .order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("تعذر تحميل الطلبات");
  return data ?? [];
});

export const adminArchiveOrder = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid(),archived:z.boolean()})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]);
 const {data:row,error}=await db.from("orders").update({archived_at:data.archived?new Date().toISOString():null}).eq("id",data.id).select("id").maybeSingle();
 if(error||!row)throw new Error("تعذر تحديث أرشفة الطلب"); return {ok:true};
});
export const adminListOrderHistory = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid()})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor","viewer"]);
 const {data:rows,error}=await db.from("order_status_history").select("id,old_status,new_status,created_at").eq("order_id",data.id).order("created_at",{ascending:false}).limit(30);
 if(error)throw new Error("تعذر تحميل سجل الطلب"); return rows??[];
});

export const adminUpdateOrder = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["new", "contacted", "in_progress", "awaiting_review", "revision_requested", "ready", "delivered", "cancelled"]) }))
  .handler(async ({ data }) => {
    const db = await requireAdmin();
    const { data: order, error } = await db.from("orders").update({ status: data.status }).eq("id", data.id).select("id").maybeSingle();
    if (error || !order) throw new Error("تعذر تحديث الطلب");
    return { ok: true };
  });

export const adminUpdateOrderNotes = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), notes: z.string().trim().max(2000) }))
  .handler(async ({ data }) => {
    const db = await requireAdmin();
    const { data: order, error } = await db.from("orders").update({ admin_notes: data.notes }).eq("id", data.id).select("id").maybeSingle();
    if (error || !order) throw new Error("تعذر حفظ الملاحظة الداخلية");
    return { ok: true };
  });

export const adminDeleteOrder = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const db = await requireAdmin();
    const { data: deleted, error } = await db.from("orders").delete().eq("id", data.id).select("id").maybeSingle();
    if (error || !deleted) throw new Error("تعذر حذف الطلب");
    return { ok: true };
  });



const heroSlideInput = z.object({
  kicker: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(180),
  body: z.string().trim().max(600).default(""),
  ctaLabel: z.string().trim().min(1).max(80),
  ctaAction: z.enum(["category", "request"]),
  targetCategoryId: z.string().uuid().nullable(),
  imageUrl: z.string().trim().max(1000).default("").refine((value) => !value || value.startsWith("https://") || value.startsWith("http://"), "رابط الصورة يجب أن يبدأ بـ https:// أو http://"),
  mobileImageUrl: z.string().trim().max(1000).default("").refine((value) => !value || value.startsWith("https://") || value.startsWith("http://"), "رابط صورة الجوال يجب أن يبدأ بـ https:// أو http://"),
  previewTrackId: z.string().uuid().nullable(),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
}).superRefine((data, context) => {
  if (data.ctaAction === "category" && !data.targetCategoryId) {
    context.addIssue({ code: "custom", path: ["targetCategoryId"], message: "اختر التصنيف المستهدف." });
  }
});

export const adminListHeroSlides = createServerFn({ method: "GET" }).handler(async () => {
  const db = await requireAdmin(["admin", "editor", "viewer"]);
  const { data, error } = await db.from("hero_slides")
    .select("id,kicker,title,body,cta_label,cta_action,target_category_id,image_url,mobile_image_url,preview_track_id,sort_order,is_active,created_at,updated_at")
    .order("sort_order").order("created_at");
  if (error) throw new Error("تعذر تحميل شرائح الواجهة الرئيسية");
  return data ?? [];
});

export const adminAddHeroSlide = createServerFn({ method: "POST" })
  .inputValidator(heroSlideInput)
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: row, error } = await db.from("hero_slides").insert({
      kicker: data.kicker,
      title: data.title,
      body: data.body,
      cta_label: data.ctaLabel,
      cta_action: data.ctaAction,
      target_category_id: data.ctaAction === "category" ? data.targetCategoryId : null,
      image_url: data.imageUrl || null,
      mobile_image_url: data.mobileImageUrl || null,
      preview_track_id: data.previewTrackId,
      sort_order: data.sortOrder,
      is_active: data.isActive,
    }).select("id").single();
    if (error || !row) throw new Error("تعذر إضافة الشريحة");
    return { ok: true, id: row.id };
  });

export const adminUpdateHeroSlide = createServerFn({ method: "POST" })
  .inputValidator(heroSlideInput.extend({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const {data:previous,error:previousError}=await db.from("hero_slides").select("image_url,mobile_image_url").eq("id",data.id).maybeSingle();
    if(previousError||!previous)throw new Error("الشريحة غير موجودة");
    const { data: row, error } = await db.from("hero_slides").update({
      kicker: data.kicker,
      title: data.title,
      body: data.body,
      cta_label: data.ctaLabel,
      cta_action: data.ctaAction,
      target_category_id: data.ctaAction === "category" ? data.targetCategoryId : null,
      image_url: data.imageUrl || null,
      mobile_image_url: data.mobileImageUrl || null,
      preview_track_id: data.previewTrackId,
      sort_order: data.sortOrder,
      is_active: data.isActive,
      updated_at: new Date().toISOString(),
    }).eq("id", data.id).select("id").maybeSingle();
    if (error || !row) throw new Error("تعذر تحديث الشريحة");
    if(previous.image_url!==(data.imageUrl||null))await cleanupImageIfUnused(db,previous.image_url);
    if(previous.mobile_image_url!==(data.mobileImageUrl||null))await cleanupImageIfUnused(db,previous.mobile_image_url);
    return { ok: true };
  });

export const adminDeleteHeroSlide = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin"]);
    const {data:slide,error:readError}=await db.from("hero_slides").select("image_url,mobile_image_url").eq("id",data.id).maybeSingle();
    if(readError||!slide)throw new Error("الشريحة غير موجودة");
    const { error } = await db.from("hero_slides").delete().eq("id", data.id);
    if (error) throw new Error("تعذر حذف الشريحة");
    await cleanupImageIfUnused(db,slide.image_url);
    await cleanupImageIfUnused(db,slide.mobile_image_url);
    return { ok: true };
  });

const categoryInput = z.object({
 name:z.string().trim().min(1).max(80),
 slug:z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
 subtitle:z.string().trim().max(180).default(""),
 coverImageUrl:z.string().trim().max(1000).default(""),
 sortOrder:z.number().int().min(0).max(9999).default(0),
 isActive:z.boolean().default(true),
});
export const adminListSiteContent = createServerFn({ method: "GET" }).handler(async () => {
  const db = await requireAdmin(["admin", "editor", "viewer"]);
  const { data, error } = await db.from("site_content").select("content_key,label,section,content_value,is_public,sort_order,updated_at").order("sort_order").order("content_key");
  if (error) throw new Error("تعذر تحميل نصوص الموقع");
  return data ?? [];
});

export const adminAddSiteContent = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    label: z.string().trim().min(1).max(120),
    contentValue: z.string().max(5000),
    isPublic: z.boolean().default(true),
  }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const contentKey = "home.custom." + crypto.randomUUID();
    const { data: row, error } = await db.from("site_content").insert({
      content_key: contentKey,
      label: data.label,
      section: "home.custom",
      content_value: data.contentValue,
      is_public: data.isPublic,
      sort_order: 500,
    }).select("content_key,label,section,content_value,is_public,sort_order,updated_at").single();
    if (error || !row) throw new Error("تعذر إضافة النص الجديد");
    return row;
  });

export const adminDeleteSiteContent = createServerFn({ method: "POST" })
  .inputValidator(z.object({ contentKey: z.string().trim().min(2).max(120) }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: row, error } = await db.from("site_content").delete()
      .eq("content_key", data.contentKey)
      .select("content_key")
      .maybeSingle();
    if (error || !row) throw new Error("تعذر حذف نص الموقع");
    return { ok: true };
  });

export const adminUpdateSiteContent = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    contentKey: z.string().trim().min(2).max(120),
    contentValue: z.string().max(5000),
    isPublic: z.boolean(),
  }))
  .handler(async ({ data }) => {
    const db = await requireAdmin(["admin", "editor"]);
    const { data: row, error } = await db.from("site_content")
      .update({ content_value: data.contentValue, is_public: data.isPublic, updated_at: new Date().toISOString() })
      .eq("content_key", data.contentKey)
      .select("content_key,content_value,is_public")
      .maybeSingle();
    if (error || !row) throw new Error("تعذر حفظ نص الموقع");
    return row;
  });

export const adminListCategories = createServerFn({method:"GET"}).handler(async()=>{
 const db=await requireAdmin(["admin","editor","viewer"]);
 const {data,error}=await db.from("categories").select("id,name,slug,subtitle,cover_image_url,sort_order,is_active,created_at").order("sort_order").order("name");
 if(error) throw new Error("تعذر تحميل التصنيفات");
 return data??[];
});
export const adminAddCategory = createServerFn({method:"POST"}).inputValidator(categoryInput).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]);
 const {data:row,error}=await db.from("categories").insert({name:data.name,slug:data.slug,subtitle:data.subtitle,cover_image_url:data.coverImageUrl,sort_order:data.sortOrder,is_active:data.isActive}).select("id").single();
 if(error||!row) throw new Error(error?.code==="23505"?"اسم التصنيف أو رابطه مستخدم بالفعل":"تعذر إضافة التصنيف");
 return {ok:true,id:row.id};
});
export const adminUpdateCategory = createServerFn({method:"POST"}).inputValidator(categoryInput.extend({id:z.string().uuid()})).handler(async({data})=>{
 const db=await requireAdmin(["admin","editor"]);
 const {data:old,error:readError}=await db.from("categories").select("name,cover_image_url").eq("id",data.id).maybeSingle();
 if(readError||!old) throw new Error("التصنيف غير موجود");
 const {data:duplicateName}=await db.from("categories").select("id").eq("name",data.name).neq("id",data.id).maybeSingle();
 const {data:duplicateSlug}=await db.from("categories").select("id").eq("slug",data.slug).neq("id",data.id).maybeSingle();
 if(duplicateName||duplicateSlug)throw new Error("اسم التصنيف أو رابطه مستخدم بالفعل");
 if(old.name!==data.name){const {error}=await db.from("tracks").update({category:data.name}).eq("category",old.name);if(error)throw new Error("تعذر تحديث تصنيفات الأعمال");}
 const {data:row,error}=await db.from("categories").update({name:data.name,slug:data.slug,subtitle:data.subtitle,cover_image_url:data.coverImageUrl,sort_order:data.sortOrder,is_active:data.isActive,updated_at:new Date().toISOString()}).eq("id",data.id).select("id").maybeSingle();
 if(error||!row){if(old.name!==data.name)await db.from("tracks").update({category:old.name}).eq("category",data.name);throw new Error(error?.code==="23505"?"اسم التصنيف أو رابطه مستخدم بالفعل":"تعذر تحديث التصنيف");}
 if(old.cover_image_url!==data.coverImageUrl)await cleanupImageIfUnused(db,old.cover_image_url);
 return {ok:true};
});
export const adminDeleteCategory = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid()})).handler(async({data})=>{
 const db=await requireAdmin(["admin"]);
 const {data:row,error:readError}=await db.from("categories").select("name,cover_image_url").eq("id",data.id).maybeSingle();
 if(readError||!row)throw new Error("التصنيف غير موجود");
 const {count,error}=await db.from("tracks").select("id",{count:"exact",head:true}).eq("category",row.name);
 if(error)throw new Error("تعذر التحقق من الأعمال المرتبطة");
 if((count??0)>0)throw new Error(`لا يمكن حذف التصنيف؛ توجد ${count} أعمال مرتبطة به. انقلها إلى تصنيف آخر أولاً.`);
 const {error:deleteError}=await db.from("categories").delete().eq("id",data.id);
 if(deleteError)throw new Error("تعذر حذف التصنيف");
 await cleanupImageIfUnused(db,row.cover_image_url);
 return {ok:true};
});


export type ShowcaseKind = "artist" | "occasion";
const showcaseInput = z.object({
  kind: z.enum(["artist", "occasion"]),
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().min(1).max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(500).default(""),
  imageUrl: z.string().trim().max(1000).default(""),
  searchTerm: z.string().trim().max(120).default(""),
  trackId: z.string().uuid().nullable().default(null),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export const adminListShowcaseItems = createServerFn({method:"GET"}).inputValidator(z.object({kind:z.enum(["artist","occasion"])})).handler(async({data})=>{
  const db=await requireAdmin(["admin","editor","viewer"]);
  const {data:rows,error}=await db.from("showcase_items").select("id,kind,name,slug,description,image_url,search_term,track_id,sort_order,is_active,created_at").eq("kind",data.kind).order("sort_order").order("name");
  if(error)throw new Error("تعذر تحميل عناصر القسم");
  return rows??[];
});
export const adminAddShowcaseItem = createServerFn({method:"POST"}).inputValidator(showcaseInput).handler(async({data})=>{
  const db=await requireAdmin(["admin","editor"]);
  if (data.trackId) {
    if (data.kind !== "occasion") throw new Error("يمكن ربط الأعمال بالزفات والمناسبات فقط");
    const {data:work,error:workError}=await db.from("tracks").select("id,publication_status").eq("id",data.trackId).maybeSingle();
    if (workError || !work || work.publication_status !== "published") throw new Error("اختر عملًا منشورًا من المكتبة");
  }
  const {data:row,error}=await db.from("showcase_items").insert({kind:data.kind,name:data.name,slug:data.slug,description:data.description,image_url:data.imageUrl,search_term:data.searchTerm,track_id:data.kind==="occasion"?(data.trackId||null):null,sort_order:data.sortOrder,is_active:data.isActive}).select("id").single();
  if(error||!row)throw new Error(error?.code==="23505"?"الرابط مستخدم بالفعل في هذا القسم":"تعذرت إضافة العنصر");
  return {ok:true,id:row.id};
});
export const adminUpdateShowcaseItem = createServerFn({method:"POST"}).inputValidator(showcaseInput.extend({id:z.string().uuid()})).handler(async({data})=>{
  const db=await requireAdmin(["admin","editor"]);
  if (data.trackId) {
    if (data.kind !== "occasion") throw new Error("يمكن ربط الأعمال بالزفات والمناسبات فقط");
    const {data:work,error:workError}=await db.from("tracks").select("id,publication_status").eq("id",data.trackId).maybeSingle();
    if (workError || !work || work.publication_status !== "published") throw new Error("اختر عملًا منشورًا من المكتبة");
  }
  const {data:row,error}=await db.from("showcase_items").update({name:data.name,slug:data.slug,description:data.description,image_url:data.imageUrl,search_term:data.searchTerm,track_id:data.kind==="occasion"?(data.trackId||null):null,sort_order:data.sortOrder,is_active:data.isActive,updated_at:new Date().toISOString()}).eq("id",data.id).eq("kind",data.kind).select("id").maybeSingle();
  if(error||!row)throw new Error(error?.code==="23505"?"الرابط مستخدم بالفعل في هذا القسم":"تعذر تحديث العنصر");
  return {ok:true};
});
export const adminDeleteShowcaseItem = createServerFn({method:"POST"}).inputValidator(z.object({id:z.string().uuid()})).handler(async({data})=>{
  const db=await requireAdmin(["admin"]);
  const {data:item,error:itemError}=await db.from("showcase_items").select("id,kind").eq("id",data.id).maybeSingle();
  if(itemError||!item)throw new Error("العنصر غير موجود");
  if(item.kind==="artist"){
    const {count,error:linkedError}=await db.from("tracks").select("id",{count:"exact",head:true}).eq("artist_id",data.id);
    if(linkedError)throw new Error("تعذر التحقق من الأعمال المرتبطة بالفنان");
    if((count??0)>0)throw new Error("لا يمكن حذف فنان مرتبط بأعمال. عطّل سجل الفنان بدلاً من حذفه حتى لا تفقد العلاقة.");
  }
  const {data:row,error}=await db.from("showcase_items").delete().eq("id",data.id).select("id").maybeSingle();
  if(error||!row)throw new Error("تعذر حذف العنصر");
  return {ok:true};
});
