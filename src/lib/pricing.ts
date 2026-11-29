export function getActiveTrackPrice(
  regularPrice: number | null,
  discountPrice: number | null,
): number | null {
  if (
    regularPrice !== null &&
    discountPrice !== null &&
    Number.isFinite(discountPrice) &&
    discountPrice >= 0 &&
    discountPrice < regularPrice
  ) {
    return discountPrice;
  }
  return regularPrice;
}

export function getTrackDiscountPercent(
  regularPrice: number | null,
  discountPrice: number | null,
): number {
  if (
    regularPrice === null ||
    regularPrice <= 0 ||
    discountPrice === null ||
    discountPrice < 0 ||
    discountPrice >= regularPrice
  ) {
    return 0;
  }
  return Math.round(((regularPrice - discountPrice) / regularPrice) * 100);
}
