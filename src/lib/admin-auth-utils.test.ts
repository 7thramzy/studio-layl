import { scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { readCookieValue, verifyPasswordHash } from "./admin-auth-utils";

describe("admin authentication utilities", () => {
  it("matches cookies by exact name", () => {
    expect(readCookieValue("other=1; layl_admin_session=abc%2F123", "layl_admin_session")).toBe("abc/123");
    expect(readCookieValue("layl_admin_session_extra=wrong", "layl_admin_session")).toBeNull();
  });

  it("fails closed for malformed cookie encoding", () => {
    expect(readCookieValue("layl_admin_session=%E0%A4%A", "layl_admin_session")).toBeNull();
  });

  it("verifies the existing scrypt hash format", () => {
    const password = "test-password-for-unit-test";
    const salt = "188a3efb6ae161a026ed366e14d75427";
    const hash = scryptSync(password, salt, 64, { N: 4096, r: 8, p: 1 }).toString("hex");
    expect(verifyPasswordHash(password, `scrypt$4096$8$1$${salt}$${hash}`)).toBe(true);
    expect(verifyPasswordHash("incorrect", `scrypt$4096$8$1$${salt}$${hash}`)).toBe(false);
  });

  it("rejects unsafe or malformed scrypt parameters before hashing", () => {
    expect(verifyPasswordHash("x", "scrypt$1073741824$8$1$abc$abc")).toBe(false);
    expect(verifyPasswordHash("x", "scrypt$16384$999999$1$abc$abc")).toBe(false);
    expect(verifyPasswordHash("x", "bcrypt$4096$8$1$188a3efb6ae161a026ed366e14d75427$" + "a".repeat(128))).toBe(false);
  });
});
