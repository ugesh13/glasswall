import type { ReactNode } from "react";

/** The top of a page on its own band. `action` is the main thing to do here and stands at the right end. */
export function PageHead({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="band mb-12 flex flex-wrap items-end justify-between gap-6 pt-14 pb-12">
      <div className="grid gap-4">
        <h1 className="max-w-[24ch] text-2xl">{title}</h1>
        {children && <div className="prose-width grid gap-3 text-lg text-muted">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ tone = "info", icon, children, role }: { tone?: "info" | "proven" | "unproven" | "breach" | "quiet"; icon: ReactNode; children: ReactNode; role?: "status" | "alert" }) {
  return <div className={`notice tone-${tone}`} role={role}>{icon}<div className="grid min-w-0 gap-1">{children}</div></div>;
}
