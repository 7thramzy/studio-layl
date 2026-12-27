import { createFileRoute } from "@tanstack/react-router";
import StudioLayl from "@/components/StudioLayl";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://studio-layl.vercel.app/" }],
    meta: [
      { title: "استوديو ليل الأمسيات | زفات وشيلات" },
      { name: "description", content: "زفات ليل الامسيات أكبر منصة متخصصة في زفات خليجية وزفات الزواج مخصصة بالأسماء في السعودية 🇸🇦 - تنفيذ سريع - جودة عالية - نصمم زفة خاصة بالاسماء وتفاصيلكم لتجربة فريدة" },
      { property: "og:title", content: "استوديو ليل الامسيات زفات و شيلات" },
      { property: "og:description", content: "زفات ليل الامسيات أكبر منصة متخصصة في زفات خليجية وزفات الزواج مخصصة بالأسماء في السعودية 🇸🇦 - تنفيذ سريع - جودة عالية - نصمم زفة خاصة بالاسماء وتفاصيلكم لتجربة فريدة" },
      { name: "twitter:title", content: "استوديو ليل الامسيات زفات و شيلات" },
      { name: "twitter:description", content: "زفات ليل الامسيات أكبر منصة متخصصة في زفات خليجية وزفات الزواج مخصصة بالأسماء في السعودية 🇸🇦 - تنفيذ سريع - جودة عالية - نصمم زفة خاصة بالاسماء وتفاصيلكم لتجربة فريدة" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_SA" },
      { property: "og:url", content: "https://studio-layl.vercel.app/" },
      { property: "og:site_name", content: "استوديو ليل الأمسيات" },
      { property: "og:image", content: "https://studio-layl.vercel.app/logo.webp" },
      { property: "og:image:alt", content: "شعار استوديو ليل الأمسيات" },
      { property: "og:image:type", content: "image/webp" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://studio-layl.vercel.app/logo.webp" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "theme-color", content: "#c5a46d" },
    ],
  }),
  component: Index,
});

function Index() {
  return <StudioLayl />;
}
