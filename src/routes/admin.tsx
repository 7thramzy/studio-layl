import { createFileRoute } from "@tanstack/react-router";
import AdminDashboard from "@/components/AdminDashboard";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | زفات ليل الامسيات" },
      { name: "description", content: "إدارة مكتبة زفات ليل الامسيات والطلبات وآراء العملاء." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#171719" },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  return <AdminDashboard />;
}
