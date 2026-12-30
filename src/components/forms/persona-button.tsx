"use client";
import { useFormStatus } from "react-dom";
import { Icon } from "../icon";

export function PersonaButton({ value, name, role, does }: { value: string; name: string; role: string; does: string }) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get("persona") === value;
  return (
    <button type="submit" name="persona" value={value} disabled={pending} aria-busy={mine} className="person">
      <Person name={name} role={role} does={mine ? "Logging in…" : does} />
      <Icon name="in" size={18} />
    </button>
  );
}

/** Who it is and what they do. The same for the people who log in and for the public, who do not need to. */
export const Person = ({ name, role, does }: { name: string; role: string; does: string }) => (
  <span className="grid gap-0.5"><span className="flex flex-wrap items-baseline gap-x-2.5"><span className="text-lg font-semibold">{name}</span>{role !== name && <span className="text-sm text-muted">{role}</span>}</span><span className="text-muted">{does}</span></span>
);
