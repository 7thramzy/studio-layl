import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { orderInputSchema } from "./order-validation";
import { loadTracks, loadTestimonials, loadCategories, loadHeroSlides, loadShowcaseItems, loadSiteContent } from "./studio.server";

export const listTracks = createServerFn({ method: "GET" }).handler(async () => loadTracks());

export const listSiteContent = createServerFn({ method: "GET" }).handler(async () => loadSiteContent());
export const listTestimonials = createServerFn({ method: "GET" }).handler(async () => loadTestimonials());
export const listCategories = createServerFn({ method: "GET" }).handler(async () => loadCategories());
export const listHeroSlides = createServerFn({ method: "GET" }).handler(async () => loadHeroSlides());

const words = (value: string) =>
  value
    .toLocaleLowerCase("ar")
    .split(/[\s،؛,.!?]+/)
    .filter((word) => word.length > 2);

const localReason = (mood: string, trackText: string) => {
  const requested = new Set(words(mood));
  const matched = words(trackText).filter((word) => requested.has(word));
  return matched.length
    ? `يلتقي هذا العمل مع وصفك في ${matched.slice(0, 2).join(" و")}.`
    : "إحساسه قريب من الأجواء التي وصفتها، ويستحق أن يكون ضمن اختياراتك.";
};

export const recommendTracks = createServerFn({ method: "POST" })
  .inputValidator((input: { mood: string }) => {
    const mood = String(input?.mood ?? "").trim();
    if (mood.length < 3 || mood.length > 500) throw new Error("Invalid mood");
    return { mood };
  })
  .handler(async ({ data }) => {
    const tracks = await loadTracks();
    const requested = new Set(words(data.mood));
    const ranked = tracks
      .map((track) => {
        const text = `${track.title} ${track.category} ${track.artist} ${track.description}`;
        const score = words(text).reduce((total, word) => total + (requested.has(word) ? 1 : 0), 0);
        return { track, score };
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          Number(b.track.featured) - Number(a.track.featured) ||
          b.track.plays - a.track.plays,
      )
      .slice(0, 3);

    return {
      message: ranked.some((item) => item.score > 0)
        ? "اخترنا لك أعمالًا قريبة من الإحساس الذي وصفته."
        : "هذه اختياراتنا الأقرب من مكتبة الاستوديو.",
      picks: ranked.map(({ track }) => ({
        id: track.id,
        reason: localReason(
          data.mood,
          `${track.title} ${track.category} ${track.artist} ${track.description}`,
        ),
      })),
      error: null,
    };
  });

export const submitOrder = createServerFn({ method: "POST" })
  .inputValidator(orderInputSchema)
  .handler(async ({ data }) => {
    if (data.website.trim()) throw new Error("تعذر إرسال الطلب");
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { createHash } = await import("node:crypto");
    const forwarded = getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim();
    const clientIp = forwarded || getRequestHeader("x-real-ip")?.trim();
    if (!clientIp) throw new Error("تعذر التحقق من مصدر الطلب. حاول مرة أخرى.");
    const ipHash = createHash("sha256").update(clientIp).digest("hex");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: allowed, error: rateError } = await supabaseAdmin.rpc("consume_order_rate_limit", {
      p_ip_hash: ipHash,
      p_limit: 8,
    });
    if (rateError || !allowed) throw new Error("وصلت إلى الحد المؤقت للطلبات. حاول بعد قليل.");
    let items: { trackId: string; title: string; category: string; quantity: number; unitPrice: number; lineTotal: number }[] = [];
    let totalAmount = 0;
    if (data.items.length) {
      const ids = [...new Set(data.items.map((item) => item.trackId))];
      const { data: tracks, error: tracksError } = await supabaseAdmin
      .from("tracks")
        .select("id,title,category,price_sar,discount_price_sar,publication_status")
        .in("id", ids)
        .eq("publication_status", "published");
      if (tracksError || !tracks || tracks.length !== ids.length) throw new Error("أحد الأعمال المختارة لم يعد متاحًا");
      const byId = new Map(tracks.map((track) => [track.id, track]));
      items = data.items.map((item) => {
        const track = byId.get(item.trackId);
        if (!track || track.price_sar === null) throw new Error("يرجى التواصل لتحديد سعر أحد الأعمال المختارة");
        const unitPrice = track.discount_price_sar === null ? Number(track.price_sar) : Number(track.discount_price_sar);
        const lineTotal = unitPrice * item.quantity;
        totalAmount += lineTotal;
        return { trackId: track.id, title: track.title, category: track.category, quantity: item.quantity, unitPrice, lineTotal };
      });
    }
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .insert({
        name: data.name,
        bride_name: data.brideName,
        groom_name: data.groomName,
        country: data.country,
        execution_mode: data.executionMode,
        work_type: data.items.length ? "طلب متعدد" : data.workType,
        occasion: data.occasion,
        event_date: data.eventDate || null,
        details: data.details,
        version: data.version,
        addons: data.addons,
        reference: data.reference,
        phone: data.phone,
        items,
        total_amount: totalAmount,
        status: "new",
      })
      .select("order_number")
      .single();
    if (error || !order) {
      console.error("[Studio] Order save failed", error);
      throw new Error("تعذر حفظ الطلب الآن");
    }
    return { orderNumber: order.order_number, items, totalAmount };
  });

export const incrementTrackPlay = createServerFn({ method: "POST" })
  .inputValidator(z.object({ trackId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("increment_plays", { track_id: data.trackId });
    if (error) throw new Error("تعذر تحديث إحصائية التشغيل");
    return { ok: true };
  });

export const refreshTrackAudio = createServerFn({ method: "POST" })
  .inputValidator(z.object({ trackId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { createHash } = await import("node:crypto");
    const ip = getRequestHeader("x-real-ip")?.trim() || getRequestHeader("x-forwarded-for")?.split(",").at(-1)?.trim();
    if (!ip) throw new Error("AUDIO_PREVIEW_UNAVAILABLE");
    const keyHash = createHash("sha256").update(ip + "|" + data.trackId).digest("hex");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: allowed, error: limitError } = await supabaseAdmin.rpc("consume_audio_preview_limit", { p_key_hash:keyHash, p_limit:20 });
    if (limitError || !allowed) throw new Error("AUDIO_PREVIEW_LIMITED");
    const { data: track, error: trackError } = await supabaseAdmin
      .from("tracks")
      .select("audio_path,publication_status,media_type")
      .eq("id", data.trackId)
      .maybeSingle();
    if (trackError || !track || track.publication_status !== "published" || track.media_type !== "audio" || !track.audio_path) {
      throw new Error("AUDIO_NOT_AVAILABLE");
    }
    const { data: signed, error } = await supabaseAdmin.storage.from("track-audio").createSignedUrl(track.audio_path, 15 * 60);
    if (error || !signed?.signedUrl) throw new Error("AUDIO_NOT_AVAILABLE");
    return { audioUrl:signed.signedUrl, expiresIn:900 };
  });

export const listShowcaseItems = createServerFn({method:"GET"}).inputValidator(z.object({kind:z.enum(["artist","occasion"])})).handler(async({data})=>loadShowcaseItems(data.kind));
