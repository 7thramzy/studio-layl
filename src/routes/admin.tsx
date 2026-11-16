import { createFileRoute } from "@tanstack/react-router";
import AdminDashboard from "@/components/AdminDashboard";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | Studio Layl" },
      { name: "description", content: "إدارة مكتبة Studio Layl والطلبات وآراء العملاء." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#0b0b0d" },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  return <AdminDashboard />;
}
