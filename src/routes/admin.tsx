import { createFileRoute } from "@tanstack/react-router";
import AdminDashboard from "@/components/AdminDashboard";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | استوديو ليل الأمسيات" },
      { name: "description", content: "إدارة مكتبة استوديو ليل الأمسيات والطلبات وآراء العملاء." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#171719" },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  return <AdminDashboard />;
}
