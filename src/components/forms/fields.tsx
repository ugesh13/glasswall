"use client";
import { type ReactNode, useId } from "react";
import { Icon } from "../icon";
import { Notice } from "../page-head";
import type { Failure } from "./use-api";

/** A label, a control, a hint and an error that screen readers read together. */
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | undefined; children: (props: { id: string; "aria-describedby": string | undefined; "aria-invalid": boolean }) => ReactNode }) {
  const id = useId();
  const about = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
      {children({ id, "aria-describedby": about, "aria-invalid": !!error })}
      {error && <p id={`${id}-error`} className="field-error"><Icon name="alert" size={14} />{error}</p>}
    </div>
  );
}

/** What went wrong, in words, with a number the team can look up. Field errors sit next to their field instead. */
export function FormError({ failure }: { failure: Failure | null }) {
  if (!failure) return null;
  return (
    <Notice tone="breach" role="alert" icon={<Icon name="alert" />}>
      <p>{failure.fields ? "Please correct the marked fields." : failure.message}</p>
      {failure.requestId && !failure.fields && failure.code === "INTERNAL" && <p className="text-sm text-muted">Request <span className="num">{failure.requestId}</span></p>}
    </Notice>
  );
}

/** Always in the page, so a screen reader hears the text when it changes. */
export function LiveText({ children }: { children: ReactNode }) {
  return <p role="status" aria-live="polite" className={children ? "flex items-start gap-2" : "sr-only"}>{children}</p>;
}
