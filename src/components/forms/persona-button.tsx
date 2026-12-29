"use client";
import { useFormStatus } from "react-dom";
import type { IconName } from "@/lib/labels";
import { Icon } from "../icon";

export function PersonaButton({ value, name, role, does, icon }: { value: string; name: string; role: string; does: string; icon: IconName }) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get("persona") === value;
  return (
    <button type="submit" name="persona" value={value} disabled={pending} aria-busy={mine}
      className="grid h-full w-full grid-cols-[auto_1fr] items-start gap-x-3.5 px-6 py-5 text-left transition-colors hover:bg-white/5 focus-visible:-outline-offset-2 disabled:opacity-60">
      <Icon name={icon} size={20} className="mt-1 text-muted" />
      <span className="grid gap-0.5"><span className="text-lg font-medium">{name}</span><span className="text-sm text-muted">{mine ? "Logging in…" : role}</span><span className="mt-1">{does}</span></span>
    </button>
  );
}
