import Link from "next/link";
import { signOut } from "@/app/login-actions";
import { HOME } from "@/lib/auth/personas";
import type { Session } from "@/lib/auth/claims";
import { REAL_NOTE, ROLE, SYNTHETIC_NOTE } from "@/lib/labels";
import { Icon } from "./icon";
import { DesktopNav, MobileNav } from "./nav";

const HOME_LABEL = { citizen: "My complaints", officer: "Case queue", supervisor: "Case queue", admin: "Admin" } as const;

/** Four panes: two clear, one frosted, one still open. */
export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight whitespace-nowrap">
      <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
        <rect x="0" y="0" width="9" height="9" rx="1" fill={light ? "#fff" : "#142b49"} /><rect x="11" y="0" width="9" height="9" rx="1" fill={light ? "#5b7391" : "#b9c7d6"} />
        <rect x="0" y="11" width="9" height="9" rx="1" fill={light ? "#5b7391" : "#b9c7d6"} /><rect x="11" y="11" width="9" height="9" rx="1" fill={light ? "#2bb3a5" : "#0d9488"} />
      </svg>
      Glass Wall
    </span>
  );
}

export function SyntheticBanner() {
  return (
    <div className="bg-navy text-sm text-white">
      <p className="wrap flex min-h-8 items-center gap-2 py-1"><Icon name="alert" size={14} className="shrink-0 text-[#f0c374]" /><span>{SYNTHETIC_NOTE} <span className="max-lg:hidden">{REAL_NOTE}</span></span></p>
    </div>
  );
}

export function Header({ session }: { session: Session | null }) {
  const home = session ? { href: HOME[session.user.role], label: HOME_LABEL[session.user.role] } : null;
  return (
    <header className="sticky top-0 z-40">
      <SyntheticBanner />
      <div className="glass relative border-x-0 border-t-0">
        <div className="wrap flex min-h-16 items-center gap-2">
          <Link href="/" className="inline-flex sm:mr-3 min-h-11 items-center"><Logo /></Link>
          <DesktopNav extra={home} />
          <div className="ml-auto flex items-center gap-2">
            {session ? (
              <>
                <p className="text-right text-sm leading-tight whitespace-nowrap">
                  <span className="block font-medium">{session.persona?.name ?? "Demo person"}</span>
                  {session.persona?.name !== ROLE[session.user.role] && <span className="block text-muted max-[359px]:sr-only">{ROLE[session.user.role]}</span>}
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
    <footer className="on-navy mt-24 bg-navy text-white">
      <div className="wrap grid gap-8 py-12 md:grid-cols-[1fr_auto]">
        <div className="grid gap-3">
          <Logo light />
          <p className="prose-width text-sm text-[#c3d0df]">
            {SYNTHETIC_NOTE} {REAL_NOTE} This is not legal advice and not a real grievance service. It has no connection to CPGRAMS or any government system. Only essential cookies, no tracking.
          </p>
          <p className="text-sm text-[#c3d0df]">Built by Team DEV BYTES for Incursion 2027.</p>
        </div>
        <nav aria-label="Policies">
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {POLICIES.map(([href, label]) => <li key={href}><Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-[#c3d0df] underline decoration-white/30 underline-offset-4 hover:text-white">{label}</Link></li>)}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
