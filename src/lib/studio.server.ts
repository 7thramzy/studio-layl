import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type PublicTestimonial = {
  id: string;
  name: string;
  city: string;
  body: string;
  createdAt: string;
};

function displayArtistName(value: string): string {
  return value === "استوديو ليل الأمسيات" ? "استوديو ليل" : value;
}

export type PublicTrack = {
  id: string;
  title: string;
  category: string;
  categoryId: string | null;
  publicationStatus: "draft" | "published" | "archived";
  duration: string;
  description: string;
  featured: boolean;
  sortOrder: number;
  audioUrl: string | null;
  hasAudioPreview: boolean;
  mediaType?: "audio" | "video";
  videoUrl?: string | null;
  videoThumbnailUrl?: string | null;
  artist: string;
  artistId: string | null;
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
    const client = publicClient();
    const { data, error } = await client
      .from("tracks")
      .select(
        "id,title,category,category_id,publication_status,duration,description,featured,sort_order,audio_path,media_type,video_path,video_provider,video_uid,video_thumbnail_url,artist,artist_id,versions,youtube_url,lyrics,plays,price_sar,discount_price_sar,cover_image_url",
      )
      .eq("publication_status", "published")
      .order("sort_order")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`TRACKS_QUERY_FAILED: ${error.message}`);
    if (!data?.length) return [];
    // Never expose signed audio URLs in the catalogue payload. A short-lived URL is issued only when a visitor presses Play.
    return await Promise.all(data.map(async (t) => {
      const signedVideo = t.video_path ? await client.storage.from("track-videos").createSignedUrl(t.video_path, 3600) : null;
      return {
      id: t.id,
      title: t.title,
      category: t.category,
      categoryId: t.category_id,
      publicationStatus: t.publication_status,
      duration: t.duration,
      description: t.description,
      featured: t.featured,
      sortOrder: t.sort_order,
      artist: displayArtistName(t.artist),
      artistId: t.artist_id,
      versions: t.versions,
      youtubeUrl: t.youtube_url,
      lyrics: t.lyrics,
      plays: t.plays,
      priceSAR: t.price_sar === null ? null : Number(t.price_sar),
      discountPriceSAR: t.discount_price_sar === null ? null : Number(t.discount_price_sar),
      coverImageUrl: t.video_thumbnail_url ?? t.cover_image_url ?? "",
      audioUrl: null,
      hasAudioPreview: Boolean(t.audio_path),
      mediaType: t.media_type,
      videoUrl: signedVideo?.data?.signedUrl ?? null,
      videoThumbnailUrl: t.video_thumbnail_url,
    };
    }));
  } catch (error) {
    console.error("[Studio] Failed to load published tracks", error);
    throw error;
  }
}

export type PublicSiteContent = { contentKey: string; label: string; section: string; contentValue: string; sortOrder: number };
export async function loadSiteContent(): Promise<PublicSiteContent[]> {
  const { data, error } = await publicClient().from("site_content")
    .select("content_key,label,section,content_value,sort_order")
    .eq("is_public", true)
    .order("sort_order");
  if (error) {
    console.warn("[Studio] Editable site copy is unavailable; using built-in defaults.", error);
    return [];
  }
  return (data ?? []).map((item) => ({ contentKey: item.content_key, label: item.label, section: item.section, contentValue: item.content_value, sortOrder: item.sort_order }));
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
  mobileImageUrl?: string | null;
  previewTrackId: string | null;
  sortOrder: number;
};

export async function loadHeroSlides(): Promise<PublicHeroSlide[]> {
  const { data, error } = await publicClient()
    .from("hero_slides")
    .select("id,kicker,title,body,cta_label,cta_action,target_category_id,image_url,mobile_image_url,preview_track_id,sort_order")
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
    mobileImageUrl: slide.mobile_image_url,
    previewTrackId: slide.preview_track_id,
    sortOrder: slide.sort_order,
  }));
}


export type PublicShowcaseItem = {id:string;kind:"artist"|"occasion";name:string;slug:string;description:string;imageUrl:string;searchTerm:string;trackId:string|null;sortOrder:number};
export async function loadShowcaseItems(kind:"artist"|"occasion"):Promise<PublicShowcaseItem[]>{
 const {data,error}=await publicClient().from("showcase_items").select("id,kind,name,slug,description,image_url,search_term,track_id,sort_order").eq("kind",kind).eq("is_active",true).order("sort_order").order("name");
 if(error)throw new Error("SHOWCASE_QUERY_FAILED");
 return (data??[]).map(item=>({id:item.id,kind:item.kind as "artist"|"occasion",name:item.name,slug:item.slug,description:item.description,imageUrl:item.image_url,searchTerm:item.search_term,trackId:item.track_id,sortOrder:item.sort_order}));
}
