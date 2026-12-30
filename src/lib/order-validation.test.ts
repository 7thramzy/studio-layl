import { describe, expect, it } from "vitest";
import { orderInputSchema } from "./order-validation";

const validOrder = {
  name: "سارة",
  brideName: "سارة",
  groomName: "محمد",
  country: "السعودية",
  executionMode: "تنفيذ حسب الطلب",
  workType: "زفة",
  occasion: "زفاف",
  eventDate: "2027-03-18",
  details: "زفة دخول",
  version: "إيقاع ودف",
  addons: ["كتابة قصيدة خاصة"],
  reference: "ليلة عمر",
  phone: "+966501234567",
  website: "",
};

describe("orderInputSchema", () => {
  it("accepts a valid order and applies safe defaults", () => {
    const result = orderInputSchema.parse({ name: "سارة", brideName: "سارة", groomName: "محمد", country: "السعودية", executionMode: "تنفيذ حسب الطلب", workType: "زفة" });
    expect(result.occasion).toBe("");
    expect(result.addons).toEqual([]);
    expect(result.website).toBe("");
  });

  it("accepts a complete valid order", () => {
    expect(orderInputSchema.safeParse(validOrder).success).toBe(true);
  });

  it("rejects impossible calendar dates", () => {
    expect(orderInputSchema.safeParse({ ...validOrder, eventDate: "2027-02-30" }).success).toBe(false);
  });

  it("rejects unsupported work types", () => {
    expect(orderInputSchema.safeParse({ ...validOrder, workType: "دفع إلكتروني" }).success).toBe(false);
  });

  it("rejects invalid phone characters", () => {
    expect(orderInputSchema.safeParse({ ...validOrder, phone: "050abc" }).success).toBe(false);
  });

  it("rejects an empty name", () => {
    expect(orderInputSchema.safeParse({ ...validOrder, name: "  " }).success).toBe(false);
  });

  it("accepts multiple priced catalogue items with bounded quantities", () => {
    const result = orderInputSchema.safeParse({
      ...validOrder,
      items: [
        { trackId: "5bcb4d46-82f2-47b8-80ab-3b28512ec556", quantity: 2 },
        { trackId: "ee9641e8-9eb3-411d-bbbd-b45415c276d1", quantity: 1 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid cart identifiers and quantities", () => {
    expect(orderInputSchema.safeParse({ ...validOrder, items: [{ trackId: "not-a-uuid", quantity: 1 }] }).success).toBe(false);
    expect(orderInputSchema.safeParse({ ...validOrder, items: [{ trackId: "5bcb4d46-82f2-47b8-80ab-3b28512ec556", quantity: 0 }] }).success).toBe(false);
    expect(orderInputSchema.safeParse({ ...validOrder, items: [{ trackId: "5bcb4d46-82f2-47b8-80ab-3b28512ec556", quantity: 21 }] }).success).toBe(false);
  });

  it("rejects a cart with more than twenty lines", () => {
    const items = Array.from({ length: 21 }, (_, index) => ({
      trackId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      quantity: 1,
    }));
    expect(orderInputSchema.safeParse({ ...validOrder, items }).success).toBe(false);
  });

  it("rejects combined order details above the storage limit", () => {
    expect(orderInputSchema.safeParse({ ...validOrder, details: "x".repeat(1501) }).success).toBe(false);
  });
});
