import Link from "next/link";
import { CustodyBar } from "@/components/custody-bar";
import { FlagWindow } from "@/components/flag-list";
import { ProofBar, ProofLegend } from "@/components/proof-bar";
import { GlassWall } from "@/components/wall/glass-wall";
import { WallLegend } from "@/components/wall/legend";
import { StaticWall } from "@/components/wall/static-wall";
import { now } from "@/lib/clock";
import { formatCount, refSlug } from "@/lib/format";
import { FLAG_NOTE } from "@/lib/labels";
import { publicRead } from "@/lib/public-read";
import { exampleCase, patterns, publicCase, scoreboard, wall } from "@/lib/services/public";

export const dynamic = "force-dynamic";

const STEPS = [
  { title: "The department submits a closure", text: "The officer writes what was done and adds evidence. That is a claim, so the case is not resolved yet." },
  { title: "An AI audit reads it", text: "Empty phrases, wrong places and answers to a different problem go back to the officer, with the reasons." },
  { title: "The citizen decides", text: "Only a citizen can turn a case into “proven resolved”. If they say it is not fixed, it reopens one level higher." },
];

export default async function Home() {
  const { board, panes, flags, story } = await publicRead(async (tx) => {
    const ref = await exampleCase(tx);
    const at = await now(tx);
    return { board: await scoreboard(tx), panes: await wall(tx, 120), flags: await patterns(tx), story: ref ? { at, ...(await publicCase(tx, at, ref))! } : null };
  });
  const { total } = board;
  const gap = total.closed - total.proven;
  const delays = flags.filter((f) => f.kind === "CHRONIC_DELAY" && f.scope !== "officer").slice(0, 2);
  const picked = [...delays, ...flags.filter((f) => f.kind === "HIGH_REJECTION").slice(0, 1)];

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-line bg-night">
        <GlassWall panes={panes} still={<StaticWall panes={panes} />} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(90deg,#070c17_0%,rgb(7_12_23/0.94)_34%,rgb(7_12_23/0.3)_54%,transparent_66%)] min-[900px]:block" />
        <div className="wrap pointer-events-none relative grid content-center gap-7 py-12 min-[900px]:min-h-[min(46rem,calc(100dvh-10rem))] min-[900px]:py-20">
          <div className="grid gap-6 min-[900px]:max-w-[34rem]">
            <h1 className="headline text-[2.75rem] leading-[1.05] tracking-[-0.035em] min-[900px]:text-3xl">Closed is not resolved.</h1>
            <p className="max-w-[27rem] text-lg text-text/90">
              Departments can close a complaint without fixing it. Glass Wall keeps every case in view until the citizen confirms the fix.
            </p>
            <div className="pointer-events-auto flex flex-wrap gap-3">
              <Link href="/login" className="btn btn-main">Try the demo</Link>
              <Link href="/scoreboard" className="btn">See the scoreboard</Link>
            </div>
          </div>
          <div className="grid gap-2 min-[900px]:absolute min-[900px]:inset-x-6 min-[900px]:bottom-6">
            <p className="max-w-md text-sm text-muted">Each pane is a case, {panes.length} taken evenly from all {formatCount(total.filed)}, newest on the right.<span className="hidden min-[900px]:inline"> Point at a pane to see it, click to open it.</span></p>
            <WallLegend />
          </div>
        </div>
      </section>

      <section aria-labelledby="gap" className="wrap grid gap-8 pt-16">
        <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1fr_auto]">
          <h2 id="gap" className="max-w-[24ch] text-2xl">{formatCount(gap)} closed cases that no citizen has confirmed</h2>
          <dl className="grid grid-cols-2 gap-x-10">
            <div><dt className="text-muted">Closed by departments</dt><dd className="num text-xl font-medium">{formatCount(total.closed)}</dd></div>
            <div><dt className="text-muted">Proven resolved</dt><dd className="num text-xl font-medium">{formatCount(total.proven)}</dd></div>
          </dl>
        </div>
        <div className="grid gap-4"><ProofBar row={total} tall /><ProofLegend /></div>
      </section>

      <section aria-labelledby="steps" className="wrap grid gap-8 pt-24">
        <h2 id="steps" className="text-xl">What has to happen before a case counts as resolved</h2>
        <ol className="window md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid content-start gap-3 md:py-7">
              <p className="num text-lg text-muted" aria-hidden="true">{i + 1}</p>
              <h3 className="text-lg">{s.title}</h3>
              <p className="text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
        <p><Link href="/how-it-works" className="link">Read the full rules, time limits and safeguards</Link></p>
      </section>

      {story && (
        <section aria-labelledby="story" className="wrap grid gap-6 pt-24">
          <div className="prose-width grid gap-3">
            <h2 id="story" className="text-xl">Anyone can see who held a case, and for how long</h2>
            <p className="text-muted">This {story.case.category.toLowerCase()} case was closed, the citizen rejected it, and it was fixed on the second try. The public sees every holder and every hour, but no name and no complaint text.</p>
          </div>
          <CustodyBar custody={story.custody} events={story.timeline} filedAt={story.case.filedAt} now={story.at} />
          <p><Link href={`/case/${refSlug(story.case.refNo)}`} className="link">Open case <span className="num">{story.case.refNo}</span></Link></p>
        </section>
      )}

      {picked.length > 0 && (
        <section aria-labelledby="flags" className="wrap grid gap-6 pt-24">
          <div className="prose-width grid gap-3">
            <h2 id="flags" className="text-xl">Slow desks and doubtful closures stand out</h2>
            <p className="text-muted">The system compares departments, officers and zones and marks what needs a second look. {FLAG_NOTE}</p>
          </div>
          <FlagWindow flags={picked} showKind />
          <p><Link href="/patterns" className="link">See all {flags.length} flags</Link></p>
        </section>
      )}
    </>
  );
}
