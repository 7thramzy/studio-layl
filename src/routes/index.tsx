import { createFileRoute } from "@tanstack/react-router";
import StudioLayl from "@/components/StudioLayl";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://studio-layl-bqwshlvei-ramzys-projects-90515bbd.vercel.app/" }],
    meta: [
      { title: "استوديو ليال | زفات وشيلات الخليج والسعودية" },
      { name: "description", content: "استوديو ليال — زفات وشيلات بتفاصيل تصنع لحظتكم." },
      { property: "og:title", content: "استوديو ليال | زفات وشيلات الخليج والسعودية" },
      { property: "og:description", content: "استوديو ليال — زفات وشيلات بتفاصيل تصنع لحظتكم." },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_SA" },
      { property: "og:url", content: "https://studio-layl-bqwshlvei-ramzys-projects-90515bbd.vercel.app/" },
      { property: "og:site_name", content: "استوديو ليال" },
      { property: "og:image", content: "https://studio-layl-bqwshlvei-ramzys-projects-90515bbd.vercel.app/logo.webp" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://studio-layl-bqwshlvei-ramzys-projects-90515bbd.vercel.app/logo.webp" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "theme-color", content: "#0b0b0d" },
    ],
  }),
  component: Index,
});

function Index() {
  return <StudioLayl />;
}
