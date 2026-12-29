import type { ReactNode } from "react";

export function PageHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="grid gap-4 pt-14 pb-10">
      <h1 className="text-2xl">{title}</h1>
      {children && <div className="prose-width grid gap-3 text-lg text-muted">{children}</div>}
    </div>
  );
}

export function Notice({ tone = "info", icon, children, role }: { tone?: "info" | "proven" | "unproven" | "breach" | "quiet"; icon: ReactNode; children: ReactNode; role?: "status" | "alert" }) {
  return <div className={`notice tone-${tone}`} role={role}>{icon}<div className="grid min-w-0 gap-1">{children}</div></div>;
}
