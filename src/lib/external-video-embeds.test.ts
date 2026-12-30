import { describe, expect, it } from "vitest";
import { isSupportedExternalVideoLinks, parseExternalVideoLinks } from "./external-video-embeds";

describe("external video embeds", () => {
  it("parses YouTube watch and short links", () => {
    const items = parseExternalVideoLinks("الأصلية | https://youtu.be/abcdefghijk\nنسخة | https://www.youtube.com/watch?v=12345678901");
    expect(items.map((item) => item.provider)).toEqual(["youtube", "youtube"]);
    expect(items[0]?.embedUrl).toContain("/embed/abcdefghijk");
  });

  it("parses public Instagram posts and Reels", () => {
    const items = parseExternalVideoLinks("https://www.instagram.com/reel/C8Abc_123/");
    expect(items[0]?.provider).toBe("instagram");
    expect(items[0]?.embedUrl).toBe("https://www.instagram.com/reel/C8Abc_123/embed");
    expect(items[0]?.isVertical).toBe(true);
  });

  it("parses full TikTok video URLs", () => {
    const items = parseExternalVideoLinks("https://www.tiktok.com/@creator/video/7351234567890123456");
    expect(items[0]?.provider).toBe("tiktok");
    expect(items[0]?.embedUrl).toBe("https://www.tiktok.com/embed/v2/7351234567890123456");
  });

  it("rejects profile, channel, shortened and unsupported links", () => {
    expect(parseExternalVideoLinks("https://www.instagram.com/studio/")).toHaveLength(0);
    expect(parseExternalVideoLinks("https://www.tiktok.com/@creator")).toHaveLength(0);
    expect(parseExternalVideoLinks("https://vm.tiktok.com/abc123/")).toHaveLength(0);
    expect(parseExternalVideoLinks("https://example.com/video")).toHaveLength(0);
    expect(parseExternalVideoLinks("http://www.instagram.com/reel/C8Abc_123/")).toHaveLength(0);
  });

  it("validates each non-empty line and supports optional labels", () => {
    expect(isSupportedExternalVideoLinks("Reel | https://instagram.com/reel/C8Abc_123/")).toBe(true);
    expect(isSupportedExternalVideoLinks("https://www.tiktok.com/@creator/video/7351234567890123456\nhttps://youtu.be/abcdefghijk")).toBe(true);
    expect(isSupportedExternalVideoLinks("https://instagram.com/studio/")).toBe(false);
    expect(isSupportedExternalVideoLinks("")).toBe(true);
  });
});
