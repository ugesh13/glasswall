import type { Metadata } from "next";
import Link from "next/link";
import { FlagWindow } from "@/components/flag-list";
import { Icon } from "@/components/icon";
import { Notice, PageHead } from "@/components/page-head";
import { FLAG_NOTE, PATTERN } from "@/lib/labels";
import { PATTERN_KINDS } from "@/lib/patterns";
import { publicRead, type Search, searchOf } from "@/lib/public-read";
import { patterns } from "@/lib/services/public";

export const metadata: Metadata = { title: "Patterns", description: "Departments, officers and zones with chronic delays or doubtful closures. Synthetic data." };
export const dynamic = "force-dynamic";

export default async function Patterns({ searchParams }: { searchParams: Search }) {
  const { kind } = await searchOf(searchParams);
  const flags = await publicRead((tx) => patterns(tx));
  const kinds = PATTERN_KINDS.filter((k) => flags.some((f) => f.kind === k));
  const picked = kinds.find((k) => k === kind);
  const tab = (active: boolean) => `btn btn-small ${active ? "btn-main" : ""}`;
  return (
    <div className="wrap">
      <PageHead title="Who needs a second look?">
        <p>Chronic delays come first, then closures that citizens often reject. {FLAG_NOTE}</p>
      </PageHead>
      {flags.length === 0 ? <Notice tone="proven" icon={<Icon name="check" />}>No department, officer or zone stands out right now.</Notice> : (
        <>
          <nav aria-label="Kinds of flags"><ul className="flex flex-wrap gap-2">
            <li><Link href="/patterns" prefetch={false} scroll={false} aria-current={picked ? undefined : "true"} className={tab(!picked)}>All {flags.length}</Link></li>
            {kinds.map((k) => <li key={k}><Link href={`/patterns?kind=${k}`} prefetch={false} scroll={false} aria-current={picked === k ? "true" : undefined} className={tab(picked === k)}><Icon name={PATTERN[k].icon} size={14} />{PATTERN[k].name} {flags.filter((f) => f.kind === k).length}</Link></li>)}
          </ul></nav>
          {(picked ? [picked] : kinds).map((k) => (
            <section key={k} aria-labelledby={k} className="grid gap-4 pt-12">
              <div className="prose-width grid gap-1"><h2 id={k} className="flex items-center gap-2.5 text-xl"><Icon name={PATTERN[k].icon} size={20} className="text-unproven" />{PATTERN[k].name}</h2><p className="text-muted">{PATTERN[k].means}</p></div>
              <FlagWindow flags={flags.filter((f) => f.kind === k)} />
            </section>
          ))}
        </>
      )}
      <p className="prose-width pt-12 text-sm text-muted">Only groups with at least 15 cases are compared, so a few unlucky cases cannot raise a flag. Officers appear under a code. <Link href="/how-it-works#patterns" className="link">See every rule and limit</Link></p>
    </div>
  );
}
