import { describe, expect, it } from "vitest";
import { getActiveTrackPrice, getTrackDiscountPercent } from "./pricing";

describe("track pricing", () => {
  it("uses the regular price when no discount is configured", () => {
    expect(getActiveTrackPrice(350, null)).toBe(350);
  });

  it("uses the discounted price when it is valid", () => {
    expect(getActiveTrackPrice(350, 280)).toBe(280);
  });

  it("does not apply an invalid discount", () => {
    expect(getActiveTrackPrice(350, 350)).toBe(350);
    expect(getActiveTrackPrice(350, 400)).toBe(350);
    expect(getActiveTrackPrice(null, 100)).toBeNull();
  });

  it("calculates the displayed discount percentage", () => {
    expect(getTrackDiscountPercent(350, 280)).toBe(20);
    expect(getTrackDiscountPercent(350, null)).toBe(0);
    expect(getTrackDiscountPercent(0, 0)).toBe(0);
  });
});
