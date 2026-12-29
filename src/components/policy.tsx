import type { ReactNode } from "react";
import { PageHead } from "./page-head";

/** Shared frame of the five policy pages. Text comes from docs/Compliance.md B3. */
export function Policy({ title, version, intro, children }: { title: string; version?: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="wrap">
      <PageHead title={title}><p>{intro}</p></PageHead>
      <div className="prose-width grid gap-8 [&_h2]:mb-2 [&_h2]:text-lg [&_li]:mb-1 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
        {version && <p className="text-sm text-muted">Version {version}. This is not legal advice.</p>}
      </div>
    </div>
  );
}
