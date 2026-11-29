import { createFileRoute } from "@tanstack/react-router";
import StudioLayl from "@/components/StudioLayl";

const CATEGORY_BY_SLUG: Record<string, string> = {
  "zafat-arayes": "زفات عرايس",
  "zafat-masar": "زفات مسار",
  sheilat: "شيلات",
};

export const Route = createFileRoute("/category/$slug")({
  head: ({ params }) => {
    const category = CATEGORY_BY_SLUG[params.slug] ?? "الأعمال";
    return {
      meta: [
        { title: `${category} | استوديو ليال` },
        { name: "description", content: `تصفح ${category} واستمع إلى الأعمال المتاحة من استوديو ليال.` },
        { name: "robots", content: "index, follow" },
      ],
    };
  },
  component: CategoryRoute,
});

function CategoryRoute() {
  const { slug } = Route.useParams();
  const category = CATEGORY_BY_SLUG[slug];
  if (!category) {
    return (
      <main className="min-h-screen bg-background p-8 text-center text-foreground">
        <h1 className="text-2xl font-bold">القسم غير موجود</h1>
        <a className="mt-4 inline-block underline" href="/">العودة للرئيسية</a>
      </main>
    );
  }
  return <StudioLayl initialCategory={category} />;
}
