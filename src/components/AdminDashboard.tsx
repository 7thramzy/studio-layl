import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpLeft,
  Copy,
  Eye,
  MoreHorizontal,
  BarChart3,
  CheckCircle2,
  ChevronUp,
  ChevronDown,
  Download,
  FileAudio,
  FileVideo,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Menu,
  X,
  Plus,
  Pencil,
  PanelsTopLeft,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import type { AdminSession } from "@/lib/admin-auth.server";
import { adminLogin, adminLogout, adminSession } from "@/lib/admin-auth.functions";
import {
  adminListCategories,
  adminListTracks,
  adminListShowcaseItems,
  adminListHeroSlides,
  adminAddHeroSlide,
  adminUpdateHeroSlide,
  adminDeleteHeroSlide,
  adminAddCategory,
  adminUpdateCategory,
  adminDeleteCategory,
  adminAddReview,
  adminAddTrack,
  adminUpdateTrack,
  adminCreateTrackUpload,
  adminAttachTrackAudio,
  adminCreateTrackVideoUpload,
  adminAttachTrackVideo,
  adminCleanupUnattachedTrackVideo,
  adminDeleteOrder,
  adminArchiveOrder,
  adminListOrderHistory,
  adminDeleteReview,
  adminDeleteTrack,
  adminListOrders,
  adminListReviews,
  adminUpdateReviewStatus,
  adminUpdateOrder,
  adminUpdateOrderNotes,
  adminUploadImage,
  adminListImageAssets,
  adminDeleteImageAsset,
  adminListSiteContent,
  adminAddSiteContent,
  adminUpdateSiteContent,
  adminDeleteSiteContent,
  adminMoveTrack,
  adminMoveCategory,
  adminMoveHeroSlide,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { PublicTrack } from "@/lib/studio.server";
import { getTrackDiscountPercent } from "@/lib/pricing";
import { compressVideo } from "@/lib/video-compression";
import { parseExternalVideoLinks } from "@/lib/external-video-embeds";
import AdminUsersPanel from "@/components/AdminUsersPanel";
import ShowcaseAdmin from "@/components/ShowcaseAdmin";
import AdminHelpAssistant from "@/components/AdminHelpAssistant";
import { AdminEmptyState, AdminSkeleton, KpiCard, OrderDetailDrawer, StatusBadge } from "@/components/admin/AdminPrimitives";
import { AdminDataTable } from "@/components/admin/AdminDataTable";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Track = PublicTrack;
type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
type Tab = "overview" | "tracks" | "categories" | "artists" | "occasions" | "hero" | "media" | "content" | "orders" | "reviews" | "users";

type OrderStatus = "new" | "contacted" | "in_progress" | "awaiting_review" | "revision_requested" | "ready" | "delivered" | "cancelled";
const STATUS: Record<OrderStatus, string> = {
  new: "جديد",
  contacted: "تم التواصل",
  in_progress: "قيد التنفيذ",
  awaiting_review: "بانتظار المراجعة",
  revision_requested: "مطلوب تعديل",
  ready: "جاهز للتسليم",
  delivered: "تم التسليم",
  cancelled: "ملغي",
};

const statusLabel = (status: string) => STATUS[status as OrderStatus] ?? status;

const orderCodeOf = (details: string) =>
  details.match(/رقم الطلب:\s*(LAYL-[A-Z0-9-]+)/)?.[1] ?? "—";

const waNum = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? "966" + digits.slice(1) : digits;
};

const exportCsv = (rows: OrderRow[]) => {
  const q = (value: string) => { const first = [...value].find((char) => char.charCodeAt(0) > 32 && !/\s/.test(char)); const safe = first && "=+-@".includes(first) ? "'" + value : value; return `"${safe.replace(/"/g, '""')}"`; };
  const head = [
    "رقم الطلب",
    "التاريخ",
    "الاسم",
    "العروس",
    "المعرس",
    "الدولة",
    "طريقة التنفيذ",
    "الجوال",
    "النوع",
    "النسخة",
    "الإضافات",
    "المرجع",
    "تاريخ المناسبة",
    "التفاصيل",
    "الأعمال المختارة",
    "الإجمالي (ر.س)",
    "الحالة",
  ];
  const body = rows.map((order) =>
    [
      (order.order_number || (order.order_number || orderCodeOf(order.details))),
      order.created_at.slice(0, 10),
      order.name,
      order.bride_name,
      order.groom_name,
      order.country,
      order.execution_mode,
      order.phone,
      order.work_type,
      order.version,
      order.addons.join("، "),
      order.reference,
      order.event_date ?? "",
      order.details,
      Array.isArray(order.items) ? order.items.map((raw) => {
        const item = raw as { title?: string; quantity?: number; unitPrice?: number };
        return String(item.title ?? "") + " × " + String(item.quantity ?? 0) + " @ " + String(item.unitPrice ?? 0);
      }).join("؛ ") : "",
      String(order.total_amount ?? 0),
      statusLabel(order.status),
    ]
      .map(q)
      .join(","),
  );
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + [head.map(q).join(","), ...body].join("\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "studio-layl-orders.csv";
  anchor.click();
  URL.revokeObjectURL(url);
};

export default function AdminDashboard() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const queryClient = useQueryClient();

  const handleLogout = async (confirm = true) => {
    if (loggingOut) return;
    if (confirm && !window.confirm("هل تريد تسجيل الخروج من لوحة الإدارة؟")) return;
    setLoggingOut(true);
    try {
      await adminLogout();
    } catch {
      window.alert("تعذر تأكيد إبطال الجلسة على الخادم. سيتم إنهاء الجلسة في هذه الصفحة؛ أعد تسجيل الدخول للتحقق.");
    } finally {
      queryClient.clear();
      setSession(null);
      setLoggingOut(false);
    }
  };

  useEffect(() => {
    adminSession()
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <AdminLoading />;
  }
  if (!session) {
    return (
      <AdminShell>
        <AdminLogin onSuccess={setSession} />
      </AdminShell>
    );
  }
  if (!["admin", "editor", "viewer"].includes(session.role)) {
    return (
      <AdminShell>
        <div className="admin-access-denied">
          <ShieldCheck size={34} />
          <h1>لا تملك صلاحية الإدارة</h1>
          <p>هذه المساحة متاحة فقط للمستخدم صاحب دور admin.</p>
          <button
            className="admin-primary"
            onClick={() => void handleLogout()}
          >
            <LogOut size={16} /> تسجيل الخروج
          </button>
        </div>
      </AdminShell>
    );
  }
  return (
    <AdminWorkspace
      session={session}
      onLogout={handleLogout}
    />
  );
}

function AdminLoading() {
  return (
    <div className="admin-loading">
      <img src="/logo.webp" alt="استوديو ليل" />
      <span>جارٍ تجهيز مساحة الإدارة</span>
    </div>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-portal">
      <header className="admin-mobile-head">
        <a href="/" className="admin-brand">
          <img src="/logo.webp" alt="استوديو ليل" />
          <span>
            استوديو ليل <small>الإدارة</small>
          </span>
        </a>
        <a href="/" className="admin-back-link">
          العودة للموقع <ArrowUpLeft size={15} />
        </a>
      </header>
      <aside className="admin-sidebar">
        <a href="/" className="admin-brand">
          <img src="/logo.webp" alt="استوديو ليل" />
          <span>
            استوديو ليل <small>لوحة الإدارة</small>
          </span>
        </a>
        <div className="admin-sidebar-rule" />
        <div className="admin-side-caption">مساحة العمل</div>
        <div className="admin-side-static">
          <LayoutDashboard size={16} /> لوحة الإدارة
        </div>
        <div className="admin-sidebar-bottom">
          <a href="/" className="admin-back-link">
            <ArrowUpLeft size={15} /> العودة للموقع
          </a>
          <span className="admin-secure-note">
            <ShieldCheck size={14} /> اتصال محمي
          </span>
        </div>
      </aside>
      <main className="admin-auth-main">{children}</main>
    </div>
  );
}

function AdminLogin({ onSuccess }: { onSuccess: (session: AdminSession) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setMessage("");
    try {
      onSuccess(await adminLogin({ data: { username, password } }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      setMessage(
        reason === "ADMIN_CONFIGURATION_MISSING"
          ? "إعدادات الخادم ناقصة."
          : reason === "ADMIN_DATABASE_UNAVAILABLE"
            ? "تعذر الاتصال بقاعدة البيانات."
            : reason === "ADMIN_RATE_LIMITED"
              ? "محاولات الدخول كثيرة. انتظر 15 دقيقة ثم حاول مجددًا."
              : "اسم المستخدم أو كلمة المرور غير صحيحة.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-login-card">
      <div className="admin-login-mark">
        <ShieldCheck size={22} />
      </div>
      <div className="admin-kicker">مساحة خاصة · استوديو ليل</div>
      <h1>مرحبًا بك في لوحة الإدارة</h1>
      <p>أدر مكتبة الاستوديو والطلبات وآراء العملاء من مساحة واحدة هادئة وواضحة.</p>
      <div className="admin-login-form">
        <label>
          اسم المستخدم
          <input
            dir="ltr"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label>
          كلمة المرور
          <input
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submit();
            }}
          />
        </label>
      </div>
      <button
        className="admin-primary admin-login-submit"
        disabled={busy || username.length < 3 || password.length < 8}
        onClick={() => void submit()}
      >
        {busy ? "جارٍ التحقق..." : "دخول آمن"} <ArrowUpLeft size={17} />
      </button>
      {message && (
        <div className="admin-inline-error" role="alert">
          {message}
        </div>
      )}
      <small className="admin-login-foot">
        <ShieldCheck size={13} /> بيانات الدخول مشفرة ومحمية
      </small>
    </div>
  );
}

function AdminWorkspace({ session, onLogout }: { session: AdminSession; onLogout: (confirm?: boolean) => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileNavOpen(false); };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", closeOnEscape); document.body.style.overflow = ""; };
  }, [mobileNavOpen]);

  useEffect(() => {
    let idleTimer: number;
    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => onLogout(false), 30 * 60 * 1000);
    };
    const activityEvents: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "scroll"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetIdleTimer, { passive: true }));
    resetIdleTimer();
    return () => {
      window.clearTimeout(idleTimer);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetIdleTimer));
    };
  }, [onLogout]);
  const { data: tracks = [], isLoading: tracksLoading } = useQuery({
    queryKey: ["tracks"],
    queryFn: () => adminListTracks(),
  });
  const { data: categories = [], isLoading: categoriesLoading } = useQuery({queryKey:["categories"],queryFn:()=>adminListCategories()});
  const { data: heroSlides = [], isLoading: heroSlidesLoading } = useQuery({ queryKey: ["hero-slides-admin"], queryFn: () => adminListHeroSlides() });
  const { data: orders = [] } = useQuery({
    queryKey: ["orders"],
    queryFn: () => adminListOrders(),
  });
  const { data: reviews = [] } = useQuery({
    queryKey: ["testimonials"],
    queryFn: () => adminListReviews(),
  });
  const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
    { id: "tracks", label: "الأعمال الصوتية", icon: FileAudio, count: tracks.length },
    { id: "categories", label: "التصنيفات", icon: Settings2, count: categories.length },
    { id: "artists", label: "كبار الفنانين", icon: Users },
    { id: "occasions", label: "الزفات والمناسبات المتخصصة", icon: PanelsTopLeft },
    { id: "hero", label: "واجهة الموقع", icon: PanelsTopLeft, count: heroSlides.length },
    { id: "media", label: "مكتبة الوسائط", icon: FileVideo },
    { id: "content", label: "نصوص الموقع", icon: Settings2 },
    { id: "orders", label: "الطلبات", icon: MessageCircle, count: orders.length },
    { id: "reviews", label: "آراء العملاء", icon: Users, count: reviews.length },
    ...(session.role === "admin" ? [{ id: "users" as const, label: "حسابات الإدارة", icon: ShieldCheck }] : []),
  ];
  const totalPlays = tracks.reduce((total, track) => total + track.plays, 0);
  const newestOrder = orders[0];
  return (
    <div className="admin-workspace">
      {mobileNavOpen && (
        <div className="admin-mobile-drawer-layer">
          <button className="admin-mobile-drawer-scrim" aria-label="إغلاق قائمة التنقل" onClick={() => setMobileNavOpen(false)} />
          <nav className="admin-mobile-drawer" role="dialog" aria-modal="true" aria-label="أقسام لوحة الإدارة">
            <div className="admin-mobile-drawer-head">
              <strong>أقسام الإدارة</strong>
              <button type="button" onClick={() => setMobileNavOpen(false)} aria-label="إغلاق القائمة"><X size={21} /></button>
            </div>
            <div className="admin-mobile-drawer-links">
              {tabs.map(({ id, label, icon: Icon, count }) => (
                <button key={id} type="button" className={tab === id ? "admin-nav-item active" : "admin-nav-item"} onClick={() => { setTab(id); setMobileNavOpen(false); }}>
                  <Icon size={19} /><span>{label}</span>{count !== undefined && <b>{count}</b>}
                </button>
              ))}
            </div>
            <div className="admin-mobile-drawer-user">
              <div><strong>{session.username}</strong><small>{session.role === "admin" ? "مدير النظام" : session.role === "editor" ? "محرر المحتوى" : "مشاهدة فقط"}</small></div>
              <button type="button" onClick={() => { setMobileNavOpen(false); onLogout(); }}><LogOut size={17} /> تسجيل الخروج</button>
            </div>
          </nav>
        </div>
      )}
      <aside className="admin-workspace-nav">
        <div className="admin-workspace-nav-top">
          <div className="admin-side-caption">التنقل</div>
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              className={tab === id ? "admin-nav-item active" : "admin-nav-item"}
              onClick={() => setTab(id)}
            >
              <Icon size={17} />
              <span>{label}</span>
              {count !== undefined && <b>{count}</b>}
            </button>
          ))}
        </div>
        <div className="admin-workspace-user">
          <div className="admin-avatar">{session.username.slice(0, 1).toUpperCase()}</div>
          <div>
            <strong>{session.username}</strong>
            <small>{session.role === "admin" ? "مدير النظام" : session.role === "editor" ? "محرر المحتوى" : "مشاهدة فقط"}</small>
          </div>
          <button className="admin-secondary admin-logout-button" onClick={() => onLogout()} aria-label="تسجيل الخروج" title="تسجيل الخروج">
            <LogOut size={15} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>
      <section className="admin-content">
        <header className="admin-topbar">
          <div>
            <span className="admin-kicker">استوديو ليل / الإدارة</span>
            <h1>{tabs.find((item) => item.id === tab)?.label}</h1>
          </div>
          <button type="button" className="admin-mobile-menu-trigger" onClick={() => setMobileNavOpen(true)} aria-label="فتح قائمة أقسام الإدارة" aria-expanded={mobileNavOpen}>
            <Menu size={20} /><span>القائمة</span>
          </button>
          <div className="admin-topbar-actions">
            <button type="button" className="admin-mobile-logout" onClick={() => onLogout()} disabled={false}>
              <LogOut size={16} /> <span>خروج</span>
            </button>
            <span className="admin-live">
              <i /> لوحة الإدارة
            </span>
            <a href="/" aria-label="فتح الموقع">
              <ArrowUpLeft size={17} />
            </a>
          </div>
        </header>
        <div className="admin-content-inner">
          {tab === "overview" && (
            <Overview
              tracks={tracks}
              orders={orders}
              reviews={reviews}
              totalPlays={totalPlays}
              newestOrder={newestOrder}
              onOpen={setTab}
            />
          )}
          {tab === "tracks" && <TracksAdmin tracks={tracks} categories={categories} loading={tracksLoading} readOnly={session.role === "viewer"} />}
          {tab === "categories" && <CategoriesAdmin categories={categories} tracks={tracks} loading={categoriesLoading} readOnly={session.role === "viewer"} canDelete={session.role === "admin"} />}
          {tab === "artists" && <ShowcaseAdmin kind="artist" readOnly={session.role === "viewer"} canDelete={session.role === "admin"} ImageField={ImageUploadField} />}
          {tab === "occasions" && <ShowcaseAdmin kind="occasion" readOnly={session.role === "viewer"} canDelete={session.role === "admin"} ImageField={ImageUploadField} tracks={tracks.filter((track) => track.publicationStatus === "published")} />}
          {tab === "hero" && <HeroSlidesAdmin slides={heroSlides} categories={categories} tracks={tracks} loading={heroSlidesLoading} readOnly={session.role === "viewer"} canDelete={session.role === "admin"} />}
          {tab === "media" && <MediaLibraryAdmin tracks={tracks} categories={categories} heroSlides={heroSlides} readOnly={session.role === "viewer"} />}
          {tab === "content" && <SiteContentAdmin readOnly={session.role === "viewer"} />}
          {tab === "orders" && <OrdersBoard orders={orders} readOnly={session.role !== "admin"} />}
          {tab === "reviews" && <ReviewsAdmin reviews={reviews} readOnly={session.role === "viewer"} />}
          {tab === "users" && session.role === "admin" && <AdminUsersPanel session={session} onLogout={onLogout} />}
        </div>
      </section>
      <AdminHelpAssistant activeTab={tab} />
    </div>
  );
}

function Overview({
  tracks,
  orders,
  reviews,
  totalPlays,
  newestOrder,
  onOpen,
}: {
  tracks: Track[];
  orders: OrderRow[];
  reviews: { id: string; name: string; body: string; city: string | null; status: string }[];
  totalPlays: number;
  newestOrder: OrderRow | undefined;
  onOpen: (tab: Tab) => void;
}) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "صباح الخير" : hour < 17 ? "طاب يومك" : "مساء الخير";
  const topTrack = [...tracks].sort((a, b) => b.plays - a.plays)[0];
  const topTracks = [...tracks].sort((a, b) => b.plays - a.plays).slice(0, 5);
  const countStatus = (status: string) => orders.filter((order) => order.status === status).length;
  return (
    <>
      <div className="admin-welcome">
        <div>
          <span className="admin-kicker">{greeting}، مدير الاستوديو</span>
          <h2>كل تفاصيل ليلك، في مكان واحد.</h2>
          <p>تابع ما يُعرض، ما يُطلب، وما يقوله العملاء عن أعمالكم.</p>
        </div>
        <div className="admin-date">
          {new Intl.DateTimeFormat("ar-SA", { dateStyle: "long" }).format(new Date())}
        </div>
      </div>
      <div className="admin-stat-grid">
        <KpiCard
          icon={FileAudio}
          label="الأعمال في المكتبة"
          value={tracks.filter((track) => track.publicationStatus === "published").length.toLocaleString("en-US")}
          note={`منشور من أصل ${tracks.length.toLocaleString("en-US")} عمل`}
          tone="gold"
        />
        <KpiCard
          icon={BarChart3}
          label="إجمالي التشغيل"
          value={totalPlays.toLocaleString("ar-SA")}
          note={topTrack ? `الأكثر: ${topTrack.title}` : "لا توجد بيانات بعد"}
          tone="blue"
        />
        <KpiCard
          icon={MessageCircle}
          label="الطلبات الواردة"
          value={orders.length.toLocaleString("ar-SA")}
          note={
            orders.filter((order) => order.status === "new").length
              ? `${orders.filter((order) => order.status === "new").length} جديد`
              : "كل الطلبات محدثة"
          }
          tone="green"
        />
        <KpiCard
          icon={Users}
          label="آراء العملاء"
          value={reviews.length.toLocaleString("ar-SA")}
          note="رأي محفوظ"
          tone="rose"
        />
        <KpiCard icon={MessageCircle} label="طلبات جديدة" value={countStatus("new").toLocaleString("ar-SA")} note="بانتظار التواصل" tone="gold" />
        <KpiCard icon={Settings2} label="قيد التنفيذ" value={countStatus("in_progress").toLocaleString("ar-SA")} note="أعمال قيد الإنتاج" tone="blue" />
        <KpiCard icon={ShieldCheck} label="بانتظار المراجعة" value={countStatus("awaiting_review").toLocaleString("ar-SA")} note="تحتاج مراجعة" tone="rose" />
        <KpiCard icon={CheckCircle2} label="تم التسليم" value={countStatus("delivered").toLocaleString("ar-SA")} note="طلبات مكتملة" tone="green" />
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel-card admin-focus-card">
          <div className="admin-card-heading">
            <div>
              <span className="admin-kicker">أحدث حركة</span>
              <h3>آخر طلب وصل</h3>
            </div>
            <button onClick={() => onOpen("orders")}>
              عرض الكل <ArrowUpLeft size={14} />
            </button>
          </div>
          {newestOrder ? (
            <div className="admin-latest-order">
              <div className="admin-order-avatar">{newestOrder.name.slice(0, 1)}</div>
              <div>
                <strong>{newestOrder.name}</strong>
                <span>
                  {newestOrder.work_type} · {(newestOrder.order_number || orderCodeOf(newestOrder.details))}
                </span>
              </div>
              <StatusBadge status={newestOrder.status} />
            </div>
          ) : (
            <div className="admin-empty">لا توجد طلبات بعد.</div>
          )}
        </section>
        <section className="admin-panel-card">
          <div className="admin-card-heading">
            <div>
              <span className="admin-kicker">مختارات المكتبة</span>
              <h3>الأعمال الأكثر استماعًا</h3>
            </div>
            <button onClick={() => onOpen("tracks")}>
              إدارة الأعمال <ArrowUpLeft size={14} />
            </button>
          </div>
          <div className="admin-top-tracks">
            {[...tracks]
              .sort((a, b) => b.plays - a.plays)
              .slice(0, 3)
              .map((track, index) => (
                <div key={track.id}>
                  <b>0{index + 1}</b>
                  <span>
                    {track.title}
                    <small>{track.category}</small>
                  </span>
                  <strong>{track.plays.toLocaleString("ar-SA")}</strong>
                </div>
              ))}
            {!tracks.length && <div className="admin-empty">أضف أول عمل صوتي ليظهر هنا.</div>}
          </div>
          {topTracks.length > 0 && (
            <div className="admin-plays-chart" dir="rtl">
              <div className="admin-chart-heading"><strong>مقارنة التشغيل</strong><small>أعلى خمسة أعمال</small></div>
              <div className="admin-chart-canvas">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topTracks} layout="vertical" margin={{ top: 4, right: 12, left: 12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(120,108,86,.14)" />
                    <XAxis type="number" orientation="bottom" tick={{ fontSize: 10, fill: "#8f8576" }} tickFormatter={(value: number) => value.toLocaleString("ar-SA")} />
                    <YAxis type="category" dataKey="title" orientation="right" width={92} tick={{ fontSize: 10, fill: "#6d6457" }} />
                    <Tooltip formatter={(value) => [Number(value).toLocaleString("ar-SA"), "مرات التشغيل"]} labelFormatter={(label) => `العمل: ${label}`} contentStyle={{ direction: "rtl", borderRadius: 10, borderColor: "#e9e5df", fontFamily: "Tajawal" }} />
                    <Bar dataKey="plays" name="مرات التشغيل" fill="#c5a46d" radius={[0, 5, 5, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

const TRACK_VERSION_OPTIONS = [
  { id: "full", label: "بموسيقى (كاملة)" },
  { id: "daf", label: "دفوف فقط" },
  { id: "fx", label: "بدون موسيقى (مؤثرات)" },
  { id: "pure", label: "صوت صافي" },
] as const;

type TrackVersionCode = (typeof TRACK_VERSION_OPTIONS)[number]["id"];

function TracksAdmin({ tracks, categories, loading, readOnly }: { tracks:Track[]; categories:{id:string;name:string}[]; loading:boolean; readOnly:boolean }) {
  const qc = useQueryClient();
  const { data: artistItems = [] } = useQuery({ queryKey: ["showcase-admin", "artist"], queryFn: () => adminListShowcaseItems({ data: { kind: "artist" } }), staleTime: 60_000 });
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("زفات عرايس");
  const [description, setDescription] = useState("");
  const [artistId, setArtistId] = useState("");
  const [customArtist, setCustomArtist] = useState(false);
  const [customArtistName, setCustomArtistName] = useState("");
  const [duration, setDuration] = useState("03:30");
  const [audioDurationNotice, setAudioDurationNotice] = useState("");
  const [versions, setVersions] = useState<TrackVersionCode[]>(["full", "daf", "fx"]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<"audio" | "video">("audio");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoThumbnail, setVideoThumbnail] = useState("");
  const [videoNotice, setVideoNotice] = useState("");
  const [videoProgress, setVideoProgress] = useState({ currentTime: 0, duration: 0, percent: 0 });
  const [videoCompressing, setVideoCompressing] = useState(false);
  const videoCompressionController = useRef<AbortController | null>(null);
  const [existingVideoUrl, setExistingVideoUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [featured, setFeatured] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [priceSAR, setPriceSAR] = useState("");
  const [discountPriceSAR, setDiscountPriceSAR] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [publicationStatus, setPublicationStatus] = useState<"draft" | "published" | "archived">("published");
  const [yt, setYt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!customArtist && !artistId && artistItems.length) setArtistId(artistItems[0]!.id);
  }, [artistItems, customArtist, artistId]);
  const resetForm = () => {
    setTitle("");
    setCategory(categories[0]?.name ?? "");
    setDescription("");
    setArtistId(artistItems[0]?.id ?? "");
    setCustomArtist(false);
    setCustomArtistName("");
    setDuration("03:30");
    setAudioDurationNotice("");
    setVersions(["full", "daf", "fx"]);
    setAudioFile(null);
    setMediaType("audio");
    setVideoFile(null);
    setVideoThumbnail("");
    videoCompressionController.current?.abort();
    videoCompressionController.current = null;
    setVideoCompressing(false);
    setVideoProgress({ currentTime: 0, duration: 0, percent: 0 });
    setVideoNotice("");
    setExistingVideoUrl(null);
    setYt("");
    setLyrics("");
    setFeatured(false);
    setSortOrder(0);
    setPriceSAR("");
    setDiscountPriceSAR("");
    setCoverImageUrl("");
    setPublicationStatus("published");
    setEditingId(null);
  };
  const editTrack = (track: Track) => {
    setEditingId(track.id);
    setMediaType(track.mediaType ?? "audio");
    setVideoFile(null);
    setVideoThumbnail("");
    setVideoNotice("");
    setExistingVideoUrl(track.videoUrl ?? null);
    setTitle(track.title);
    setCategory(track.category);
    setPriceSAR(track.priceSAR === null ? "" : String(track.priceSAR));
    setDiscountPriceSAR(track.discountPriceSAR === null ? "" : String(track.discountPriceSAR));
    setCoverImageUrl(track.coverImageUrl);
    setPublicationStatus(track.publicationStatus);
    setDescription(track.description);
    const linkedArtist = artistItems.find((item) => item.id === track.artistId);
    const legacyMatches = artistItems.filter((item) => item.name.trim().toLocaleLowerCase() === track.artist.trim().toLocaleLowerCase());
    if (linkedArtist) {
      setArtistId(linkedArtist.id);
      setCustomArtist(false);
      setCustomArtistName("");
    } else if (legacyMatches.length === 1) {
      setArtistId(legacyMatches[0]!.id);
      setCustomArtist(false);
      setCustomArtistName("");
    } else {
      setArtistId("");
      setCustomArtist(true);
      setCustomArtistName(track.artist);
    }
    setDuration(track.duration || "03:30");
    setAudioDurationNotice("");
    const validVersions = track.versions.filter((v): v is TrackVersionCode =>
      TRACK_VERSION_OPTIONS.some((opt) => opt.id === v),
    );
    setVersions(validVersions.length ? validVersions : ["full", "daf", "fx"]);
    setYt(track.youtubeUrl ?? "");
    setLyrics(track.lyrics);
    setFeatured(track.featured);
    setSortOrder(track.sortOrder);
    setAudioFile(null);
    setMessage("");
  };
  const toggleVersion = (code: TrackVersionCode) => {
    setVersions((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((item) => item !== code) : prev;
      }
      return [...prev, code];
    });
  };
  const chooseAudioFile = async (file: File | null) => {
    setAudioDurationNotice("");
    if (!file) { setAudioFile(null); return; }
    setAudioFile(file);
    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement("audio"); probe.preload = "metadata";
    try {
      const seconds = await new Promise<number>((resolve, reject) => {
        probe.onloadedmetadata = () => resolve(probe.duration);
        probe.onerror = () => reject(new Error("تعذر قراءة مدة الملف الصوتي."));
        probe.src = objectUrl;
      });
      if (!Number.isFinite(seconds) || seconds <= 0) throw new Error("تعذر قراءة مدة الملف الصوتي.");
      if (seconds > 15 * 60) { setAudioFile(null); setAudioDurationNotice("مدة الملف تتجاوز الحد الأقصى المسموح (15 دقيقة)."); return; }
      const rounded = Math.round(seconds);
      setDuration(String(Math.floor(rounded / 60)).padStart(2, "0") + ":" + String(rounded % 60).padStart(2, "0"));
      setAudioDurationNotice("تم استخراج المدة تلقائيًا من الملف الصوتي.");
    } catch (error) { setAudioDurationNotice((error instanceof Error ? error.message : "تعذر قراءة المدة") + " أدخلها يدويًا."); }
    finally { URL.revokeObjectURL(objectUrl); }
  };
  const chooseVideoFile = async (file: File | null) => {
    videoCompressionController.current?.abort();
    videoCompressionController.current = null;
    setVideoFile(null);
    setVideoThumbnail("");
    setVideoNotice("");
    setVideoProgress({ currentTime: 0, duration: 0, percent: 0 });
    if (!file) return;
    const controller = new AbortController();
    videoCompressionController.current = controller;
    setVideoCompressing(true);
    setBusy(true);
    setMessage("");
    try {
      const compressed = await compressVideo(file, {
        signal: controller.signal,
        onProgress: (progress) => setVideoProgress(progress),
      });
      setVideoFile(compressed.file);
      setVideoThumbnail(compressed.thumbnailDataUrl);
      const savedMB = Math.max(0, Math.round((1 - compressed.file.size / compressed.originalSize) * 100));
      setVideoNotice(`اكتمل الضغط: ${(compressed.file.size / (1024 * 1024)).toFixed(1)}MB${savedMB ? ` (توفير ${savedMB}%)` : ""}، وتم استخراج صورة المعاينة.`);
      setDuration(compressed.duration);
    } catch (error) {
      setVideoFile(null);
      setVideoThumbnail("");
      setVideoNotice(error instanceof Error ? error.message : "تعذر ضغط الفيديو.");
    } finally {
      if (videoCompressionController.current === controller) videoCompressionController.current = null;
      setVideoCompressing(false);
      setBusy(false);
    }
  };
  const save = async () => {
    if (customArtist ? !customArtistName.trim() : !artistId) {
      setMessage("اختر فناناً مسجلاً أو أدخل اسم المؤدي للحالة الاستثنائية.");
      return;
    }
    const durationParts = duration.trim().match(/^(\d{1,2}):([0-5]\d)$/);
    if (durationParts && Number(durationParts[1]) * 60 + Number(durationParts[2]) > 15 * 60) { setMessage("الحد الأقصى لمدة العمل هو 15:00 دقيقة."); return; }
    if (mediaType === "video" && !videoFile && !existingVideoUrl) { setMessage("اختر ملف الفيديو أولاً."); return; }
    if (mediaType === "audio" && audioFile && audioFile.size > 50 * 1024 * 1024) {
      setMessage("حجم الملف يتجاوز الحد المسموح (50MB).");
      return;
    }
    const extension = audioFile?.name.split(".").pop()?.toLowerCase();
    const audioTypes: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac" };
    const contentType = extension ? audioTypes[extension] : undefined;
    if (audioFile && (!extension || !contentType)) {
      setMessage("صيغة الملف غير مدعومة. استخدم MP3 أو M4A أو AAC أو WAV أو OGG أو FLAC.");
      return;
    }
    setBusy(true);
    setMessage("");
    let createdTrackId: string | undefined;
    let targetTrackId = editingId;
    let uploadedVideoPath: string | undefined;
    let uploadedThumbnailUrl: string | undefined;
    try {
      const parsedPrice = priceSAR.trim() === "" ? null : Number(priceSAR);
      const parsedDiscountPrice = discountPriceSAR.trim() === "" ? null : Number(discountPriceSAR);
      if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 1000000)) {
        setMessage("أدخل سعراً صحيحاً بالريال السعودي.");
        setBusy(false);
        return;
      }
      if (parsedDiscountPrice !== null && (!Number.isFinite(parsedDiscountPrice) || parsedDiscountPrice < 0 || parsedDiscountPrice > 1000000)) {
        setMessage("أدخل سعر خصم صحيحاً بالريال السعودي.");
        setBusy(false);
        return;
      }
      if (parsedDiscountPrice !== null && (parsedPrice === null || parsedDiscountPrice >= parsedPrice)) {
        setMessage("سعر الخصم يجب أن يكون أقل من السعر الأصلي. أدخل السعر الأصلي أولاً.");
        setBusy(false);
        return;
      }
      const trackData = {
        title: title.trim(),
        mediaType,
        category,
        description: description.trim(),
        artistId: customArtist ? null : artistId,
        artist: customArtist ? customArtistName.trim() : (artistItems.find((item) => item.id === artistId)?.name ?? ""),
        duration: duration.trim() || "03:30",
        versions,
        youtubeUrl: yt.trim(),
        lyrics: lyrics.trim(),
        featured,
        sortOrder,
        priceSAR: parsedPrice,
        discountPriceSAR: parsedDiscountPrice,
        coverImageUrl: mediaType === "video" ? "" : coverImageUrl.trim(),
        publicationStatus,
      };
      if (editingId) {
        await adminUpdateTrack({ data: { ...trackData, id: editingId } });
      } else {
        const created = await adminAddTrack({ data: trackData });
        createdTrackId = created.id;
        targetTrackId = created.id;
      }
      if (mediaType === "audio" && audioFile && extension && contentType && targetTrackId) {
        const signed = await adminCreateTrackUpload({
          data: {
            trackId: targetTrackId,
            extension: extension as "mp3" | "m4a" | "aac" | "wav" | "ogg" | "flac",
            contentType: contentType as "audio/mpeg" | "audio/mp4" | "audio/aac" | "audio/wav" | "audio/x-wav" | "audio/ogg" | "audio/flac",
          },
        });
        const { error: uploadError } = await supabase.storage.from("track-audio").uploadToSignedUrl(signed.path, signed.token, audioFile, { contentType, upsert: false });
        if (uploadError) throw uploadError;
        await adminAttachTrackAudio({ data: { trackId: targetTrackId, path: signed.path } });
      }
      if (mediaType === "video" && videoFile && targetTrackId) {
        const signed = await adminCreateTrackVideoUpload({ data: { trackId: targetTrackId, extension: "webm", contentType: "video/webm" } });
        uploadedVideoPath = signed.path;
        const { error: uploadError } = await supabase.storage.from("track-videos").uploadToSignedUrl(signed.path, signed.token, videoFile, { contentType: "video/webm", upsert: false });
        if (uploadError) throw uploadError;
        const thumbnail = await adminUploadImage({ data: { dataUrl: videoThumbnail, originalName: "video-thumbnail.webp" } });
        uploadedThumbnailUrl = thumbnail.url;
        await adminAttachTrackVideo({ data: { trackId: targetTrackId, path: signed.path, duration, thumbnailUrl: thumbnail.url } });
        uploadedVideoPath = undefined;
        uploadedThumbnailUrl = undefined;
      }
      resetForm();
      setMessage(editingId ? "تم تحديث بيانات العمل." : "تمت إضافة العمل إلى المكتبة.");
      await qc.invalidateQueries({ queryKey: ["tracks"] });
    } catch {
      if (createdTrackId) await adminDeleteTrack({ data: { id: createdTrackId } }).catch(() => undefined);
      if (uploadedVideoPath && targetTrackId) {
        await adminCleanupUnattachedTrackVideo({
          data: { trackId: targetTrackId, path: uploadedVideoPath, ...(uploadedThumbnailUrl ? { thumbnailUrl: uploadedThumbnailUrl } : {}) },
        }).catch(() => undefined);
      }
      setMessage("تعذر حفظ بيانات العمل أو رفع ملف الوسائط.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-section-stack">
      {!readOnly && (
      <div className="admin-panel-card admin-form-card">
        <div className="admin-card-heading">
          <div>
            <span className="admin-kicker">{editingId ? "تحديث المكتبة" : "إضافة إلى المكتبة"}</span>
            <h3>{editingId ? "تعديل بيانات العمل" : mediaType === "video" ? "عمل فيديو جديد" : "عمل صوتي جديد"}</h3>
          </div>
          {mediaType === "video" ? <FileVideo size={20} /> : <FileAudio size={20} />}
        </div>
        <div className="admin-form-grid">
          <label className="wide">
            عنوان العمل
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="اسم العمل"
            />
          </label>
          <label className="wide">
            نوع العمل
            <select value={mediaType} onChange={(event) => { setMediaType(event.target.value as "audio" | "video"); setAudioFile(null); setVideoFile(null); setVideoThumbnail(""); setVideoNotice(""); }}>
              <option value="audio">عمل صوتي</option>
              <option value="video">عمل فيديو (الصوت مدمج داخل الفيديو)</option>
            </select>
            <small>الفيديو لا يحتاج غلافًا يدويًا أو ملفًا صوتيًا منفصلًا؛ سيُعرض بمشغل الفيديو داخل الموقع.</small>
          </label>
          <label>
            التصنيف
            <select value={category} onChange={(event) => setCategory(event.target.value)} required>
              {categories.map(item=><option key={item.id} value={item.name}>{item.name}</option>)}
            </select>
          </label>
          <div className="admin-artist-picker">
            {customArtist ? <label>اسم المؤدي (حالة استثنائية)<input value={customArtistName} onChange={(event) => setCustomArtistName(event.target.value)} placeholder="اسم غير موجود بالقائمة" /></label> : <label>الفنان / المؤدي<select value={artistId} onChange={(event) => setArtistId(event.target.value)} required><option value="">اختر فناناً مسجلاً</option>{artistItems.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_active ? "" : " (غير نشط)"}</option>)}</select></label>}
            <button type="button" className="admin-secondary" onClick={() => { if (!customArtist) setCustomArtistName(artistItems.find((item) => item.id === artistId)?.name ?? ""); else setArtistId(artistItems[0]?.id ?? ""); setCustomArtist((value) => !value); }}>{customArtist ? "الاختيار من قائمة الفنانين" : "إدخال اسم آخر (للحالات النادرة)"}</button>
          </div>
          <label>
            المدة التقريبية
            <input dir="ltr" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="03:30" maxLength={24} />
            <small>تُقرأ تلقائيًا من ملف الصوت أو الفيديو، والحد الأقصى 15:00 دقيقة.</small>
          </label>
          <label>
            حالة النشر
            <select value={publicationStatus} onChange={(event) => setPublicationStatus(event.target.value as "draft" | "published" | "archived")}>
              <option value="published">منشور للعامة</option>
              <option value="draft">مسودة</option>
              <option value="archived">مؤرشف</option>
            </select>
          </label>
          {mediaType === "audio" && <div className="wide admin-versions-block">
            <span className="admin-image-label">النسخ المتوفرة للعمل</span>
            <div className="admin-versions-picker">
              {TRACK_VERSION_OPTIONS.map((opt) => {
                const active = versions.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={active ? "admin-version-chip active" : "admin-version-chip"}
                    onClick={() => toggleVersion(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>}
          <label>
            السعر الأصلي (ريال سعودي)
            <input type="number" min="0" step="0.01" value={priceSAR} onChange={(event) => setPriceSAR(event.target.value)} placeholder="مثلاً 350" />
          </label>
          <label>
            السعر بعد الخصم <small>(اختياري)</small>
            <input type="number" min="0" step="0.01" value={discountPriceSAR} onChange={(event) => setDiscountPriceSAR(event.target.value)} placeholder="مثلاً 280" />
            {priceSAR.trim() !== "" && discountPriceSAR.trim() !== "" && Number(priceSAR) > 0 && Number(discountPriceSAR) >= 0 && Number(discountPriceSAR) < Number(priceSAR) && (
              <small className="admin-discount-preview">خصم {getTrackDiscountPercent(Number(priceSAR), Number(discountPriceSAR))}% · السعر الظاهر للزائر {Number(discountPriceSAR).toLocaleString("ar-SA")} ر.س</small>
            )}
          </label>
          {mediaType === "audio" && <div className="wide"><ImageUploadField label="صورة غلاف العمل" value={coverImageUrl} onChange={setCoverImageUrl} /></div>}
          <label className="wide">
            وصف العمل
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="وصف قصير للعمل"
            />
          </label>
          {mediaType === "audio" && <label className="wide">
            الملف الصوتي <small>(اختياري · حتى 15 دقيقة و50MB)</small>
            <input type="file" accept="audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/x-wav,audio/ogg,audio/flac,.mp3,.m4a,.aac,.wav,.ogg,.flac" onChange={(event) => { void chooseAudioFile(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }} />
            {audioFile && <small>{audioFile.name} · {duration}</small>}
            {audioDurationNotice && <small role="status">{audioDurationNotice}</small>}
          </label>}
          {mediaType === "video" && <label className="wide">
            ملف الفيديو <small>(سيُضغط تلقائيًا إلى WebM · حتى 15 دقيقة و200MB بعد الضغط)</small>
            <input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" disabled={busy} onChange={(event) => { void chooseVideoFile(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }} />
            {videoFile && <small>{videoFile.name} · {(videoFile.size / (1024 * 1024)).toFixed(1)}MB · {duration}</small>}
            {existingVideoUrl && !videoFile && <small>يوجد فيديو مرفوع حاليًا. اترك الحقل كما هو للاحتفاظ به، أو اختر فيديو جديدًا لاستبداله.</small>}
            {videoCompressing && (
              <div className="video-compression-progress" role="status" aria-live="polite">
                <div className="video-compression-progress-meta">
                  <small>جارٍ ضغط الفيديو: {Math.round(videoProgress.percent)}%</small>
                  <small>{Math.floor(videoProgress.currentTime)} / {Math.ceil(videoProgress.duration)} ثانية</small>
                </div>
                <progress value={videoProgress.percent} max={100} aria-label="تقدم ضغط الفيديو" />
                <button type="button" className="admin-secondary video-compression-cancel" onClick={() => videoCompressionController.current?.abort()}>إلغاء الضغط</button>
                <small>سيُلغى الضغط تلقائيًا إذا انتقلت إلى تبويب آخر أو أخفيت الصفحة؛ لمنع حفظ فيديو غير مكتمل.</small>
              </div>
            )}
            {videoNotice && <small role="status">{videoNotice}</small>}
          </label>}
          <label className="wide">
            روابط فيديو العمل (YouTube أو Instagram أو TikTok · رابط في كل سطر)
            <textarea
              dir="ltr"
              rows={4}
              value={yt}
              onChange={(event) => setYt(event.target.value)}
              placeholder={"الأصلية | https://youtu.be/VIDEO_ID\nInstagram | https://www.instagram.com/reel/SHORTCODE/\nTikTok | https://www.tiktok.com/@user/video/VIDEO_ID"}
            />
            <small>أدخل رابطًا عامًا واحدًا في كل سطر من YouTube أو Instagram (منشور/Reel) أو TikTok (رابط فيديو كامل). يمكنك كتابة اسم الفيديو ثم | ثم الرابط. سيُعرض الفيديو داخل تفاصيل العمل إذا سمح المصدر بالتضمين.</small>
          </label>
          <label className="wide">
            كلمات العمل <small>(اختياري)</small>
            <textarea value={lyrics} onChange={(event) => setLyrics(event.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} />
            اختيار الاستوديو
          </label>
          <label>
            ترتيب الظهور
            <input type="number" min={0} max={9999} value={sortOrder} onChange={(event) => setSortOrder(Number(event.target.value))} />
          </label>
        </div>
        <div className="admin-form-actions">
          <button
            className="admin-primary"
            disabled={!title.trim() || !category || busy}
            onClick={() => void save()}
          >
            <Plus size={16} /> {busy ? "جارٍ الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة العمل"}
          </button>
          {message && (
            <span className="admin-success">
              <CheckCircle2 size={15} /> {message}
            </span>
          )}
          {editingId && (
            <button className="admin-secondary" onClick={resetForm} disabled={busy}>
              إلغاء التعديل
            </button>
          )}
        </div>
      </div>
      )}
      <div className="admin-panel-card">
        <div className="admin-card-heading">
          <div>
            <span className="admin-kicker">المحتوى المنشور</span>
            <h3>
              مكتبة الأعمال <small>({tracks.length})</small>
            </h3>
          </div>
        </div>
        {loading ? (
          <div className="admin-empty">جارٍ تحميل المكتبة...</div>
        ) : (
          <div className="admin-table">
            {tracks.map((track, index) => (
              <div className="admin-table-row" key={track.id}>
                {track.coverImageUrl ? (
                  <img className="admin-track-thumb" src={track.coverImageUrl} alt="" />
                ) : (
                  <div className="admin-track-index">
                    <FileAudio size={15} />
                  </div>
                )}
                <div className="admin-table-main">
                  <strong>{track.title}</strong>
                  <span>
                    {track.artist} · {track.category} · {track.duration} · {track.mediaType === "video" ? "فيديو" : "صوتي"} · {track.publicationStatus === "published" ? "منشور" : track.publicationStatus === "draft" ? "مسودة" : "مؤرشف"} · {track.priceSAR === null ? "السعر غير محدد" : track.discountPriceSAR !== null ? `${track.discountPriceSAR.toLocaleString("ar-SA")} ر.س بدل ${track.priceSAR.toLocaleString("ar-SA")} ر.س · خصم ${getTrackDiscountPercent(track.priceSAR, track.discountPriceSAR)}%` : `${track.priceSAR.toLocaleString("ar-SA")} ر.س`}
                  </span>
                </div>
                <div className="admin-table-meta">{track.plays.toLocaleString("ar-SA")} تشغيل</div>
                {!readOnly&&<div className="admin-sort-actions"><button disabled={index===0} aria-label="تحريك العمل للأعلى" onClick={async()=>{await adminMoveTrack({data:{id:track.id,direction:"up"}});await qc.invalidateQueries({queryKey:["tracks"]});}}><ChevronUp size={15}/></button><button disabled={index===tracks.length-1} aria-label="تحريك العمل للأسفل" onClick={async()=>{await adminMoveTrack({data:{id:track.id,direction:"down"}});await qc.invalidateQueries({queryKey:["tracks"]});}}><ChevronDown size={15}/></button></div>}
                {!readOnly && (
                  <button className="admin-icon-edit" onClick={() => editTrack(track)} aria-label="تعديل العمل">
                    <Pencil size={15} />
                  </button>
                )}
                {!readOnly && (
                <button
                  className="admin-icon-danger"
                  onClick={async () => {
                    await adminDeleteTrack({ data: { id: track.id } });
                    await qc.invalidateQueries({ queryKey: ["tracks"] });
                  }}
                  aria-label="حذف العمل"
                >
                  <Trash2 size={16} />
                </button>
                )}
              </div>
            ))}
            {!tracks.length && <div className="admin-empty">لا توجد أعمال منشورة بعد.</div>}
          </div>
        )}
      </div>
    </div>
  );
}


type CategoryRow={id:string;name:string;slug:string;subtitle:string;cover_image_url:string;sort_order:number;is_active:boolean};




type SiteContentRow = {content_key:string;label:string;section:string;content_value:string;is_public:boolean;sort_order:number;updated_at:string};
function SiteContentAdmin({readOnly}:{readOnly:boolean}) {
 const qc=useQueryClient();
 const {data:items=[],isLoading,isError}=useQuery({queryKey:["site-content-admin"],queryFn:()=>adminListSiteContent()});
 const [newLabel,setNewLabel]=useState("");
 const [newValue,setNewValue]=useState("");
 const [newPublic,setNewPublic]=useState(true);
 const [adding,setAdding]=useState(false);
 const add=async()=>{
  if(!newLabel.trim()||!newValue.trim())return;
  setAdding(true);
  try{await adminAddSiteContent({data:{label:newLabel.trim(),contentValue:newValue,isPublic:newPublic}});setNewLabel("");setNewValue("");setNewPublic(true);await qc.invalidateQueries({queryKey:["site-content-admin"]});await qc.invalidateQueries({queryKey:["site-content"]});toast.success("تمت إضافة النص إلى الصفحة الرئيسية");}
  catch(error){toast.error(error instanceof Error?error.message:"تعذر إضافة النص");}
  finally{setAdding(false);}
 };
 return <div className="admin-section-stack">
  <section className="admin-panel-card"><div className="admin-card-heading"><div><span className="admin-kicker">تحرير المحتوى النصي</span><h3>نصوص الصفحات الرئيسية</h3><p>تعديل النصوص المرتبطة بمفاتيح المحتوى دون تغيير الشيفرة. النصوص غير المنشورة لا تظهر للزوار.</p></div></div>
   {!readOnly&&<div className="admin-site-content-add">
    <strong>إضافة نص جديد للصفحة الرئيسية</strong>
    <input value={newLabel} onChange={event=>setNewLabel(event.target.value)} maxLength={120} placeholder="عنوان النص"/>
    <textarea value={newValue} onChange={event=>setNewValue(event.target.value)} maxLength={5000} rows={3} placeholder="اكتب النص الذي سيظهر للزوار"/>
    <div className="admin-form-actions"><label className="admin-checkbox"><input type="checkbox" checked={newPublic} onChange={event=>setNewPublic(event.target.checked)}/> ظاهر للزوار</label><button type="button" className="admin-primary" disabled={adding||!newLabel.trim()||!newValue.trim()} onClick={()=>void add()}>{adding?"جارٍ الإضافة...":"إضافة النص"}</button></div>
   </div>}
   {isLoading?<div className="admin-empty">جارٍ تحميل نصوص الموقع...</div>:isError?<div className="admin-empty">تعذر تحميل النصوص. تحقق من تطبيق ترحيل site_content بعد مصالحة سجل الترحيلات.</div>:items.length===0?<div className="admin-empty">لا توجد نصوص قابلة للتحرير. تأكد من تطبيق ترحيل site_content بعد مراجعة سجل الترحيلات.</div>:<div className="admin-site-content-list">{items.map(item=><SiteContentEditor key={item.content_key} item={item} readOnly={readOnly}/>)}</div>}
  </section>
 </div>;
}
function SiteContentEditor({item,readOnly}:{item:SiteContentRow;readOnly:boolean}) {
 const qc=useQueryClient();
 const [value,setValue]=useState(item.content_value);
 const [isPublic,setIsPublic]=useState(item.is_public);
 const [busy,setBusy]=useState(false);
 useEffect(()=>{setValue(item.content_value);setIsPublic(item.is_public);},[item.content_value,item.is_public]);
 const save=async()=>{
  setBusy(true);
  try{await adminUpdateSiteContent({data:{contentKey:item.content_key,contentValue:value,isPublic}});await qc.invalidateQueries({queryKey:["site-content-admin"]});await qc.invalidateQueries({queryKey:["site-content"]});toast.success("تم حفظ النص");}
  catch(error){toast.error(error instanceof Error?error.message:"تعذر حفظ النص");}
  finally{setBusy(false);}
 };
 const remove=async()=>{
  if(!window.confirm("حذف هذا النص من مدير المحتوى؟ ستعود الواجهة إلى النص الافتراضي المدمج."))return;
  try{await adminDeleteSiteContent({data:{contentKey:item.content_key}});await qc.invalidateQueries({queryKey:["site-content-admin"]});await qc.invalidateQueries({queryKey:["site-content"]});toast.success("تم حذف النص");}
  catch(error){toast.error(error instanceof Error?error.message:"تعذر حذف النص");}
 };

 return <article className="admin-site-content-row">
  <div className="admin-site-content-meta"><strong>{item.label}</strong><small>{item.section} · <code dir="ltr">{item.content_key}</code></small></div>
  <textarea value={value} onChange={event=>setValue(event.target.value)} maxLength={5000} rows={Math.min(5,Math.max(2,Math.ceil(value.length/75)))} disabled={readOnly}/>
  <div className="admin-form-actions">
   <label className="admin-checkbox"><input type="checkbox" checked={isPublic} onChange={event=>setIsPublic(event.target.checked)} disabled={readOnly}/> ظاهر للزوار</label>
   {!readOnly&&<><button type="button" className="admin-primary" disabled={busy||value===item.content_value&&isPublic===item.is_public} onClick={()=>void save()}>{busy?"جارٍ الحفظ...":"حفظ النص"}</button><button type="button" className="admin-danger" disabled={busy} onClick={()=>void remove()}>حذف النص</button></>}
  </div>
 </article>;
}

function MediaLibraryAdmin({tracks,categories,heroSlides,readOnly}:{tracks:Track[];categories:CategoryRow[];heroSlides:HeroSlideRow[];readOnly:boolean}) {
 const qc=useQueryClient();
 const {data:artists=[]}=useQuery({queryKey:["showcase-admin","artist"],queryFn:()=>adminListShowcaseItems({data:{kind:"artist"}})});
 const {data:occasions=[]}=useQuery({queryKey:["showcase-admin","occasion"],queryFn:()=>adminListShowcaseItems({data:{kind:"occasion"}})});
 const {data:assets=[],isLoading}=useQuery({queryKey:["admin-image-assets"],queryFn:()=>adminListImageAssets()});
 const references=[
  ...tracks.flatMap(track=>[
   ...(track.coverImageUrl?[{url:track.coverImageUrl,label:track.title,kind:track.mediaType==="video"?"معاينة فيديو":"غلاف عمل"}]:[]),
   ...(track.videoThumbnailUrl&&track.videoThumbnailUrl!==track.coverImageUrl?[{url:track.videoThumbnailUrl,label:track.title,kind:"صورة مصغرة للفيديو"}]:[])
  ]),
  ...categories.filter(item=>item.cover_image_url).map(item=>({url:item.cover_image_url,label:item.name,kind:"صورة تصنيف"})),
  ...heroSlides.flatMap(item=>[
   ...(item.image_url?[{url:item.image_url,label:item.title,kind:"بنر رئيسي"}]:[]),
   ...(item.mobile_image_url?[{url:item.mobile_image_url,label:item.title,kind:"بنر جوال"}]:[])
  ]),
  ...artists.concat(occasions).filter(item=>item.image_url).map(item=>({url:item.image_url,label:item.name,kind:item.kind==="artist"?"صورة فنان":"صورة مناسبة"}))
 ];
 const videos=tracks.filter(track=>track.mediaType==="video");
 const externalVideos=tracks.flatMap(track=>parseExternalVideoLinks(track.youtubeUrl).map(video=>({track,video})));
 const removeAsset=async(path:string)=>{
  if(!window.confirm("حذف هذه الصورة من مكتبة التخزين؟ لن تُحذف الصور المرتبطة بمحتوى الموقع."))return;
  try{await adminDeleteImageAsset({data:{path}});await qc.invalidateQueries({queryKey:["admin-image-assets"]});toast.success("تم حذف الصورة غير المستخدمة");}
  catch(error){toast.error(error instanceof Error?error.message:"تعذر حذف الصورة");}
 };
 return <div className="admin-section-stack">
  <section className="admin-panel-card">
   <div className="admin-card-heading"><div><span className="admin-kicker">مركز الملفات</span><h3>ملفات الصور والفيديوهات</h3><p>استعراض الملفات المرتبطة بمحتوى الموقع والملفات المرفوعة إلى مكتبة الإدارة.</p></div></div>
   <div className="admin-kpi-grid">
    <KpiCard icon={FileVideo} label="أعمال فيديو" value={videos.length.toLocaleString("en-US")} note="مرتبطة بسجلات الأعمال" tone="blue"/>
    <KpiCard icon={PanelsTopLeft} label="صور مستخدمة" value={references.length.toLocaleString("en-US")} note="أغلفة وبنرات وفنانين وتصنيفات" tone="gold"/>
    <KpiCard icon={Download} label="ملفات مكتبة الإدارة" value={assets.length.toLocaleString("en-US")} note="ملفات WebP المرفوعة" tone="green"/>
   </div>
  </section>
  <section className="admin-panel-card">
   <div className="admin-card-heading"><div><span className="admin-kicker">معاينة المحتوى المنشور والمسودات</span><h3>فيديوهات الأعمال ({videos.length})</h3></div></div>
   {videos.length===0?<div className="admin-empty">لا توجد أعمال فيديو في المكتبة بعد.</div>:<div className="admin-media-grid">{videos.map(track=><article className="admin-media-card" key={track.id}>
    {track.videoUrl?<video src={track.videoUrl} poster={track.videoThumbnailUrl||undefined} controls preload="none" playsInline/>:<div className="admin-media-placeholder"><FileVideo/><span>ملف الفيديو غير متاح للمعاينة</span></div>}
    <div><strong>{track.title}</strong><small>{track.artist} · {track.category}</small><small>{track.publicationStatus==="published"?"منشور":track.publicationStatus==="draft"?"مسودة":"مؤرشف"}</small></div>
   </article>)}</div>}
   <p className="admin-form-hint">تعديل بيانات الفيديو أو استبداله أو حذف العمل يتم من تبويب «الأعمال الصوتية» لتجنب حذف ملف مرتبط بسجل آخر بالخطأ.</p>
  </section>
  <section className="admin-panel-card">
   <div className="admin-card-heading"><div><span className="admin-kicker">روابط خارجية</span><h3>فيديوهات YouTube وInstagram وTikTok ({externalVideos.length})</h3><p>معاينة الروابط الخارجية المسجلة في الأعمال. قد يمنع المصدر التضمين إذا كان الفيديو خاصاً أو لا يسمح بعرضه.</p></div></div>
   {externalVideos.length===0?<div className="admin-empty">لا توجد روابط فيديو خارجية.</div>:<div className="admin-media-grid">{externalVideos.map(({track,video})=><article className="admin-media-card" key={track.id+"-"+video.url}>
    <iframe src={video.embedUrl.replace("?autoplay=1&rel=0&playsinline=1","")} title={video.title+" · "+track.title} loading="lazy" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
    <div><strong>{video.title}</strong><small>{track.title} · {video.provider}</small><a href={video.url} target="_blank" rel="noreferrer">فتح الرابط الأصلي</a></div>
   </article>)}</div>}
  </section>
  <section className="admin-panel-card">
   <div className="admin-card-heading"><div><span className="admin-kicker">المراجع المستخدمة</span><h3>صور الموقع ({references.length})</h3></div></div>
   <div className="admin-media-grid">{references.map((item,index)=><article className="admin-media-card" key={item.url+"-"+index}>
    <img src={item.url} alt="" loading="lazy"/><div><strong>{item.label}</strong><small>{item.kind}</small></div>
   </article>)}</div>
   {!references.length&&<div className="admin-empty">لا توجد صور مرتبطة حالياً.</div>}
  </section>
  <section className="admin-panel-card">
   <div className="admin-card-heading"><div><span className="admin-kicker">ملفات التخزين</span><h3>مكتبة الصور المرفوعة ({assets.length})</h3></div></div>
   {isLoading?<div className="admin-empty">جارٍ تحميل الصور...</div>:assets.length===0?<div className="admin-empty">لا توجد ملفات مرفوعة في مجلد الإدارة.</div>:<div className="admin-media-grid">{assets.map(asset=><article className="admin-media-card" key={asset.path}>
    <img src={asset.url} alt="" loading="lazy"/><div><strong>{asset.path.split("/").pop()}</strong><small>{asset.size?Math.round(asset.size/1024)+" KB":"الحجم غير متاح"}</small><small>{asset.createdAt?new Date(asset.createdAt).toLocaleDateString("ar-SA"):""}</small>
    {!readOnly&&<button type="button" className="admin-danger" onClick={()=>void removeAsset(asset.path)}>حذف من التخزين</button>}
    </div></article>)}</div>}
  </section>
 </div>;
}

function ImageUploadField({label,value,onChange,disabled=false}:{label:string;value:string;onChange:(url:string)=>void;disabled?:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const qc=useQueryClient();
 const dimensionHint = /جوال/i.test(label) ? "المقاس: 1080×1350 بكسل (4:5) — نسخة الجوال المستقلة." : /بنر|واجهة/i.test(label) ? "المقاس: 1920×650 بكسل للكمبيوتر (2.95:1)." : /فنان|مؤد/i.test(label) ? "المقاس: 800×800 بكسل (1:1)." : /تصنيف|قسم|مناسبة/i.test(label) ? "المقاس: 1200×750 بكسل (8:5)." : /عرض/i.test(label) ? "المقاس: 1200×600 بكسل (2:1)." : /شعار/i.test(label) ? "المقاس: 1000×1000 بكسل (1:1)." : /أيقونة/i.test(label) ? "المقاس: 512×512 بكسل (1:1)." : /فيديو/i.test(label) ? "المقاس: 1280×720 بكسل (16:9)، أو 1080×1920 للفيديو العمودي." : /عمل|منتج|غلاف/i.test(label) ? "المقاس: 1200×900 بكسل (4:3)." : "استخدم صورة واضحة بنسبة أبعاد مناسبة لموضع العرض؛ تُحوّل تلقائيًا إلى WebP مع الحفاظ على النسبة.";
 const {data:assets=[]}=useQuery({queryKey:["admin-image-assets"],queryFn:()=>adminListImageAssets(),staleTime:60_000});
 const upload=async(file:File)=>{
  setError("");
  if(!file.type.startsWith("image/")){setError("اختر ملف صورة صالحاً.");return;}
  if(file.size>20*1024*1024){setError("حجم الصورة الأصلي يجب ألا يتجاوز 20 ميجابايت.");return;}
  setBusy(true);
  try{
   const bitmap=await createImageBitmap(file);
   const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const context=canvas.getContext("2d");if(!context)throw new Error("تعذر تجهيز الصورة.");
   context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   const blob:Blob=await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error("تعذر تحويل الصورة إلى WebP.")),"image/webp",0.84));
   if(blob.size>10*1024*1024)throw new Error("الصورة بعد التحويل أكبر من 10 ميجابايت.");
   const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==="string"?resolve(reader.result):reject(new Error("تعذر قراءة الصورة."));reader.onerror=()=>reject(new Error("تعذر قراءة الصورة."));reader.readAsDataURL(blob);});
   const result=await adminUploadImage({data:{dataUrl,originalName:file.name}});onChange(result.url);
   await qc.invalidateQueries({queryKey:["admin-image-assets"]});
  }catch(e){setError(e instanceof Error?e.message:"تعذر رفع الصورة.");}finally{setBusy(false);}
 };
 const importRemote=async()=>{
  setError("");
  try{
   const url=new URL(value);if(url.protocol!=="https:")throw new Error("استخدم رابط صورة آمنًا يبدأ بـ HTTPS.");
   setBusy(true);
   const response=await fetch(url.href,{mode:"cors",credentials:"omit",referrerPolicy:"no-referrer"});
   if(!response.ok)throw new Error("تعذر جلب الصورة من الرابط.");
   const blob=await response.blob();
   if(!blob.type.startsWith("image/"))throw new Error("الرابط لا يعيد ملف صورة.");
   if(blob.size>20*1024*1024)throw new Error("حجم الصورة من الرابط يتجاوز 20 ميجابايت.");
   setBusy(false);
   await upload(new File([blob],"linked-image",{type:blob.type}));
  }catch(e){setBusy(false);setError((e instanceof Error?e.message:"تعذر استيراد الصورة")+" يمكنك إبقاء الرابط كما هو أو رفع الصورة من جهازك.");}
 };
 return <div className="admin-image-field"><span className="admin-image-label">{label}</span><small className="admin-image-dimensions">{dimensionHint}</small><div className="admin-image-control">
  {value?<img className="admin-image-preview" src={value} alt={"معاينة "+label}/>:<div className="admin-image-placeholder"><PanelsTopLeft size={22}/><span>لا توجد صورة مضافة</span></div>}
  <div className="admin-image-actions">
   <label className={"admin-image-pick "+(disabled||busy?"disabled":"")}><Plus size={15}/>{busy?"جارٍ التحويل والرفع...":value?"استبدال الصورة":"اختيار صورة"}<input type="file" accept="image/*" disabled={disabled||busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.currentTarget.value="";}}/></label>
   <label className="admin-image-url-input">أو رابط صورة خارجي<input type="url" dir="ltr" value={/^https?:\/\//i.test(value)?value:""} disabled={disabled||busy} onChange={e=>onChange(e.target.value)} placeholder="https://example.com/image.jpg"/></label>
   {/https?:\/\//i.test(value) && <button type="button" className="admin-image-remove" disabled={disabled||busy} onClick={()=>void importRemote()}>استيراد الرابط وتحويله إلى WebP</button>}
   {assets.length>0&&<select className="admin-image-library-select" value={assets.some(asset=>asset.url===value)?value:""} disabled={disabled||busy} onChange={e=>onChange(e.target.value)}><option value="">اختر صورة من المكتبة ({assets.length})</option>{assets.map(asset=><option key={asset.path} value={asset.url}>{asset.path.split("/").pop()}</option>)}</select>}
   {value&&<button type="button" className="admin-image-remove" disabled={disabled||busy} onClick={()=>onChange("")}>إزالة الصورة من هذا العنصر</button>}
   {assets.some(asset=>asset.url===value)&&<button type="button" className="admin-image-remove" disabled={disabled||busy} onClick={async()=>{const asset=assets.find(item=>item.url===value);if(!asset)return;if(!window.confirm("حذف الصورة من مكتبة التخزين نهائياً؟"))return;try{await adminDeleteImageAsset({data:{path:asset.path}});onChange("");await qc.invalidateQueries({queryKey:["admin-image-assets"]});}catch(e){setError(e instanceof Error?e.message:"تعذر حذف الصورة.");}}}>حذف الصورة من المكتبة</button>}
   <small>رفع الملفات يحوّلها تلقائيًا إلى WebP. استيراد الرابط وتحويله يعتمد على سماح الموقع المصدر بالوصول إليه؛ ويمكن استخدام الرابط مباشرة.</small>
  </div></div>{error&&<span className="admin-image-error" role="alert">{error}</span>}</div>;
}
type HeroSlideRow = Database["public"]["Tables"]["hero_slides"]["Row"];
type HeroSlideForm = {
  kicker: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaAction: "category" | "request";
  targetCategoryId: string;
  imageUrl: string;
  mobileImageUrl: string;
  previewTrackId: string;
  sortOrder: number;
  isActive: boolean;
};

function HeroSlidesAdmin({
  slides,
  categories,
  tracks,
  loading,
  readOnly,
  canDelete,
}: {
  slides: HeroSlideRow[];
  categories: CategoryRow[];
  tracks: Track[];
  loading: boolean;
  readOnly: boolean;
  canDelete: boolean;
}) {
  const qc = useQueryClient();
  const blank: HeroSlideForm = {
    kicker: "",
    title: "",
    body: "",
    ctaLabel: "اكتشف الأعمال",
    ctaAction: "category",
    targetCategoryId: categories[0]?.id ?? "",
    imageUrl: "",
    mobileImageUrl: "",
    previewTrackId: "",
    sortOrder: slides.length * 10 + 10,
    isActive: true,
  };
  const [form, setForm] = useState<HeroSlideForm>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const reset = () => {
    setForm({ ...blank, targetCategoryId: categories[0]?.id ?? "", sortOrder: (slides.length + 1) * 10 });
    setEditingId(null);
    setMessage("");
  };
  const edit = (slide: HeroSlideRow) => {
    setEditingId(slide.id);
    setForm({
      kicker: slide.kicker,
      title: slide.title,
      body: slide.body,
      ctaLabel: slide.cta_label,
      ctaAction: slide.cta_action === "request" ? "request" : "category",
      targetCategoryId: slide.target_category_id ?? "",
      imageUrl: slide.image_url ?? "",
      mobileImageUrl: slide.mobile_image_url ?? "",
      previewTrackId: slide.preview_track_id ?? "",
      sortOrder: slide.sort_order,
      isActive: slide.is_active,
    });
    setMessage("");
  };
  const save = async () => {
    if (!form.kicker.trim() || !form.title.trim() || !form.ctaLabel.trim()) {
      setMessage("أكمل العنوان والعبارة وزر الدعوة أولاً.");
      return;
    }
    if (form.ctaAction === "category" && !form.targetCategoryId) {
      setMessage("اختر التصنيف الذي سيفتحه الزر.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const payload = {
        ...form,
        targetCategoryId: form.ctaAction === "category" ? form.targetCategoryId || null : null,
        previewTrackId: form.previewTrackId || null,
      };
      if (editingId) await adminUpdateHeroSlide({ data: { ...payload, id: editingId } });
      else await adminAddHeroSlide({ data: payload });
      await qc.invalidateQueries({ queryKey: ["hero-slides-admin"] });
      await qc.invalidateQueries({ queryKey: ["hero-slides"] });
      reset();
      setMessage("تم حفظ الشريحة بنجاح.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر حفظ الشريحة.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-section-stack">
      {!readOnly && (
        <div className="admin-panel-card admin-form-card admin-hero-form">
          <div className="admin-card-heading">
            <div>
              <span className="admin-kicker">{editingId ? "تحرير شريحة" : "محتوى الواجهة الأولى"}</span>
              <h3>{editingId ? "تعديل الشريحة" : "إضافة شريحة رئيسية"}</h3>
            </div>
            <PanelsTopLeft size={20} />
          </div>
          <p className="admin-hero-help">تحكم في شرائح البنرات الرئيسية وصورها (تُحوّل تلقائياً إلى WebP) والتصنيف أو الطلب المرتبط بها.</p>
          <div className="admin-form-grid">
            <label>العبارة الصغيرة<input value={form.kicker} maxLength={80} onChange={(e) => setForm((v) => ({ ...v, kicker: e.target.value }))} placeholder="زفات الزواج" /></label>
            <label>عنوان الزر<input value={form.ctaLabel} maxLength={80} onChange={(e) => setForm((v) => ({ ...v, ctaLabel: e.target.value }))} placeholder="اكتشف الأعمال" /></label>
            <label className="wide">العنوان الرئيسي<input value={form.title} maxLength={180} onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))} placeholder="لحظتكم تستحق صوتًا لا يُنسى." /></label>
            <label className="wide">الوصف<textarea value={form.body} maxLength={600} rows={3} onChange={(e) => setForm((v) => ({ ...v, body: e.target.value }))} placeholder="اكتب وصفًا موجزًا للخدمة أو المناسبة..." /></label>
            <div className="wide"><ImageUploadField label="صورة البنر للكمبيوتر (1920×650)" value={form.imageUrl} onChange={(imageUrl) => setForm((v) => ({ ...v, imageUrl }))} /></div>
            <div className="wide"><ImageUploadField label="صورة البنر للجوال (1080×1350)" value={form.mobileImageUrl} onChange={(mobileImageUrl) => setForm((v) => ({ ...v, mobileImageUrl }))} /></div>
            <label>سلوك الزر الرئيسي
              <select value={form.ctaAction} onChange={(e) => setForm((v) => ({ ...v, ctaAction: e.target.value as HeroSlideForm["ctaAction"] }))}>
                <option value="category">فتح تصنيف</option>
                <option value="request">فتح نموذج طلب مخصص</option>
              </select>
            </label>
            <label>التصنيف المستهدف
              <select value={form.targetCategoryId} disabled={form.ctaAction !== "category"} onChange={(e) => setForm((v) => ({ ...v, targetCategoryId: e.target.value }))}>
                <option value="">اختر التصنيف</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="wide">عمل صوتي للمعاينة
              <select value={form.previewTrackId} onChange={(e) => setForm((v) => ({ ...v, previewTrackId: e.target.value }))}>
                <option value="">اختيار تلقائي من الأعمال المميزة</option>
                {tracks.map((track) => <option key={track.id} value={track.id}>{track.title} · {track.category}</option>)}
              </select>
            </label>
            <label>ترتيب الظهور<input type="number" min={0} max={9999} value={form.sortOrder} onChange={(e) => setForm((v) => ({ ...v, sortOrder: Number(e.target.value) }))} /></label>
            <label className="admin-check-label"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((v) => ({ ...v, isActive: e.target.checked }))} /> إظهار الشريحة للزوار</label>
          </div>
          <div className="admin-form-actions">
            <button className="admin-primary" disabled={busy || !form.kicker.trim() || !form.title.trim() || (form.ctaAction === "category" && !form.targetCategoryId)} onClick={() => void save()}>
              <Plus size={16} />{busy ? "جارٍ الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة الشريحة"}
            </button>
            {editingId && <button className="admin-secondary" disabled={busy} onClick={reset}>إلغاء</button>}
            {message && <span className="admin-success" role="status">{message}</span>}
          </div>
        </div>
      )}

      <div className="admin-panel-card">
        <div className="admin-card-heading">
          <div><span className="admin-kicker">ترتيب العرض</span><h3>شرائح الواجهة الرئيسية <small>({slides.length})</small></h3></div>
        </div>
        {loading ? <div className="admin-empty">جارٍ تحميل الشرائح...</div> : (
          <div className="admin-table admin-hero-list">
            {slides.map((slide, index) => (
              <div className="admin-table-row admin-hero-row" key={slide.id}>
                {slide.image_url ? <img className="admin-hero-thumb" src={slide.image_url} alt="" /> : <div className="admin-hero-thumb admin-hero-thumb-empty"><PanelsTopLeft size={18} /></div>}
                <div className="admin-table-main">
                  <strong>{slide.title}</strong>
                  <span>{slide.kicker} · {slide.cta_action === "request" ? "طلب مخصص" : categories.find((c) => c.id === slide.target_category_id)?.name ?? "تصنيف غير محدد"}</span>
                  <small>{slide.is_active ? "منشورة" : "مخفية"} · الترتيب {slide.sort_order}</small>
                </div>
                <span className="admin-table-meta">0{index + 1}</span>
                {!readOnly&&<div className="admin-sort-actions"><button disabled={index===0} aria-label="تحريك الشريحة للأعلى" onClick={async()=>{await adminMoveHeroSlide({data:{id:slide.id,direction:"up"}});await Promise.all([qc.invalidateQueries({queryKey:["hero-slides-admin"]}),qc.invalidateQueries({queryKey:["hero-slides"]})]);}}><ChevronUp size={15}/></button><button disabled={index===slides.length-1} aria-label="تحريك الشريحة للأسفل" onClick={async()=>{await adminMoveHeroSlide({data:{id:slide.id,direction:"down"}});await Promise.all([qc.invalidateQueries({queryKey:["hero-slides-admin"]}),qc.invalidateQueries({queryKey:["hero-slides"]})]);}}><ChevronDown size={15}/></button></div>}
                {!readOnly && <button className="admin-icon-edit" aria-label="تعديل الشريحة" onClick={() => edit(slide)}><Pencil size={15} /></button>}
                {canDelete && <button className="admin-icon-danger" aria-label="حذف الشريحة" onClick={async () => {
                  if (!window.confirm(`هل تريد حذف شريحة «${slide.kicker}»؟`)) return;
                  try {
                    await adminDeleteHeroSlide({ data: { id: slide.id } });
                    await qc.invalidateQueries({ queryKey: ["hero-slides-admin"] });
                    await qc.invalidateQueries({ queryKey: ["hero-slides"] });
                    setMessage("تم حذف الشريحة.");
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : "تعذر حذف الشريحة.");
                  }
                }}><Trash2 size={16} /></button>}
              </div>
            ))}
            {!slides.length && <div className="admin-empty">لا توجد شرائح بعد. أضف الشريحة الأولى للواجهة.</div>}
          </div>
        )}
        {message && <p className="admin-inline-error" role="status">{message}</p>}
      </div>
    </div>
  );
}

function CategoriesAdmin({categories,tracks,loading,readOnly,canDelete}:{categories:CategoryRow[];tracks:Track[];loading:boolean;readOnly:boolean;canDelete:boolean}){
 const qc=useQueryClient(),blank={name:"",slug:"",subtitle:"",coverImageUrl:"",sortOrder:0,isActive:true};
 const [form,setForm]=useState(blank),[editingId,setEditingId]=useState<string|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const slugify=(v:string)=>{const map:Record<string,string>={ا:"a",أ:"a",إ:"i",آ:"a",ب:"b",ت:"t",ث:"th",ج:"j",ح:"h",خ:"kh",د:"d",ذ:"dh",ر:"r",ز:"z",س:"s",ش:"sh",ص:"s",ض:"d",ط:"t",ظ:"z",ع:"a",غ:"gh",ف:"f",ق:"q",ك:"k",ل:"l",م:"m",ن:"n",ه:"h",ة:"h",و:"w",ؤ:"w",ي:"y",ى:"a",ئ:"y"};return v.toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640]/g,"").split("").map(ch=>map[ch]??ch).join("").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");};
 const reset=()=>{setForm(blank);setEditingId(null);setMessage("");};
 const save=async()=>{setBusy(true);setMessage("");try{const payload={...form,slug:form.slug||slugify(form.name)||`category-${Date.now()}`};if(editingId)await adminUpdateCategory({data:{...payload,id:editingId}});else await adminAddCategory({data:payload});reset();await Promise.all([qc.invalidateQueries({queryKey:["categories"]}),qc.invalidateQueries({queryKey:["tracks"]})]);setMessage("تم حفظ التصنيف بنجاح.");}catch(e){setMessage(e instanceof Error?e.message:"تعذر حفظ التصنيف.");}finally{setBusy(false);}};
 return <div className="admin-section-stack">
 {!readOnly&&<div className="admin-panel-card admin-form-card"><div className="admin-card-heading"><div><span className="admin-kicker">{editingId?"تعديل تصنيف":"إدارة الأقسام"}</span><h3>{editingId?"تحديث بيانات التصنيف":"إضافة تصنيف جديد"}</h3></div><Settings2 size={20}/></div>
 <div className="admin-form-grid">
 <label>اسم التصنيف<input value={form.name} maxLength={80} onChange={e=>setForm(v=>({...v,name:e.target.value,slug:v.slug||slugify(e.target.value)}))} placeholder="مثلاً: زفات تخرج"/></label>
 <label>الرابط (بالإنجليزية)<input dir="ltr" value={form.slug} maxLength={100} onChange={e=>setForm(v=>({...v,slug:slugify(e.target.value)}))} placeholder="graduation-zafat"/></label>
 <label className="wide">وصف مختصر<input value={form.subtitle} maxLength={180} onChange={e=>setForm(v=>({...v,subtitle:e.target.value}))}/></label>
 <div className="wide"><ImageUploadField label="صورة غلاف التصنيف" value={form.coverImageUrl} onChange={coverImageUrl=>setForm(v=>({...v,coverImageUrl}))}/></div>
 <label>ترتيب الظهور<input type="number" min={0} max={9999} value={form.sortOrder} onChange={e=>setForm(v=>({...v,sortOrder:Number(e.target.value)}))}/></label>
 <label><input type="checkbox" checked={form.isActive} onChange={e=>setForm(v=>({...v,isActive:e.target.checked}))}/> إظهار التصنيف للزوار</label></div>
 <div className="admin-form-actions"><button className="admin-primary" disabled={busy||!form.name.trim()} onClick={()=>void save()}><Plus size={16}/>{busy?"جارٍ الحفظ...":editingId?"حفظ التعديلات":"إضافة التصنيف"}</button>{editingId&&<button className="admin-secondary" onClick={reset} disabled={busy}>إلغاء</button>}{message&&<span className="admin-success">{message}</span>}</div></div>}
 <div className="admin-panel-card"><div className="admin-card-heading"><div><span className="admin-kicker">التصنيفات المنشورة</span><h3>كل التصنيفات <small>({categories.length})</small></h3></div></div>
 {loading?<div className="admin-empty">جارٍ تحميل التصنيفات...</div>:<div className="admin-table">{categories.map((c,index)=>{const used=tracks.filter(t=>t.category===c.name).length;return <div className="admin-table-row" key={c.id}><div className="admin-table-main"><strong>{c.name}</strong><span dir="ltr">/category/{c.slug} · {used} عمل · {c.is_active?"ظاهر للزوار":"مخفي"}</span>{c.subtitle&&<small>{c.subtitle}</small>}</div>
 {!readOnly&&<div className="admin-sort-actions"><button disabled={index===0} aria-label="تحريك التصنيف للأعلى" onClick={async()=>{await adminMoveCategory({data:{id:c.id,direction:"up"}});await qc.invalidateQueries({queryKey:["categories"]});}}><ChevronUp size={15}/></button><button disabled={index===categories.length-1} aria-label="تحريك التصنيف للأسفل" onClick={async()=>{await adminMoveCategory({data:{id:c.id,direction:"down"}});await qc.invalidateQueries({queryKey:["categories"]});}}><ChevronDown size={15}/></button></div>}{!readOnly&&<button className="admin-icon-edit" aria-label="تعديل التصنيف" onClick={()=>{setEditingId(c.id);setForm({name:c.name,slug:c.slug,subtitle:c.subtitle,coverImageUrl:c.cover_image_url,sortOrder:c.sort_order,isActive:c.is_active});setMessage("");}}><Pencil size={15}/></button>}
 {canDelete&&<button className="admin-icon-danger" aria-label="حذف التصنيف" onClick={async()=>{if(!window.confirm(`هل تريد حذف تصنيف «${c.name}»؟`))return;try{await adminDeleteCategory({data:{id:c.id}});await qc.invalidateQueries({queryKey:["categories"]});setMessage("تم حذف التصنيف.");}catch(e){setMessage(e instanceof Error?e.message:"تعذر حذف التصنيف.");}}}><Trash2 size={16}/></button>}</div>;})}{!categories.length&&<div className="admin-empty">لا توجد تصنيفات بعد.</div>}</div>}
 {message&&<p className="admin-inline-error" role="status">{message}</p>}</div></div>;
}
function OrdersBoard({ orders: initialOrders, readOnly }: { orders: OrderRow[]; readOnly: boolean }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrderRow | null>(null);
  const [historyRows, setHistoryRows] = useState<Record<string, Array<{ id: number; old_status: string | null; new_status: string; created_at: string }>>>({});
  const [historyLoading, setHistoryLoading] = useState(false);
  const { data: orders = initialOrders, isLoading, isError, refetch } = useQuery({
    queryKey: ["orders"],
    queryFn: () => adminListOrders(),
    initialData: initialOrders,
  });

  const filteredOrders = orders.filter((order) =>
    (showArchived ? Boolean(order.archived_at) : !order.archived_at) &&
    (statusFilter === "all" || order.status === statusFilter) &&
    (order.order_number + " " + order.name + " " + order.phone + " " + order.work_type + " " + statusLabel(order.status))
      .toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar")),
  );
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const visibleOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

  const openOrder = async (order: OrderRow) => {
    setSelectedOrder(order);
    setHistoryLoading(true);
    try {
      const rows = await adminListOrderHistory({ data: { id: order.id } });
      setHistoryRows((current) => ({ ...current, [order.id]: rows }));
    } catch {
      setHistoryRows((current) => ({ ...current, [order.id]: [] }));
    } finally {
      setHistoryLoading(false);
    }
  };

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`تم نسخ ${label}`);
    } catch {
      toast.error("تعذر النسخ من هذا المتصفح");
    }
  };

  const updateStatus = async (status: string) => {
    if (!selectedOrder || readOnly) return;
    await adminUpdateOrder({ data: { id: selectedOrder.id, status: status as OrderStatus } });
    await qc.invalidateQueries({ queryKey: ["orders"] });
    setSelectedOrder((current) => current ? { ...current, status } : current);
    toast.success("تم تحديث حالة الطلب");
  };

  const deleteOrder = async () => {
    if (!deleteTarget || readOnly) return;
    await adminDeleteOrder({ data: { id: deleteTarget.id } });
    await qc.invalidateQueries({ queryKey: ["orders"] });
    if (selectedOrder?.id === deleteTarget.id) setSelectedOrder(null);
    setDeleteTarget(null);
    toast.success("تم حذف الطلب");
  };

  return (
    <div className="admin-section-stack">
      <div className="admin-section-toolbar">
        <div>
          <span className="admin-kicker">رسائل العملاء</span>
          <h2>الطلبات الواردة <small>({filteredOrders.length})</small></h2>
        </div>
        <div className="admin-order-toolbar-actions">
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="تصفية حسب حالة الطلب">
            <option value="all">كل الحالات</option>
            {Object.entries(STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button className={showArchived ? "admin-primary" : "admin-secondary"} onClick={() => { setShowArchived((value) => !value); setPage(1); }}>
            {showArchived ? "عرض الطلبات النشطة" : "عرض المؤرشفة"}
          </button>
          <input className="admin-order-search" type="search" value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="ابحث بالاسم أو الرقم أو الجوال..." aria-label="البحث في الطلبات" />
          <button className="admin-secondary" onClick={() => exportCsv(orders)}>
            <Download size={15} aria-hidden="true" /> تصدير CSV
          </button>
        </div>
      </div>

      <div className="admin-panel-card admin-orders-panel">
        <AdminDataTable label="قائمة الطلبات">
          <div className="admin-orders-head" role="row">
            <span role="columnheader">العميل والطلب</span><span role="columnheader">تاريخ المناسبة</span><span role="columnheader">الحالة</span><span role="columnheader">الإجراءات</span>
          </div>
          {isLoading ? <AdminSkeleton rows={5} /> : isError ? (
            <AdminEmptyState title="تعذر تحميل الطلبات" description="تحقق من الاتصال ثم حاول مجددًا." action={<button className="admin-secondary" onClick={() => void refetch()}>إعادة المحاولة</button>} />
          ) : visibleOrders.map((order) => (
            <div className="admin-order-table-row" role="row" key={order.id}>
              <div className="admin-order-customer" role="cell">
                <div className="admin-order-avatar">{order.name.slice(0, 1)}</div>
                <div className="admin-table-main">
                  <strong>{order.name}<small>{order.work_type}</small></strong>
                  <span className="admin-order-meta"><bdi dir="ltr">{order.order_number || orderCodeOf(order.details)}</bdi></span>
                  {order.phone && (
                    <div className="admin-order-contact">
                      <a href={`https://wa.me/${waNum(order.phone)}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={13} aria-hidden="true" /> <bdi dir="ltr">{order.phone}</bdi>
                      </a>
                      <button type="button" className="admin-copy-button" onClick={() => void copyValue(order.phone, "رقم الهاتف")} aria-label="نسخ رقم الهاتف"><Copy size={13} /></button>
                    </div>
                  )}
                </div>
              </div>
              <div className="admin-order-date" role="cell">
                <strong>{order.event_date || "غير محدد"}</strong>
                <small>{new Date(order.created_at).toLocaleDateString("ar-SA")}</small>
              </div>
              <div className="admin-order-status-cell" role="cell">
                <StatusBadge status={order.status} />
              </div>
              <div className="admin-order-actions-cell" role="cell">
                <button type="button" className="admin-order-view-button" onClick={() => void openOrder(order)}>
                  <Eye size={15} aria-hidden="true" /> التفاصيل
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="admin-order-menu-trigger" aria-label={`إجراءات الطلب ${order.order_number || order.name}`}>
                      <MoreHorizontal size={18} aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="admin-order-dropdown">
                    <DropdownMenuItem onSelect={() => void openOrder(order)}>عرض التفاصيل</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void copyValue(order.order_number || order.id, "رقم الطلب")}>نسخ رقم الطلب</DropdownMenuItem>
                    {order.phone && <DropdownMenuItem onSelect={() => void copyValue(order.phone, "رقم الهاتف")}>نسخ رقم الهاتف</DropdownMenuItem>}
                    <DropdownMenuSeparator />
                    {!readOnly && <DropdownMenuItem onSelect={async () => {
                      await adminArchiveOrder({ data: { id: order.id, archived: !order.archived_at } });
                      await qc.invalidateQueries({ queryKey: ["orders"] });
                      toast.success(order.archived_at ? "تمت استعادة الطلب" : "تمت أرشفة الطلب");
                    }}>{order.archived_at ? "استعادة الطلب" : "أرشفة الطلب"}</DropdownMenuItem>}
                    {!readOnly && <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(order)}>حذف الطلب</DropdownMenuItem>}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
          {!isLoading && !isError && filteredOrders.length === 0 && (
            <AdminEmptyState title={search ? "لا توجد نتائج مطابقة" : "لا توجد طلبات في هذا القسم"}
              description={search ? "جرّب تغيير كلمات البحث أو مرشحات الحالة." : "ستظهر الطلبات الجديدة هنا عند وصولها."} />
          )}
          {filteredOrders.length > 0 && (
            <div className="admin-pagination">
              <span>عرض {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, filteredOrders.length)} من {filteredOrders.length}</span>
              <div>
                <button className="admin-secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>السابق</button>
                <b className="tabular-nums">{page} / {pageCount}</b>
                <button className="admin-secondary" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>التالي</button>
              </div>
            </div>
          )}
        </AdminDataTable>
      </div>

      <OrderDetailDrawer order={selectedOrder} open={Boolean(selectedOrder)}
        onOpenChange={(open) => { if (!open) setSelectedOrder(null); }}
        readOnly={readOnly}
        onStatusChange={(status) => void updateStatus(status)}
        onNotesSave={async (notes) => {
          if (!selectedOrder || readOnly) return;
          await adminUpdateOrderNotes({ data: { id: selectedOrder.id, notes } });
          await qc.invalidateQueries({ queryKey: ["orders"] });
          setSelectedOrder((current) => current ? { ...current, admin_notes: notes } : current);
          toast.success("تم حفظ الملاحظة الداخلية");
        }}
        historyRows={selectedOrder ? historyRows[selectedOrder.id] ?? [] : []}
        historyLoading={historyLoading} />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent dir="rtl" className="admin-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الطلب نهائيًا؟</AlertDialogTitle>
            <AlertDialogDescription>سيتم حذف الطلب المحدد ولا يمكن التراجع عن هذه العملية.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={() => void deleteOrder()}>تأكيد الحذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function ReviewsAdmin({reviews:initialReviews,readOnly}:{reviews:{id:string;name:string;body:string;city:string|null;status:string}[];readOnly:boolean}) {
 const qc=useQueryClient();
 const {data:reviews=initialReviews}=useQuery({queryKey:["testimonials"],queryFn:()=>adminListReviews(),initialData:initialReviews});
 const [name,setName]=useState(""); const [city,setCity]=useState(""); const [body,setBody]=useState("");
 const add=async()=>{await adminAddReview({data:{name:name.trim(),city:city.trim(),body:body.trim()}});setName("");setCity("");setBody("");await qc.invalidateQueries({queryKey:["testimonials"]});};
 return <div className="admin-section-stack">
  {!readOnly && <div className="admin-panel-card admin-form-card"><div className="admin-card-heading"><div><span className="admin-kicker">صوت العملاء</span><h3>إضافة رأي جديد</h3></div><Users size={20}/></div>
   <div className="admin-form-grid"><label>الاسم<input value={name} onChange={e=>setName(e.target.value)}/></label><label>المدينة<input value={city} onChange={e=>setCity(e.target.value)}/></label><label className="wide">نص الرأي <small>(من عميل حقيقي فقط)</small><textarea value={body} onChange={e=>setBody(e.target.value)}/></label></div>
   <button className="admin-primary" disabled={!name.trim()||!body.trim()} onClick={()=>void add()}><Plus size={16}/> إضافة الرأي</button>
  </div>}
  <div className="admin-panel-card"><div className="admin-card-heading"><div><span className="admin-kicker">مراجعة ونشر الآراء</span><h3>آراء العملاء ({reviews.length})</h3></div></div>
   <div className="admin-reviews-list">{reviews.map(review=><ReviewAdminRow key={review.id} review={review} readOnly={readOnly} onChange={()=>qc.invalidateQueries({queryKey:["testimonials"]})}/>)}</div>
   {reviews.length===0&&<div className="admin-empty">لا توجد آراء منشورة بعد.</div>}
  </div>
 </div>;
}
function ReviewAdminRow({review,readOnly,onChange}:{review:{id:string;name:string;body:string;city:string|null;status:string};readOnly:boolean;onChange:()=>void}) {
 const update=async(status:"approved"|"rejected")=>{await adminUpdateReviewStatus({data:{id:review.id,status}});onChange();};
 const remove=async()=>{if(!window.confirm("حذف هذا الرأي؟"))return;await adminDeleteReview({data:{id:review.id}});onChange();};
 return <div className="admin-review-row"><div className="admin-review-mark">“</div><div><p>{review.body}</p><strong>{review.name}</strong><span>{review.city||"عميل استوديو ليل"} · {review.status==="approved"?"منشور":review.status==="rejected"?"مرفوض":"بانتظار الموافقة"}</span></div>
  <div className="admin-review-actions"><button className="admin-secondary" disabled={readOnly||review.status==="rejected"} onClick={()=>void update("rejected")}>رفض النشر</button><button className="admin-primary" disabled={readOnly||review.status==="approved"} onClick={()=>void update("approved")}><CheckCircle2 size={15}/> موافقة</button><button className="admin-icon-danger" disabled={readOnly} onClick={()=>void remove()} aria-label="حذف الرأي"><Trash2 size={16}/></button></div>
 </div>;
}
