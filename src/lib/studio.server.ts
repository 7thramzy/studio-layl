import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type PublicTestimonial = {
  id: string;
  name: string;
  city: string;
  body: string;
  createdAt: string;
};

export type PublicTrack = {
  id: string;
  title: string;
  category: string;
  duration: string;
  description: string;
  featured: boolean;
  sortOrder: number;
  audioUrl: string | null;
  artist: string;
  versions: string[];
  youtubeUrl: string | null;
  lyrics: string;
  plays: number;
  priceSAR: number | null;
  discountPriceSAR: number | null;
  coverImageUrl: string;
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function loadTracks(): Promise<PublicTrack[]> {
  try {
    const { data, error } = await publicClient()
      .from("tracks")
      .select(
        "id,title,category,duration,description,featured,sort_order,audio_path,artist,versions,youtube_url,lyrics,plays,price_sar,discount_price_sar,cover_image_url",
      )
      .order("sort_order")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`TRACKS_QUERY_FAILED: ${error.message}`);
    if (!data?.length) return [];
    const paths = data.map((t) => t.audio_path).filter((p): p is string => !!p);
    const urls = new Map<string, string>();
    if (paths.length) {
      // Audio lives in a private bucket; only paths attached to published works get short-lived links.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed } = await supabaseAdmin.storage
        .from("track-audio")
        .createSignedUrls(paths, 60 * 60 * 6);
      for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
    }
    return data.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      duration: t.duration,
      description: t.description,
      featured: t.featured,
      sortOrder: t.sort_order,
      artist: t.artist,
      versions: t.versions,
      youtubeUrl: t.youtube_url,
      lyrics: t.lyrics,
      plays: t.plays,
      priceSAR: t.price_sar === null ? null : Number(t.price_sar),
      discountPriceSAR: t.discount_price_sar === null ? null : Number(t.discount_price_sar),
      coverImageUrl: t.cover_image_url ?? "",
      audioUrl: t.audio_path ? (urls.get(t.audio_path) ?? null) : null,
    }));
  } catch (error) {
    console.error("[Studio] Failed to load published tracks", error);
    throw error;
  }
}

export async function loadTestimonials(): Promise<PublicTestimonial[]> {
  const { data, error } = await publicClient()
    .from("testimonials")
    .select("id,name,city,body,created_at")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(6);
  if (error) throw new Error("TESTIMONIALS_QUERY_FAILED");
  return (data ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    city: item.city,
    body: item.body,
    createdAt: item.created_at,
  }));
}


export type PublicCategory = {id:string;name:string;slug:string;subtitle:string;coverImageUrl:string;sortOrder:number};
export async function loadCategories():Promise<PublicCategory[]>{
 const {data,error}=await publicClient().from("categories").select("id,name,slug,subtitle,cover_image_url,sort_order").eq("is_active",true).order("sort_order").order("name");
 if(error)throw new Error("CATEGORIES_QUERY_FAILED");
 return (data??[]).map(item=>({id:item.id,name:item.name,slug:item.slug,subtitle:item.subtitle,coverImageUrl:item.cover_image_url,sortOrder:item.sort_order}));
}

export type PublicHeroSlide = {
  id: string;
  kicker: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaAction: "category" | "request";
  targetCategoryId: string | null;
  imageUrl: string | null;
  previewTrackId: string | null;
  sortOrder: number;
};

export async function loadHeroSlides(): Promise<PublicHeroSlide[]> {
  const { data, error } = await publicClient()
    .from("hero_slides")
    .select("id,kicker,title,body,cta_label,cta_action,target_category_id,image_url,preview_track_id,sort_order")
    .eq("is_active", true)
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error("HERO_SLIDES_QUERY_FAILED");
  return (data ?? []).map((slide) => ({
    id: slide.id,
    kicker: slide.kicker,
    title: slide.title,
    body: slide.body,
    ctaLabel: slide.cta_label,
    ctaAction: slide.cta_action as "category" | "request",
    targetCategoryId: slide.target_category_id,
    imageUrl: slide.image_url,
    previewTrackId: slide.preview_track_id,
    sortOrder: slide.sort_order,
  }));
}
