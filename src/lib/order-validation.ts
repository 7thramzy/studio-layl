import { z } from "zod";

const eventDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year = 0, month = 0, day = 0] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "تاريخ المناسبة غير صحيح");

export const orderInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  brideName: z.string().trim().min(1).max(80),
  groomName: z.string().trim().min(1).max(80),
  country: z.string().trim().min(1).max(80),
  executionMode: z.enum(["تنفيذ حسب الطلب", "جاهز مع تخصيص", "استشارة قبل التنفيذ"]),
  workType: z.enum(["زفة", "زفة كورال", "زفة موسيقية", "زفة بدون موسيقى", "معزوفة ناي وعود", "شيلة", "إهداء صوتي", "موسيقى خاصة", "طلب متعدد"]),
  occasion: z.string().trim().max(160).default(""),
  eventDate: eventDateSchema.nullable().optional(),
  details: z.string().trim().max(1500).default(""),
  version: z.string().trim().max(80).default(""),
  addons: z.array(z.string().trim().max(100)).max(20).default([]),
  reference: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(30).regex(/^[+0-9()\-\s]*$/).default(""),
  website: z.string().max(200).default(""),
  items: z.array(z.object({ trackId: z.string().uuid(), quantity: z.number().int().min(1).max(20) })).max(20).default([]),
});
