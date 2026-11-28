import { scryptSync, timingSafeEqual } from "node:crypto";

/** Parse a cookie by its exact name and fail closed on malformed percent-encoding. */
export function readCookieValue(rawCookie: string, name: string): string | null {
  for (const part of rawCookie.split(";")) {
    const entry = part.trim();
    const separator = entry.indexOf("=");
    if (separator < 0 || entry.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(entry.slice(separator + 1));
    } catch {
      return null;
    }
  }
  return null;
}

/** Verify the stored scrypt format while bounding parameters before doing expensive work. */
export function verifyPasswordHash(password: string, encoded: string): boolean {
  const parts = encoded.split("$");
  if (parts.length !== 6) return false;
  const [algorithm, costText, rText, pText, salt, expected] = parts;
  if (algorithm !== "scrypt" || !costText || !rText || !pText || !salt || !expected) return false;

  const cost = Number(costText);
  const r = Number(rText);
  const p = Number(pText);
  if (
    !Number.isSafeInteger(cost) ||
    cost < 4096 ||
    cost > 16384 ||
    (cost & (cost - 1)) !== 0 ||
    !Number.isSafeInteger(r) ||
    r < 1 ||
    r > 8 ||
    !Number.isSafeInteger(p) ||
    p < 1 ||
    p > 2 ||
    !/^[a-f0-9]{32,128}$/i.test(salt) ||
    !/^[a-f0-9]{128}$/i.test(expected)
  ) {
    return false;
  }

  try {
    const actual = scryptSync(password, salt, 64, {
      N: cost,
      r,
      p,
      maxmem: 64 * 1024 * 1024,
    });
    const expectedBuffer = Buffer.from(expected, "hex");
    return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
  } catch {
    return false;
  }
}
