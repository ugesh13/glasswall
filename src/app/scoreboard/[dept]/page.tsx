import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicCaseTable } from "@/components/case-table";
import { FlagWindow } from "@/components/flag-list";
import { Icon } from "@/components/icon";
import { Notice, PageHead } from "@/components/page-head";
import { Pager } from "@/components/pager";
import { ProofBar, ProofLegend } from "@/components/proof-bar";
import { WeeklyChart } from "@/components/weekly-chart";
import { now } from "@/lib/clock";
import { formatCount, formatDate, formatHours, formatPct } from "@/lib/format";
import { FLAG_NOTE, STATUS } from "@/lib/labels";
import { publicRead, type Search, searchOf } from "@/lib/public-read";
import { patterns, publicComplaints, scoreboard, weekly } from "@/lib/services/public";
import { STATUSES, type Status } from "@/lib/state-machine";
import { DeptCode } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Department" };
export const dynamic = "force-dynamic";
const PAGE = 20;

export default async function Department({ params, searchParams }: { params: Promise<{ dept: string }>; searchParams: Search }) {
  const code = DeptCode.safeParse((await params).dept.toUpperCase());
  if (!code.success) notFound();
  const query = await searchOf(searchParams);
  const page = Math.min(500, Math.max(1, Math.trunc(Number(query.page)) || 1));
  const status = STATUSES.find((s) => s === query.status) ?? null;

  const { row, flags, weeks, cases } = await publicRead(async (tx) => {
    const at = await now(tx);
    return {
      row: (await scoreboard(tx)).rows.find((r) => r.code === code.data), flags: await patterns(tx, code.data), weeks: await weekly(tx, code.data),
      cases: await publicComplaints(tx, at, { dept: code.data, status, offset: (page - 1) * PAGE, limit: PAGE + 1 }),
    };
  });
  if (!row) notFound();
  const hrefOf = (p: number) => `/scoreboard/${code.data}?${new URLSearchParams({ ...(status && { status }), page: String(p) })}#cases`;

  return (
    <div className="wrap">
      <PageHead title={row.department}>
        <p>{formatCount(row.proven)} of {formatCount(row.filed)} complaints are proven resolved. <Link href="/scoreboard" className="link">Compare all departments</Link></p>
      </PageHead>

      <section aria-label="Results" className="grid gap-5">
        <ProofBar row={row} tall />
        <ProofLegend />
        <dl className="window mt-3 grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-muted">Closure-verification rate</dt><dd className="num text-xl font-medium">{formatPct(row.closureVerificationRate)}</dd></div>
          <div><dt className="text-muted">Time limit missed</dt><dd className="num text-xl font-medium">{formatPct(row.slaBreachPct)}</dd></div>
          <div><dt className="text-muted">Closures rejected</dt><dd className="num text-xl font-medium">{formatPct(row.rejectedPct)}</dd></div>
          <div><dt className="text-muted">Typical time to proven</dt><dd className="num text-xl font-medium">{row.median_hours_to_proven === null ? "no data" : formatHours(row.median_hours_to_proven)}</dd></div>
        </dl>
      </section>

      {weeks.length > 1 && (
        <section aria-labelledby="weeks" className="grid gap-5 pt-16">
          <div className="prose-width grid gap-2">
            <h2 id="weeks" className="text-xl">Closed against proven, by filing week</h2>
            <p className="text-muted">The space between the lines is work that was closed but not confirmed. The newest weeks are lower because those cases are still running.</p>
          </div>
          <div className="panel"><WeeklyChart weeks={weeks.map((w) => ({ label: formatDate(w.week_start.getTime()).slice(0, -5), closed: w.closed, proven: w.proven, filed: w.filed, rejected: w.rejected }))} /></div>
        </section>
      )}

      <section aria-labelledby="flags" className="grid gap-5 pt-16">
        <div className="prose-width grid gap-2"><h2 id="flags" className="text-xl">Flags for review</h2><p className="text-muted">{FLAG_NOTE}</p></div>
        {flags.length > 0 ? <FlagWindow flags={flags} showKind inDepartment /> : <Notice tone="proven" icon={<Icon name="check" />}>Nothing in this department stands out right now.</Notice>}
      </section>

      <section aria-labelledby="cases" className="grid gap-5 pt-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 id="cases" className="text-xl">Cases, newest first</h2>
          <form action={`/scoreboard/${code.data}#cases`} className="flex flex-wrap items-end gap-3">
            <div className="field"><label htmlFor="status" className="text-sm">Status</label>
              <select id="status" name="status" className="input min-w-56" defaultValue={status ?? ""}><option value="">All</option>{STATUSES.map((s: Status) => <option key={s} value={s}>{STATUS[s].label}</option>)}</select></div>
            <button type="submit" className="btn">Show</button>
          </form>
        </div>
        {cases.length > 0 ? <PublicCaseTable cases={cases.slice(0, PAGE)} caption="Cases of this department" /> : <Notice tone="quiet" icon={<Icon name="search" />}><p>No cases here. <Link href={`/scoreboard/${code.data}#cases`} className="link">Show all cases</Link></p></Notice>}
        <Pager page={page} more={cases.length > PAGE} hrefOf={hrefOf} label="Pages of cases" />
      </section>
    </div>
  );
}
