export type ExternalVideoProvider = "youtube" | "instagram" | "tiktok";
export type ExternalVideoEmbed = {
  title: string;
  url: string;
  embedUrl: string;
  videoId: string;
  isVertical: boolean;
  provider: ExternalVideoProvider;
};

export function parseExternalVideoLinks(rawValue: string | null | undefined): ExternalVideoEmbed[] {
  if (!rawValue) return [];
  return rawValue.split(/[\n\r]+/).map((line, index) => {
    const parts = line.split("|");
    const url = (parts.length > 1 ? parts.slice(1).join("|") : parts[0] ?? "").trim();
    const title = (parts.length > 1 ? (parts[0] ?? "") : "").trim() || ["النسخة الأصلية", "بدون موسيقى", "نسخة إضافية"][index] || ("فيديو " + (index + 1));
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") return null;
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
      if (["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) {
        let videoId = "";
        if (host === "youtu.be") videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
        else if (parsed.pathname === "/watch") videoId = parsed.searchParams.get("v") ?? "";
        else videoId = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/)?.[1] ?? "";
        if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
        return { title, url, videoId, provider: "youtube" as const, isVertical: parsed.pathname.startsWith("/shorts/") || /عمودي|vertical/i.test(title), embedUrl: "https://www.youtube-nocookie.com/embed/" + videoId + "?autoplay=1&rel=0&playsinline=1" };
      }
      if (host === "instagram.com") {
        const match = parsed.pathname.match(/^\/(p|reel|tv)\/([A-Za-z0-9_-]+)\/?$/);
        if (!match?.[1] || !match[2]) return null;
        return { title, url, videoId: match[2], provider: "instagram" as const, isVertical: match[1] === "reel", embedUrl: "https://www.instagram.com/" + match[1] + "/" + match[2] + "/embed" };
      }
      if (host === "tiktok.com") {
        const videoId = parsed.pathname.match(/\/(?:@[^/]+\/)?video\/(\d+)/)?.[1];
        if (!videoId) return null;
        return { title, url, videoId, provider: "tiktok" as const, isVertical: true, embedUrl: "https://www.tiktok.com/embed/v2/" + videoId };
      }
      return null;
    } catch { return null; }
  }).filter((item): item is ExternalVideoEmbed => Boolean(item));
}

export function isSupportedExternalVideoLinks(value: string): boolean {
  const lines = value.split(/[\n\r]+/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return true;
  return lines.every((line) => {
    const parsed = parseExternalVideoLinks(line);
    return parsed.length === 1;
  });
}
