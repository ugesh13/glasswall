import type { Metadata } from "next";
import Link from "next/link";
import { patternOf } from "@/components/flag-list";
import { Icon } from "@/components/icon";
import { Notice, PageHead } from "@/components/page-head";
import { ProofBar, ProofLegend } from "@/components/proof-bar";
import { RealityCheckSection } from "@/components/reality-check";
import { RefSearch } from "@/components/ref-search";
import { Skyline } from "@/components/skyline";
import { TableScroll } from "@/components/table-scroll";
import { DAY, now } from "@/lib/clock";
import { formatCount, formatPct, isoDay } from "@/lib/format";
import { publicRead, type Search, searchOf } from "@/lib/public-read";
import { patterns, phoneCounts, scoreboard, type ScoreboardRow } from "@/lib/services/public";
import { realityCheck } from "@/lib/services/reality";
import { DateRange } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Scoreboard", description: "How many closed complaints each department can prove in our synthetic demo, and what real BBMP data says about closed complaints." };
export const dynamic = "force-dynamic";

/** `best` says which end of the scale is good, so the first click on a column shows the worst first. */
const COLUMNS = [
  { key: "filed", label: "Filed", best: "none", show: (r: ScoreboardRow) => formatCount(r.filed) },
  { key: "provenPct", label: "Proven", best: "high", show: (r: ScoreboardRow) => formatPct(r.provenPct) },
  { key: "closedUnprovenPct", label: "Closed, not proven", best: "low", show: (r: ScoreboardRow) => formatPct(r.closedUnprovenPct) },
  { key: "rejectedPct", label: "Closures rejected", best: "low", show: (r: ScoreboardRow) => formatPct(r.rejectedPct) },
  { key: "auditFlaggedPct", label: "Closures flagged by audit", best: "low", show: (r: ScoreboardRow) => formatPct(r.auditFlaggedPct) },
  { key: "slaBreachPct", label: "Time limit missed", best: "low", show: (r: ScoreboardRow) => formatPct(r.slaBreachPct) },
  { key: "closureVerificationRate", label: "Closure-verification rate", best: "high", show: (r: ScoreboardRow) => formatPct(r.closureVerificationRate) },
] as const;
type Key = (typeof COLUMNS)[number]["key"];

export default async function Scoreboard({ searchParams }: { searchParams: Search }) {
  const { from, to, sort, dir } = await searchOf(searchParams);
  const range = DateRange.safeParse({ from, to });
  const { board, flags, at, real, phone } = await publicRead(async (tx) => ({ board: await scoreboard(tx, range.success ? range.data : {}), flags: await patterns(tx), at: await now(tx), real: await realityCheck(tx), phone: await phoneCounts(tx) }));
  const { rows, total } = board;
  const column = COLUMNS.find((c) => c.key === sort);
  const up = dir === "asc";
  const sorted = column ? [...rows].sort((a, b) => ((a[column.key] ?? -1) - (b[column.key] ?? -1)) * (up ? 1 : -1)) : rows;
  const keep = range.success ? { ...(from && { from }), ...(to && { to }) } : {};
  const link = (key: Key, best: string) => {
    const next = column?.key === key ? (up ? "desc" : "asc") : best === "high" ? "asc" : "desc";
    return `/scoreboard?${new URLSearchParams({ ...keep, sort: key, dir: next })}#departments`;
  };
  const flagsOf = (code: string) => [...new Map(flags.filter((f) => f.scope === "department" && f.dept_code === code).map((f) => [f.kind, f])).values()];

  return (
    <div className="wrap">
      <PageHead title="How many closures can each department prove?">
        <p>A case counts as proven only after the citizen confirms the fix.</p>
      </PageHead>

      {total.filed > 0 && (
        <section aria-label="Departments as columns of glass" className="grid gap-2">
          <p className="prose-width text-muted">Each column holds all complaints of one department, sorted by the share that citizens confirmed as fixed. Choose one to open it.</p>
          <Skyline rows={rows} />
          <ProofLegend />
        </section>
      )}

      <section aria-label="Totals" className="grid gap-5 pt-14">
        <dl className="window sm:grid-cols-3">
          <div><dt className="text-muted">Filed</dt><dd className="num text-2xl font-medium">{formatCount(total.filed)}</dd></div>
          <div><dt className="text-muted">Closed by departments</dt><dd className="num text-2xl font-medium">{formatCount(total.closed)}</dd></div>
          <div>
            <dt className="text-muted">Proven resolved</dt>
            <dd><span className="num text-2xl font-medium">{formatCount(total.proven)}</span><span className="mt-1 flex items-center gap-1.5 text-sm"><Icon name="alert" size={14} className="text-unproven" />{formatCount(total.closed - total.proven)} closed cases are not proven</span></dd>
          </div>
        </dl>
        <div className="draw"><ProofBar row={total} tall /></div>
      </section>

      {phone && !from && !to && (
        <section aria-labelledby="by-phone" className="grid gap-4 pt-14">
          <div className="prose-width grid gap-1.5"><h2 id="by-phone" className="text-lg">Reported by phone</h2><p className="text-muted">These cases are part of the totals above. The caller proves a fix with a second <a href="/call" className="link">call</a>.</p></div>
          <dl className="window sm:grid-cols-3">
            <div><dt className="text-muted">Filed by voice</dt><dd className="num text-xl font-medium">{formatCount(phone.filed)}</dd></div>
            <div><dt className="text-muted">Claimed closed</dt><dd className="num text-xl font-medium">{formatCount(phone.closed)}</dd></div>
            <div><dt className="text-muted">Proven by the caller</dt><dd className="num text-xl font-medium">{formatCount(phone.proven)}</dd></div>
          </dl>
        </section>
      )}

      <section aria-labelledby="departments" className="grid gap-5 pt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <h2 id="departments" className="text-xl">Departments</h2>
          <form action="/scoreboard" className="flex flex-wrap items-end gap-3" aria-label="Filter by filing date">
            {column && <><input type="hidden" name="sort" value={column.key} /><input type="hidden" name="dir" value={up ? "asc" : "desc"} /></>}
            <div className="field"><label htmlFor="from" className="text-sm">Filed from</label><input id="from" name="from" type="date" className="input" defaultValue={from} min={isoDay(at - 400 * DAY)} max={isoDay(at)} /></div>
            <div className="field"><label htmlFor="to" className="text-sm">Filed until</label><input id="to" name="to" type="date" className="input" defaultValue={to} min={isoDay(at - 400 * DAY)} max={isoDay(at)} /></div>
            <button type="submit" className="btn">Apply dates</button>
            {(from || to) && <Link href="/scoreboard" prefetch={false} className="btn">Clear dates</Link>}
          </form>
        </div>
        {!range.success && <Notice tone="breach" role="alert" icon={<Icon name="alert" />}>Those dates are not valid, so all dates are shown.</Notice>}
        {total.filed === 0 ? (
          <Notice tone="quiet" icon={<Icon name="search" />}><p>No complaints were filed between these dates. <Link href="/scoreboard" className="link">Show all dates</Link></p></Notice>
        ) : (
          <TableScroll name="Department table">
            <table className="table min-w-[70rem]">
              <caption className="sr-only">Results per department. Select a column heading to sort.</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-[17rem]">Department</th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" className="right" aria-sort={column?.key === c.key ? (up ? "ascending" : "descending") : undefined}>
                      <Link href={link(c.key, c.best)} prefetch={false} scroll={false} className="inline-flex min-h-6 items-end justify-end gap-1 text-right hover:text-text">
                        {c.label}{column?.key === c.key && <Icon name="chevron" size={14} className={`shrink-0 ${up ? "rotate-180" : ""}`} />}
                      </Link>
                    </th>
                  ))}
                  <th scope="col">Flags</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr key={r.code}>
                    <th scope="row">
                      <Link href={`/scoreboard/${r.code}`} prefetch={false} className="mb-2 inline-block text-base font-medium text-text underline decoration-line underline-offset-4 hover:decoration-current">{r.department}</Link>
                      <ProofBar row={r} />
                    </th>
                    {COLUMNS.map((c) => <td key={c.key} className="num right">{c.show(r)}</td>)}
                    <td>
                      <ul className="grid gap-1 text-sm whitespace-nowrap">
                        {flagsOf(r.code).map((f) => <li key={f.kind} className="flex items-center gap-1.5"><Icon name={patternOf(f.kind)?.icon ?? "flag"} size={14} className="shrink-0 text-unproven" />{patternOf(f.kind)?.name}</li>)}
                        {flagsOf(r.code).length === 0 && <li className="text-muted">None</li>}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </section>

      <div className="grid gap-12 pt-16 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="read" className="grid content-start gap-4">
          <h2 id="read" className="text-lg">How to read this</h2>
          <dl className="grid gap-3 [&_dd]:text-muted">
            <div><dt className="font-medium">Closed, not proven</dt><dd>The department says it is done. The citizen has not answered yet, or did not answer within 7 days. Silence never counts as satisfied.</dd></div>
            <div><dt className="font-medium">Closures rejected and flagged</dt><dd>Shares of all closures submitted. One case can have several closures.</dd></div>
            <div><dt className="font-medium">Closure-verification rate</dt><dd>Of the cases the department closed, how many a citizen confirmed.</dd></div>
            <div><dt className="font-medium">Supported by the audit</dt><dd>{formatCount(total.audit_supported)} of the {formatCount(total.closed_unverified)} closed cases without an answer had a closure that the audit found genuine. They still count as not proven.</dd></div>
          </dl>
        </section>
        <RefSearch />
      </div>

      <RealityCheckSection data={real} view="years" />
    </div>
  );
}
