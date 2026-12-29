"use client";
import { useFormStatus } from "react-dom";
import { Tilt } from "../motion/tilt";

export function PersonaButton({ value, name, role, does, thing }: { value: string; name: string; role: string; does: string; thing: string }) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get("persona") === value;
  return (
    <Tilt className="h-full [&>*]:h-full">
      <button type="submit" name="persona" value={value} disabled={pending} aria-busy={mine} className="persona">
        <span className="grid gap-0.5"><span className="text-lg font-medium">{name}</span><span className="text-sm text-muted">{mine ? "Logging in…" : role}</span><span className="mt-1.5">{does}</span></span>
        <img src={`/film/${thing}.webp`} alt="" width={480} height={480} />
      </button>
    </Tilt>
  );
}
