import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import StudioLayl from "@/components/StudioLayl";
import { listCategories } from "@/lib/studio.functions";
export const Route=createFileRoute("/category/$slug")({
 head:()=>({meta:[{title:"التصنيفات | استوديو ليل الأمسيات"},{name:"description",content:"تصفح التصنيفات واستمع إلى الأعمال المتاحة من استوديو ليل الأمسيات."},{name:"robots",content:"index, follow"}]}),
 component:CategoryRoute,
});
function CategoryRoute(){
 const {slug}=Route.useParams();
 const {data:categories=[],isLoading}=useQuery({queryKey:["categories"],queryFn:()=>listCategories()});
 const category=categories.find(item=>item.slug===slug);
 if(isLoading)return <main className="min-h-screen p-8 text-center">جارٍ تحميل التصنيف...</main>;
 if(!category)return <main className="min-h-screen bg-background p-8 text-center text-foreground"><h1 className="text-2xl font-bold">القسم غير موجود أو لم يعد منشورًا</h1><a className="mt-4 inline-block underline" href="/">العودة للرئيسية</a></main>;
 return <StudioLayl initialCategory={category.name}/>;
}
