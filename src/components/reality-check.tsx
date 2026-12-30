import Link from "next/link";
import type { ReactNode } from "react";
import { toMs } from "@/lib/clock";
import { formatCount, formatDate, formatPct } from "@/lib/format";
import type { RealityCheck, RealityRow } from "@/lib/services/reality";
import { Icon } from "./icon";
import { Notice } from "./page-head";
import { TableScroll } from "./table-scroll";

const share = (part: number, whole: number) => formatPct(whole > 0 ? (part / whole) * 100 : null);
const day = (d: string) => formatDate(toMs(`${d}T00:00:00Z`));

function RealTable({ name, first, rows }: { name: string; first: string; rows: RealityRow[] }) {
  return (
    <div className="grid gap-3">
    <h3 className="text-base font-medium">{name}</h3>
    <TableScroll name={name}>
      <table className="table min-w-[44rem]">
        <caption className="sr-only">{name}, real public data</caption>
        <thead><tr><th scope="col">{first}</th><th scope="col" className="right">Filed</th><th scope="col" className="right">Marked closed</th><th scope="col" className="right">Closed ones that were rated</th><th scope="col" className="right">Ratings with one star</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.name}>
            <th scope="row" className="!text-base !font-normal !text-text">{r.name}</th>
            <td className="num right">{formatCount(r.filed)}</td><td className="num right">{share(r.closed, r.filed)}</td><td className="num right">{share(r.rated, r.closed)}</td>
            <td className="num right whitespace-nowrap">{r.one_star === null ? <span className="text-muted">too few</span> : <>{share(r.one_star, r.rated)} <span className="text-muted">of {formatCount(r.rated)}</span></>}</td>
          </tr>
        ))}</tbody>
      </table>
    </TableScroll>
    </div>
  );
}

/** Real data stands in its own section with its own heading, so nobody can mix it up with the demo cases. */
export function RealityCheckSection({ data, view }: { data: RealityCheck | null; view: "years" | "places" }) {
  if (!data) return <Frame><Notice tone="quiet" icon={<Icon name="search" />}>The real data is not loaded.</Notice></Frame>;
  const { totals: t, source: s } = data;
  return (
    <Frame>
      {view === "years" ? (
        <>
          <dl className="window sm:grid-cols-3">
            <div><dt className="text-muted">Complaints filed</dt><dd className="num text-2xl font-medium">{formatCount(t.filed)}</dd></div>
            <div><dt className="text-muted">Marked closed by the authority</dt><dd className="num text-2xl font-medium">{share(t.closed, t.filed)}</dd></div>
            <div><dt className="text-muted">Closed ones with a rating from the citizen</dt><dd className="num text-2xl font-medium">{share(t.rated, t.closed)}</dd></div>
          </dl>
          <p className="prose-width">{share(t.one_star, t.rated)} of those ratings gave one star. For the other {share(t.closed - t.rated, t.closed)} of closed complaints, this data holds no answer from the citizen at all. That missing answer is what Glass Wall asks for before a case counts as resolved.</p>
          <RealTable name={`Real complaints per year (${data.years[0]?.name} starts on ${day(s.period_from)}, ${data.years.at(-1)?.name} ends on ${day(s.period_to)})`} first="Year filed" rows={data.years} />
          <p><Link href="/patterns#reality" className="link">See the real data by category and ward</Link></p>
        </>
      ) : (
        <>
          <RealTable name={`The 10 largest of ${data.categoryCount} categories`} first="Category" rows={data.categories} />
          <RealTable name={`The 10 wards with the most complaints, of ${data.wardCount} ward names`} first="Ward, as written in the data" rows={data.wards} />
          <p><Link href="/scoreboard#reality" className="link">See the real data by year</Link></p>
        </>
      )}
      <div className="grid gap-x-10 gap-y-4 text-sm text-muted md:grid-cols-2">
        <div className="grid content-start gap-2">
          <h3 className="font-medium text-text">What this data cannot tell</h3>
          <ul className="grid list-disc gap-1 pl-5">
            <li>It has no closing date, so nobody can say how long a complaint took.</li>
            <li>Few people rate, and unhappy people may rate more often. The share of one-star ratings is not the share of bad work.</li>
            <li>Ward maps changed several times, last in 2025 with the Greater Bengaluru Authority. Old and new ward names stand side by side.</li>
            <li>{`"Marked closed" is the authority's own status. This data holds no proof of the work.`}</li>
          </ul>
        </div>
        <div className="grid content-start gap-2">
          <h3 className="font-medium text-text">Source</h3>
          <p><a href={s.page_url} className="link">{s.name}</a>, from the public portal of BBMP. Complaints filed {day(s.period_from)} to {day(s.period_to)}, copied on {day(s.retrieved_on)}. {formatCount(s.rows_read)} entries read, {formatCount(s.rows_dropped)} left out because of impossible dates.</p>
          <p>Licence: <a href={s.licence_url} className="link">{s.licence}</a>. Our counts are offered under the same licence: <a href="/data/bbmp-ward-stats.csv" className="link" download>download the table (CSV, 1 MB)</a>. It holds no names, remarks or single complaints.</p>
        </div>
      </div>
    </Frame>
  );
}

const Frame = ({ children }: { children: ReactNode }) => (
  <section aria-labelledby="reality" className="grid gap-6 pt-20">
    <div className="prose-width grid gap-2">
      <h2 id="reality" className="text-xl">Bengaluru reality check (real public data)</h2>
      <p className="text-muted">Everything above is our synthetic demo. This part is real: counts from Sahaaya 2.0, the complaint portal of the city of Bengaluru. We are not connected to BBMP or any government office.</p>
    </div>
    {children}
  </section>
);
