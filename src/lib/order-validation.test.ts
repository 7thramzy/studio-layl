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
});
