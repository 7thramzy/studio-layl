import type { ReactNode } from "react";

export function AdminDataTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="admin-data-table-scroll" role="region" aria-label={label} tabIndex={0}>
      <div className="admin-orders-table" role="table">{children}</div>
    </div>
  );
}
