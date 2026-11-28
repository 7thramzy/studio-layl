import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { loadTracks } from "./studio.server";

export const listTracks = createServerFn({ method: "GET" }).handler(async () => loadTracks());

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

const orderInput = z.object({
  name: z.string().trim().min(1).max(80),
  workType: z.string().trim().min(1).max(80),
  occasion: z.string().max(160).default(""),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  details: z.string().max(1500).default(""),
  version: z.string().max(80).default(""),
  addons: z.array(z.string().max(100)).max(20).default([]),
  reference: z.string().max(200).default(""),
  phone: z.string().max(30).default(""),
});

export const submitOrder = createServerFn({ method: "POST" })
  .inputValidator(orderInput)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .insert({
        name: data.name,
        work_type: data.workType,
        occasion: data.occasion,
        event_date: data.eventDate || null,
        details: data.details,
        version: data.version,
        addons: data.addons,
        reference: data.reference,
        phone: data.phone,
        status: "new",
      })
      .select("order_number")
      .single();
    if (error || !order) {
      console.error("[Studio] Order save failed", error);
      throw new Error("تعذر حفظ الطلب الآن");
    }
    return { orderNumber: order.order_number };
  });

export const incrementTrackPlay = createServerFn({ method: "POST" })
  .inputValidator(z.object({ trackId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("increment_plays", { track_id: data.trackId });
    if (error) throw new Error("تعذر تحديث إحصائية التشغيل");
    return { ok: true };
  });
