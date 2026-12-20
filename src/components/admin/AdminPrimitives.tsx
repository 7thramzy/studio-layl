"use client";

import { useEffect, useState, type ElementType, type ReactNode } from "react";
import { Copy, FileAudio, Package, Phone, CalendarDays, Music2, ClipboardList, History } from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];

const statusTone: Record<string, string> = {
  new: "new",
  contacted: "info",
  in_progress: "progress",
  awaiting_review: "review",
  revision_requested: "revision",
  ready: "ready",
  delivered: "done",
  cancelled: "cancelled",
};

const statusNames: Record<string, string> = {
  new: "جديد",
  contacted: "تم التواصل",
  in_progress: "قيد التنفيذ",
  awaiting_review: "بانتظار المراجعة",
  revision_requested: "مطلوب تعديل",
  ready: "جاهز للتسليم",
  delivered: "تم التسليم",
  cancelled: "ملغي",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`admin-status-badge is-${statusTone[status] ?? "neutral"}`}>
      <i aria-hidden="true" />
      {statusNames[status] ?? status}
    </span>
  );
}

export function KpiCard({
  icon: Icon,
  label,
  value,
  note,
  tone = "gold",
}: {
  icon: ElementType;
  label: string;
  value: string;
  note: string;
  tone?: "gold" | "green" | "blue" | "rose";
}) {
  return (
    <article className={`admin-stat-card admin-kpi-card tone-${tone}`}>
      <div className="admin-stat-icon"><Icon size={18} aria-hidden="true" /></div>
      <span>{label}</span>
      <strong className="tabular-nums">{value}</strong>
      <small>{note}</small>
    </article>
  );
}

export function AdminSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="admin-skeleton-list" aria-label="جارٍ تحميل البيانات" aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <div className="admin-skeleton-row" key={index}>
          <span />
          <div><i /><i /></div>
          <b />
        </div>
      ))}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-empty-state">
      <span className="admin-empty-icon"><FileAudio size={22} aria-hidden="true" /></span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="admin-order-detail-line">
      <span>{label}</span>
      <strong>{value?.trim() || "غير محدد"}</strong>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <button
      type="button"
      className="admin-copy-button"
      aria-label={`نسخ ${label}`}
      title={`نسخ ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast.success(`تم نسخ ${label}`);
        } catch {
          toast.error("تعذر النسخ من هذا المتصفح");
        }
      }}
    >
      <Copy size={14} aria-hidden="true" />
    </button>
  );
}

export function OrderDetailDrawer({
  order,
  open,
  onOpenChange,
  readOnly,
  onStatusChange,
  onNotesSave,
  historyRows,
  historyLoading,
}: {
  order: OrderRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly: boolean;
  onStatusChange: (status: string) => void;
  onNotesSave: (notes: string) => Promise<void>;
  historyRows: Array<{ id: number; old_status: string | null; new_status: string; created_at: string }>;
  historyLoading: boolean;
}) {

  const [notesDraft, setNotesDraft] = useState(order?.admin_notes ?? "");
  const [notesSaving, setNotesSaving] = useState(false);
  useEffect(() => {
    setNotesDraft(order?.admin_notes ?? "");
  }, [order?.id, order?.admin_notes]);
  if (!order) return null;
  const phoneDigits = order.phone.replace(/\D/g, "");
  const whatsappPhone = phoneDigits.startsWith("0") ? "966" + phoneDigits.slice(1) : phoneDigits;
  const items = Array.isArray(order.items)
    ? order.items as Array<{ title?: string; category?: string; quantity?: number; unitPrice?: number; lineTotal?: number }>
    : [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" dir="rtl" className="admin-order-drawer">
        <SheetHeader className="admin-order-drawer-header">
          <div className="admin-order-drawer-heading">
            <span className="admin-kicker">ملف الطلب</span>
            <SheetTitle>تفاصيل الطلب</SheetTitle>
            <SheetDescription>
              {order.order_number || order.id}
            </SheetDescription>
          </div>
          <StatusBadge status={order.status} />
        </SheetHeader>

        <div className="admin-order-drawer-body">
          <section className="admin-order-detail-section">
            <h3><ClipboardList size={16} /> بيانات العميل</h3>
            <DetailLine label="اسم العميل" value={order.name} />
            <DetailLine label="رقم الطلب" value={order.order_number || order.id} />
            <div className="admin-order-detail-line">
              <span>رقم الهاتف</span>
              <div className="admin-detail-inline">
                <bdi dir="ltr">{order.phone || "غير محدد"}</bdi>
                {order.phone && <CopyButton value={order.phone} label="رقم الهاتف" />}
                {order.phone && (
                  <a className="admin-copy-button" href={`https://wa.me/${whatsappPhone}`} target="_blank" rel="noopener noreferrer" aria-label="التواصل عبر واتساب">
                    <Phone size={14} />
                  </a>
                )}
              </div>
            </div>
            <DetailLine label="الدولة" value={order.country} />
          </section>

          <section className="admin-order-detail-section">
            <h3><CalendarDays size={16} /> المناسبة والتنفيذ</h3>
            <DetailLine label="نوع العمل" value={order.work_type} />
            <DetailLine label="المناسبة" value={order.occasion} />
            <DetailLine label="تاريخ المناسبة" value={order.event_date} />
            <DetailLine label="العروس" value={order.bride_name} />
            <DetailLine label="المعرس" value={order.groom_name} />
            <DetailLine label="طريقة التنفيذ" value={order.execution_mode} />
          </section>

          <section className="admin-order-detail-section">
            <h3><Music2 size={16} /> مواصفات العمل</h3>
            <DetailLine label="النسخة" value={order.version} />
            <DetailLine label="الإضافات" value={order.addons?.join("، ")} />
            <DetailLine label="المرجع" value={order.reference} />
            <div className="admin-order-long-detail">
              <span>التفاصيل والكلمات والملاحظات</span>
              <p>{order.details?.trim() || "لا توجد تفاصيل إضافية."}</p>
            </div>
          </section>

          <section className="admin-order-detail-section">
            <h3><Package size={16} /> محتويات الطلب</h3>
            {items.length ? (
              <div className="admin-order-drawer-items">
                {items.map((item, index) => (
                  <div key={index}>
                    <span>{item.title || item.category || `عنصر ${index + 1}`} × {item.quantity ?? 1}</span>
                    <strong className="tabular-nums">{Number(item.lineTotal ?? 0).toLocaleString("ar-SA")} ر.س</strong>
                  </div>
                ))}
              </div>
            ) : <p className="admin-detail-muted">لا توجد عناصر سلة مرتبطة بهذا الطلب.</p>}
            <div className="admin-order-total">
              <span>الإجمالي</span>
              <strong className="tabular-nums">{Number(order.total_amount || 0).toLocaleString("ar-SA")} ر.س</strong>
            </div>
            <p className="admin-detail-muted">حالة الدفع غير مسجلة كحقل مستقل في بيانات الطلب الحالية.</p>
          </section>

          <section className="admin-order-detail-section">
            <h3><FileAudio size={16} /> المرفقات والصوت</h3>
            <p className="admin-detail-muted">لا يوجد حقل مرفقات أو رابط صوت مستقل ضمن سجل الطلب الحالي. أي رابط مرجعي محفوظ يظهر ضمن تفاصيل العمل أعلاه.</p>
          </section>

          <section className="admin-order-detail-section">
            <h3><History size={16} /> سجل حالة الطلب</h3>
            {historyLoading ? <p className="admin-detail-muted">جارٍ تحميل سجل الحالة...</p> : historyRows.length ? (
              <div className="admin-order-history-list">
                {historyRows.map((row) => (
                  <div key={row.id}>
                    <strong>{row.old_status ? statusNames[row.old_status] ?? row.old_status : "إنشاء الطلب"} ← {statusNames[row.new_status] ?? row.new_status}</strong>
                    <small>{new Date(row.created_at).toLocaleString("ar-SA")}</small>
                  </div>
                ))}
              </div>
            ) : <p className="admin-detail-muted">لا يوجد سجل سابق لتغييرات الحالة.</p>}
          </section>

          <section className="admin-order-detail-section">
            <h3>ملاحظة داخلية</h3>
            {readOnly ? (
              <p className="admin-order-note-view">{order.admin_notes?.trim() || "لا توجد ملاحظات داخلية."}</p>
            ) : (
              <>
                <textarea className="admin-order-note-editor" value={notesDraft} maxLength={2000}
                  onChange={(event) => setNotesDraft(event.target.value)}
                  placeholder="أضف ملاحظة داخلية لا تظهر للعميل..." aria-label="ملاحظة داخلية للطلب" />
                <button type="button" className="admin-note-save" disabled={notesSaving || notesDraft === (order.admin_notes ?? "")}
                  onClick={async () => {
                    setNotesSaving(true);
                    try { await onNotesSave(notesDraft); }
                    finally { setNotesSaving(false); }
                  }}>
                  {notesSaving ? "جارٍ الحفظ..." : "حفظ الملاحظة"}
                </button>
              </>
            )}
          </section>
        </div>

        <div className="admin-order-drawer-footer">
          <label htmlFor="admin-order-status">تحديث حالة الطلب</label>
          <select
            id="admin-order-status"
            value={order.status}
            disabled={readOnly}
            onChange={(event) => onStatusChange(event.target.value)}
          >
            {Object.entries(statusNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </SheetContent>
    </Sheet>
  );
}
