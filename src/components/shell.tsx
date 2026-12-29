import Link from "next/link";
import { signOut } from "@/app/login-actions";
import { HOME } from "@/lib/auth/personas";
import type { Session } from "@/lib/auth/claims";
import { ROLE, SYNTHETIC_NOTE } from "@/lib/labels";
import { Icon } from "./icon";
import { DesktopNav, MobileNav } from "./nav";

const HOME_LABEL = { citizen: "My complaints", officer: "Case queue", supervisor: "Case queue", admin: "Admin" } as const;

/** Four panes: two proven, one frosted, one still dark. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 font-semibold tracking-tight whitespace-nowrap">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <rect x="0" y="0" width="9" height="9" rx="1" fill="#2dd4bf" /><rect x="11" y="0" width="9" height="9" rx="1" fill="#f59e0b" fillOpacity="0.75" />
        <rect x="0" y="11" width="9" height="9" rx="1" fill="#334155" /><rect x="11" y="11" width="9" height="9" rx="1" fill="#2dd4bf" fillOpacity="0.55" />
      </svg>
      Glass Wall
    </span>
  );
}

export function SyntheticBanner() {
  return (
    <div className="border-b border-unproven/40 bg-[#2a200f] text-sm">
      <p className="wrap flex min-h-8 items-center gap-2 py-1"><Icon name="alert" size={14} className="shrink-0 text-unproven" />{SYNTHETIC_NOTE}</p>
    </div>
  );
}

export function Header({ session }: { session: Session | null }) {
  const home = session ? { href: HOME[session.user.role], label: HOME_LABEL[session.user.role] } : null;
  return (
    <header className="sticky top-0 z-40">
      <SyntheticBanner />
      <div className="glass relative border-x-0 border-t-0">
        <div className="wrap flex min-h-14 items-center gap-2">
          <Link href="/" className="inline-flex sm:mr-3 min-h-11 items-center"><Logo /></Link>
          <DesktopNav extra={home} />
          <div className="ml-auto flex items-center gap-2">
            {session ? (
              <>
                <p className="text-right text-sm leading-tight whitespace-nowrap">
                  <span className="block font-medium">{session.persona?.name ?? "Demo person"}</span>
                  {session.persona?.name !== ROLE[session.user.role] && <span className="block text-muted">{ROLE[session.user.role]}</span>}
                </p>
                <form action={signOut}><button className="btn btn-small" type="submit"><Icon name="out" size={14} /><span className="max-sm:sr-only">Log out</span></button></form>
              </>
            ) : (
              <Link href="/login" className="btn btn-small"><Icon name="in" size={14} />Log in</Link>
            )}
            <MobileNav extra={home} />
          </div>
        </div>
      </div>
    </header>
  );
}

const POLICIES = [["/privacy", "Privacy"], ["/terms", "Terms"], ["/grievance", "Grievance contact"], ["/accessibility", "Accessibility"], ["/data-disclosure", "Data and services"]] as const;

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-night">
      <div className="wrap grid gap-6 py-10 md:grid-cols-[1fr_auto]">
        <div className="grid gap-3">
          <Logo />
          <p className="prose-width text-sm text-muted">
            Synthetic demo data. This is not legal advice and not a real grievance service. It has no connection to CPGRAMS or any government system. Only essential cookies, no tracking.
          </p>
          <p className="text-sm text-muted">Built by Team DEV BYTES for Incursion 2027.</p>
        </div>
        <nav aria-label="Policies">
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {POLICIES.map(([href, label]) => <li key={href}><Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-muted underline decoration-line underline-offset-4 hover:text-text">{label}</Link></li>)}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
