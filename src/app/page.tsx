import Link from "next/link";
import type { ReactNode } from "react";
import { StatusChip } from "@/components/chips";
import { CustodyBar } from "@/components/custody-bar";
import { type Beat, Film } from "@/components/film/film";
import { FlagWindow } from "@/components/flag-list";
import { Icon } from "@/components/icon";
import { ProofBar, ProofLegend } from "@/components/proof-bar";
import { WallLegend } from "@/components/wall/legend";
import { StaticWall } from "@/components/wall/static-wall";
import { now } from "@/lib/clock";
import { formatCount, refSlug } from "@/lib/format";
import { FLAG_NOTE, REASON } from "@/lib/labels";
import { publicRead } from "@/lib/public-read";
import { exampleCase, patterns, publicCase, scoreboard, wall } from "@/lib/services/public";
import type { Status } from "@/lib/state-machine";

export const dynamic = "force-dynamic";

/** The story of the film. The chips are the real states of a case, and the reasons are the ones the audit gives. */
const CASE = "Example: streetlight, pole 4521";
function Part({ status, title, children }: { status: Status; title: string; children: ReactNode }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted"><StatusChip status={status} />{CASE}</p>
      <h2 className="text-2xl max-[899px]:text-xl">{title}</h2>
      <div className="grid gap-3 text-muted min-[900px]:text-lg min-[900px]:leading-normal">{children}</div>
    </>
  );
}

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

  const wallNote = `Each pane is a case, ${panes.length} taken evenly from all ${formatCount(total.filed)}, newest on the right.`;
  const beats: Beat[] = [
    { name: "The wall", tone: "quiet", content: (
      <>
        <h1 className="text-[2.75rem] leading-[1.02] tracking-[-0.035em] min-[900px]:text-3xl">Closed is not resolved.</h1>
        <p className="max-w-[27rem] text-muted min-[900px]:text-lg">Departments can close a complaint without fixing it. Glass Wall keeps every case in view until the citizen confirms the fix.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/login" className="btn btn-main">Try the demo</Link>
          <Link href="/scoreboard" className="btn">See the scoreboard</Link>
        </div>
        <div className="grid gap-2 max-[899px]:hidden"><p className="text-sm text-muted">{wallNote}</p><WallLegend /></div>
        <p className="film-cue text-sm text-muted">Scroll to look behind one closed case.</p>
      </>
    ) },
    { name: "The closure", tone: "unproven", content: (
      <Part status="closure_submitted" title="On paper, this streetlight is fixed">
        <p>The officer closed the case with two words: “Work done.” In most portals the story ends here, and nobody outside can see what is behind the glass.</p>
      </Part>
    ) },
    { name: "The audit", tone: "info", content: (
      <Part status="closure_returned" title="First, an AI audit reads the remark">
        <p>It checks the text against the complaint and sends this one back to the officer, with its reasons:</p>
        <ul className="grid gap-1.5">{(["VAGUE_ACTION", "BOILERPLATE", "NO_EVIDENCE"] as const).map((r) => <li key={r} className="flex items-center gap-2.5 text-navy"><Icon name="cross" size={16} className="shrink-0 text-breach" />{REASON[r]}</li>)}</ul>
      </Part>
    ) },
    { name: "The citizen looks", tone: "unproven", content: (
      <Part status="awaiting_citizen_verification" title="Then the person who lives there looks">
        <p>A better remark can pass an audit, so the audit never has the last word. Asha lives under this lamp. She checks it herself, and it is still dark.</p>
      </Part>
    ) },
    { name: "The rejection", tone: "breach", content: (
      <Part status="rejected_reopened" title="“No, it is not fixed”">
        <p>One answer breaks the closure. The case goes one level higher, and the department gets half the original time to do it properly.</p>
      </Part>
    ) },
    { name: "The proof", tone: "proven", content: (
      <Part status="resolved_confirmed" title="Now it is proven">
        <p>The lamp is on, and Asha has confirmed it. No officer, supervisor or admin can turn a pane clear.</p>
      </Part>
    ) },
    { name: "The gap", tone: "unproven", content: (
      <>
        <h2 id="gap" className="text-2xl max-[899px]:text-xl"><span className="num">{formatCount(gap)}</span> closed cases that no citizen has confirmed</h2>
        <dl className="grid grid-cols-2 gap-x-8">
          <div><dt className="text-muted">Closed by departments</dt><dd className="num text-xl font-semibold">{formatCount(total.closed)}</dd></div>
          <div><dt className="text-muted">Proven resolved</dt><dd className="num text-xl font-semibold">{formatCount(total.proven)}</dd></div>
        </dl>
        <p className="text-sm text-muted">{wallNote} The frosted ones are closed, not proven.</p>
        <p><Link href="/scoreboard" className="btn">Compare the departments</Link></p>
      </>
    ) },
  ];

  return (
    <>
      <Film panes={panes} beats={beats} still={<StaticWall panes={panes} />} />

      <section aria-labelledby="states" className="wrap grid gap-6 py-20">
        <h2 id="states" className="text-xl">What became of {formatCount(total.filed)} complaints</h2>
        <div className="draw"><ProofBar row={total} tall /></div>
        <ProofLegend row={total} />
        <p><Link href="/how-it-works" className="link">Read the rules, time limits and safeguards</Link></p>
      </section>

      {story && (
        <section aria-labelledby="story" className="bg-alt py-20"><div className="wrap grid gap-8">
          <div className="prose-width grid gap-3">
            <h2 id="story" className="text-xl">Anyone can see who held a case, and for how long</h2>
            <p className="text-muted">This {story.case.category.toLowerCase()} case was closed, the citizen rejected it, and it was fixed on the second try. The public sees every holder and every hour, but no name and no complaint text.</p>
          </div>
          <CustodyBar draw custody={story.custody} events={story.timeline} filedAt={story.case.filedAt} now={story.at} />
          <p><Link href={`/case/${refSlug(story.case.refNo)}`} className="link">Open the full record of this case</Link></p>
        </div></section>
      )}

      {picked.length > 0 && (
        <section aria-labelledby="flags" className="wrap grid gap-8 py-20">
          <div className="prose-width grid gap-3">
            <h2 id="flags" className="text-xl">Slow desks and doubtful closures stand out</h2>
            <p className="text-muted">The system compares departments, officers and zones and marks what needs a second look. {FLAG_NOTE}</p>
          </div>
          <FlagWindow flags={picked} showKind />
          <p><Link href="/patterns" className="link">See all {flags.length} flags</Link></p>
        </section>
      )}

      <section aria-labelledby="try" className="invite -mb-24">
        <img src="/photo/assembly.webp" alt="" width={1500} height={1080} loading="lazy" decoding="async" />
        <div className="wrap">
          <div className="invite-pane">
            <h2 id="try" className="text-xl">Play both sides of one case</h2>
            <p>File a complaint as a citizen. Then close it as the officer, and see what happens when the citizen says no.</p>
            <p><Link href="/login" className="btn btn-main">Choose a person</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
