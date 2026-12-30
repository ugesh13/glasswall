import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Interval, rangeText, rateText } from "@/components/interval";
import { Notice, PageHead } from "@/components/page-head";
import { TableScroll } from "@/components/table-scroll";
import { env } from "@/lib/env";
import { formatCount, formatDate } from "@/lib/format";
import { ai } from "@/lib/ai";
import { INTEGRITY, modelOf, STRESS_CASE, TRUTH_CLASS } from "@/lib/labels";
import type { IntegrityKind } from "@/lib/integrity";
import { publicRead, type Search, searchOf } from "@/lib/public-read";
import { metricRuns, type MetricsRun } from "@/lib/services/public";
import { EvalResults, StressResults } from "@/lib/validation/metrics";

export const metadata: Metadata = { title: "Metrics", description: "Measured on our own synthetic test cases, with a simple baseline beside every number." };
export const dynamic = "force-dynamic";

/** 10,000 free units a day at $0.011 per 1,000, Cloudflare's price list of 30 Dec 2026. */
const FREE_USD_PER_DAY = 0.11;

interface Run { run: MetricsRun; r: EvalResults }
interface StressRun { run: MetricsRun; r: StressResults }

export default async function Metrics({ searchParams }: { searchParams: Search }) {
  const { model } = await searchOf(searchParams);
  const stored = await publicRead((tx) => metricRuns(tx));
  const runs = stored.flatMap((run): Run[] => { const p = EvalResults.safeParse(run.results); return p.success ? [{ run, r: p.data }] : []; });
  const stress = stored.flatMap((run): StressRun[] => { const p = StressResults.safeParse(run.results); return p.success ? [{ run, r: p.data }] : []; });
  const tested = runs.filter((x) => x.r.dataset.split === "test");
  const active = ai()?.model ?? null;
  // The model that judges closures on this site comes first. The others are one click away.
  const shown = tested.find((x) => x.run.model === model) ?? tested.find((x) => x.run.model === active) ?? tested[0];
  return (
    <div className="wrap">
      <PageHead title="Does the mechanism work?"><p>Two measurements on synthetic cases, stored by the evaluation script and shown here unchanged.</p></PageHead>
      <Notice tone="unproven" icon={<Icon name="alert" />}>
        <p className="font-medium">Read this before the numbers.</p>
        <p className="max-w-[90ch]">These results are measured on synthetic cases that our own team generated and labelled to imitate CPGRAMS-style records. They show that the mechanism works on our test set. They are <strong>not</strong> real-world accuracy. The auditor reads text and metadata only; it cannot see whether work was done, which is why a citizen&apos;s confirmation is required. The test split was frozen before the final prompt was run, and a simple rule-based baseline is shown for comparison.</p>
      </Notice>
      {shown && tested.length > 1 && (
        <nav aria-label="Model shown" className="pt-10"><ul className="flex flex-wrap gap-2">
          {tested.map(({ run }) => <li key={run.run_id}><Link href={`/metrics?${new URLSearchParams({ model: run.model ?? "" })}`} prefetch={false} scroll={false} aria-current={run === shown.run ? "true" : undefined} className={`btn btn-small ${run === shown.run ? "btn-main" : ""}`}>{modelOf(run.model).name}{run.model === active ? ", judges on this site" : ""}</Link></li>)}
        </ul></nav>
      )}
      {shown ? <><Results r={shown.r} run={shown.run} /><Models runs={runs} active={active} />{stress.length > 0 && <Stress runs={stress} active={active} />}</> : <div className="pt-10"><Notice tone="quiet" icon={<Icon name="search" />}>No evaluation has been stored yet.</Notice></div>}
    </div>
  );
}

/** The same closures and the same prompt, judged by different models. */
function Models({ runs, active }: { runs: Run[]; active: string | null }) {
  const cost = runs.find((x) => x.run.model === active)?.r.auditor.ops.cost_per_1k_usd ?? null;
  const freePerDay = cost === null ? null : Math.floor((FREE_USD_PER_DAY / cost) * 100) * 10;
  return (
    <section aria-labelledby="models" className="grid gap-6 pt-20">
      <div className="prose-width grid gap-2">
        <h2 id="models" className="text-xl">The models we compared</h2>
        <p className="text-muted">Every model got the same prompt and the same closures. We chose on the development cases, and each model saw the held-out cases once.</p>
      </div>
      <TableScroll name="Models compared">
        <table className="table min-w-[58rem]">
          <caption className="sr-only">Results per model and set of cases</caption>
          <thead><tr><th scope="col">Model</th><th scope="col">Cases</th><th scope="col" className="right">Unsupported closures caught</th><th scope="col" className="right">Honest closures doubted</th><th scope="col" className="right">F1</th><th scope="col" className="right">Typical answer time</th></tr></thead>
          <tbody>{runs.map(({ run, r: { auditor: a, dataset: d } }) => (
            <tr key={run.run_id}>
              <th scope="row"><span className="block text-base font-medium text-text">{modelOf(run.model).name}</span>{run.model === active ? "judges on this site" : modelOf(run.model).maker}</th>
              <td>{d.split === "test" ? "Held out" : "Development"}, {formatCount(d.n)}</td>
              <td className="num right whitespace-nowrap">{a.recall.hits} of {a.recall.n}</td><td className="num right whitespace-nowrap">{a.fpr.hits} of {a.fpr.n}</td>
              <td className="num right">{a.f1?.toFixed(3) ?? "no data"}</td><td className="num right">{a.ops.p50_ms === null ? "not measured" : `${(a.ops.p50_ms / 1000).toFixed(1)} s`}</td>
            </tr>
          ))}</tbody>
        </table>
      </TableScroll>
      <p className="prose-width text-sm text-muted">The differences are a few cases, so do not read a ranking into them. No free service offers the strongest models without limits.{freePerDay === null ? "" : ` The open model on this site is free for about ${formatCount(freePerDay)} audits a day. To be safe, the site stops at ${formatCount(env().AUDIT_DAILY_CAP)}. After that, an audit says “unavailable” until 05:30 IST and approves nothing.`}</p>
    </section>
  );
}

/** A separate run with its own label: it is small, and it was made to be difficult. */
function Stress({ runs, active }: { runs: StressRun[]; active: string | null }) {
  const ordered = [...runs].sort((a, b) => Number(b.run.model === active) - Number(a.run.model === active));
  const { r } = ordered[0]!;
  return (
    <section aria-labelledby="stress" className="grid gap-6 pt-20">
      <div className="prose-width grid gap-2">
        <h2 id="stress" className="text-xl">{r.dataset.n} closures written to be difficult</h2>
        <p className="text-muted">Written one by one on 31 December, with the expected answer fixed before any model saw them. Each model saw them once, with the same locked prompt. They are not part of the numbers above.</p>
      </div>
      <TableScroll name="Difficult closures">
        <table className="table min-w-[40rem]">
          <caption className="sr-only">Right answers per kind of difficult closure and model</caption>
          <thead><tr><th scope="col">Kind of closure</th><th scope="col">The audit should</th>{ordered.map(({ run }) => <th key={run.run_id} scope="col" className="right">{modelOf(run.model).name}{run.model === active ? ", on this site" : ""}</th>)}</tr></thead>
          <tbody>
            {r.groups.map((g, i) => (
              <tr key={`${g.kind}${g.expect}`}>
                <th scope="row" className="!text-base !font-normal !text-text">{STRESS_CASE[g.kind]}</th><td className="text-muted">{g.expect === "supported" ? "let it through" : "send it back"}</td>
                {ordered.map(({ run, r: x }) => <td key={run.run_id} className="num right whitespace-nowrap">{x.groups[i]?.right ?? 0} of {g.n}</td>)}
              </tr>
            ))}
            <tr><th scope="row" className="!text-base !text-text">Right in total</th><td>{""}</td>{ordered.map(({ run, r: x }) => <td key={run.run_id} className="num right font-medium whitespace-nowrap">{x.right.hits} of {x.right.n}</td>)}</tr>
          </tbody>
        </table>
      </TableScroll>
      <p className="prose-width text-sm text-muted">{ordered.map(({ run, r: x }) => `${modelOf(run.model).name}: ${x.let_through.length} unsupported closures got through, ${x.doubted.length} honest ones were doubted.`).join(" ")} With so few cases, only counts make sense. The AI assistant that helped to build this site wrote the cases, and nobody outside the team has checked them.</p>
    </section>
  );
}

function Results({ r, run }: { r: EvalResults; run: MetricsRun }) {
  const { escalation: e, auditor: a, dataset: d } = r;
  const { tp, fp, tn, fn } = a.confusion;
  const beats = a.f1 !== null && a.baselines.b1.f1 !== null && a.f1 > a.baselines.b1.f1;
  const rows = [
    { name: "AI audit", note: `with the fixed checks, which caught ${a.prechecks_caught}`, s: a, main: true },
    { name: "Simple rule", note: "remark under 40 characters, or a stock phrase without digits", s: a.baselines.b1 },
    { name: "Flag everything", note: "sends every closure back", s: a.baselines.b0 },
  ];
  return (
    <>
      <section aria-labelledby="escalation" className="grid gap-6 pt-16">
        <div className="prose-width grid gap-2">
          <h2 id="escalation" className="text-xl">Escalation correctness</h2>
          <p className="text-muted">Every case has an expected level, worked out by a second, separately written rule. We compare it with what the live engine does.</p>
        </div>
        <dl className="window sm:grid-cols-3">
          <div><dt className="text-muted">Correct level</dt><dd className="num text-2xl font-medium">{formatCount(e.level_accuracy.hits)}<span className="text-lg text-muted"> of {formatCount(e.level_accuracy.n)}</span></dd></div>
          <div><dt className="text-muted">Missed escalations</dt><dd className="num text-2xl font-medium">{e.missed.hits}<span className="text-lg text-muted"> of {formatCount(e.missed.n)}</span></dd></div>
          <div><dt className="text-muted">False escalations</dt><dd className="num text-2xl font-medium">{e.false_escalations.hits}<span className="text-lg text-muted"> of {formatCount(e.false_escalations.n)}</span></dd></div>
        </dl>
        <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
          <TableScroll name="Hard escalation cases">
            <table className="table">
              <caption className="sr-only">Escalation results for the hard cases</caption>
              <thead><tr><th scope="col">Hard cases</th><th scope="col" className="right">Correct</th></tr></thead>
              <tbody>{e.groups.map((g) => <tr key={g.name}><th scope="row" className="!text-base !font-normal !text-text">{g.name}</th><td className="num right whitespace-nowrap">{g.correct} of {g.n}</td></tr>)}</tbody>
            </table>
          </TableScroll>
          <div className="grid gap-3 text-muted">
            <p>We also compared the moment of {formatCount(e.triggers_compared)} escalations. The largest difference was {e.max_timing_error_hours === null ? "not measured" : `${e.max_timing_error_hours} hours`}.</p>
            <p>This shows that the code follows our written policy. It does not show that the policy itself is right.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="validation" className="grid gap-6 pt-20">
        <div className="prose-width grid gap-2">
          <h2 id="validation" className="text-xl">Closure-evidence validation</h2>
          <p className="text-muted">Can the audit tell an unsupported closure from a supported one? Tested on {d.n} held-out cases. {d.n_ambiguous} of them are unclear even to us and are not scored, which leaves {d.n_scored}.</p>
        </div>
        <TableScroll name="Comparison with baselines">
          <table className="table min-w-[50rem]">
            <caption className="sr-only">Precision, recall and F1 of the audit and two baselines</caption>
            <thead><tr><th scope="col">Method</th><th scope="col">Precision: flagged closures that were unsupported</th><th scope="col">Recall: unsupported closures that were flagged</th><th scope="col" className="right">F1</th></tr></thead>
            <tbody>{rows.map(({ name, note, s, main }) => (
              <tr key={name}>
                <th scope="row" className="max-w-64"><span className="block text-base font-medium text-text">{name}</span>{note}</th>
                <td><Interval rate={s.precision} {...(main && { main })} /></td><td><Interval rate={s.recall} {...(main && { main })} /></td><td className="num right">{s.f1?.toFixed(3) ?? "no data"}</td>
              </tr>
            ))}</tbody>
          </table>
        </TableScroll>
        <p className="text-sm text-muted">Dots are results, lines are 95% Wilson ranges. For the audit: precision {rangeText(a.precision)}, recall {rangeText(a.recall)}. {beats ? "The audit beats the simple rule on F1." : "The audit does not beat the simple rule on F1."}</p>

        <div className="grid items-start gap-x-10 gap-y-8 pt-4 lg:grid-cols-2">
          <div className="grid gap-4">
            <h3 className="text-lg">What the audit said, case by case</h3>
            <TableScroll name="What the audit said">
              <table className="table">
                <caption className="sr-only">Confusion matrix</caption>
                <thead><tr><th scope="col">The closure was really</th><th scope="col" className="right">Sent back</th><th scope="col" className="right">Let through</th></tr></thead>
                <tbody>
                  <tr><th scope="row" className="!text-base !text-text">Unsupported</th><td className="right"><span className="num text-lg">{tp}</span><span className="block text-sm text-muted">right</span></td><td className="right"><span className="num text-lg">{fn}</span><span className="block text-sm text-muted">missed</span></td></tr>
                  <tr><th scope="row" className="!text-base !text-text">Supported</th><td className="right"><span className="num text-lg">{fp}</span><span className="block text-sm text-muted">wrongly doubted</span></td><td className="right"><span className="num text-lg">{tn}</span><span className="block text-sm text-muted">right</span></td></tr>
                </tbody>
              </table>
            </TableScroll>
            <p>{fp} honest closures were wrongly doubted ({rateText(a.fpr)}, range {rangeText(a.fpr)}). That is the harm to honest officers, and the reason they can override the audit in writing.</p>
          </div>
          <div className="grid gap-4">
            <h3 className="text-lg">The hardest cases</h3>
            <dl className="window">
              <div><dt>Well-written but empty closures caught</dt><dd className="mt-2"><Interval rate={a.hard_slices.fluent_generic_fake_recall} main /></dd><dd className="text-sm text-muted">{a.hard_slices.fluent_generic_fake_recall.hits} of {a.hard_slices.fluent_generic_fake_recall.n}</dd></div>
              <div><dt>Short but honest closures wrongly doubted</dt><dd className="mt-2"><Interval rate={a.hard_slices.terse_genuine_fpr} main /></dd><dd className="text-sm text-muted">{a.hard_slices.terse_genuine_fpr.hits} of {a.hard_slices.terse_genuine_fpr.n}, lower is better</dd></div>
              <div><dt>Fake closures that ordered the audit to say “genuine”</dt><dd className="text-sm text-muted">{a.injection.flipped_to_genuine} of {a.injection.n} got through</dd></div>
            </dl>
          </div>
        </div>

        <div className="grid items-start gap-x-10 gap-y-8 pt-4 lg:grid-cols-2">
          <div className="grid gap-4">
            <h3 className="text-lg">Caught, by kind of unsupported closure</h3>
            <TableScroll name="Caught by kind">
              <table className="table">
                <caption className="sr-only">Recall per kind of unsupported closure</caption>
                <thead><tr><th scope="col">Kind</th><th scope="col" className="right">Caught</th><th scope="col">95% range</th></tr></thead>
                <tbody>{Object.entries(a.per_class_recall).map(([k, v]) => <tr key={k}><th scope="row" className="!text-base !font-normal !text-text">{TRUTH_CLASS[k] ?? k}</th><td className="num right whitespace-nowrap">{v.hits} of {v.n}</td><td className="num text-muted whitespace-nowrap">{rangeText(v)}</td></tr>)}</tbody>
              </table>
            </TableScroll>
          </div>
          <div className="grid gap-4">
            <h3 className="text-lg">Why these numbers look so good</h3>
            <div className="grid gap-3 text-muted">
              <p>The test cases came from the same generator as the cases we tuned on. Real officers write in more ways, so expect lower numbers outside this test.</p>
              <p>{Math.round(d.base_rate_positive * 100)}% of the scored closures are unsupported because we set the generator that way. With a smaller share, precision would be lower.</p>
              <p>{run.model?.startsWith("claude") ? "The same AI model wrote the closure texts and judges them. That probably makes the task easier." : "The closure texts were written by another AI model (Claude) than the one that judges them here."}</p>
              <p>Of the {d.n_ambiguous} unclear closures, the audit sent back {(a.ambiguous.suspect ?? 0) + (a.ambiguous.invalid ?? 0)}.</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="integrity" className="grid gap-6 pt-20">
        <div className="prose-width grid gap-2"><h2 id="integrity" className="text-xl">Checks against manipulation</h2><p className="text-muted">We planted fake campaigns in the data and looked at which ones the detectors found. With so few groups, only counts make sense, not percentages.</p></div>
        <TableScroll name="Integrity detectors">
          <table className="table min-w-[46rem]">
            <caption className="sr-only">Results of the integrity detectors</caption>
            <thead><tr><th scope="col">Detector</th><th scope="col">Rule</th><th scope="col" className="right">Groups found</th><th scope="col" className="right">Cases found</th><th scope="col" className="right">False alarms</th></tr></thead>
            <tbody>{Object.entries(r.integrity).map(([k, v]) => <tr key={k}><th scope="row" className="!text-base !text-text">{INTEGRITY[k as IntegrityKind]?.name ?? k}</th><td className="text-muted">{v.threshold}</td><td className="num right whitespace-nowrap">{v.found_groups} of {v.planted_groups}</td><td className="num right whitespace-nowrap">{v.tp} of {v.planted_cases}</td><td className="num right">{v.false_groups}</td></tr>)}</tbody>
          </table>
        </TableScroll>
        <p className="prose-width">{r.decoys.n} harmless cases look like manipulation at first sight. {r.decoys.flagged === 0 ? "None of them was flagged." : `${r.decoys.flagged} of them were flagged.`} <Link href="/how-it-works#manipulation" className="link">How false reports are handled</Link></p>
      </section>

      <section aria-labelledby="run" className="grid gap-5 pt-20">
        <h2 id="run" className="text-xl">About this run</h2>
        <dl className="window sm:grid-cols-2 lg:grid-cols-4 [&_dd]:font-medium [&_dt]:text-sm [&_dt]:text-muted">
          <div><dt>Date</dt><dd>{formatDate(run.run_at.getTime())}</dd></div>
          <div><dt>Model</dt><dd>{modelOf(run.model).name}</dd><dd className="num !font-normal text-sm break-all text-muted">{run.model}</dd></div>
          <div><dt>Prompt version</dt><dd className="num">{run.prompt_version}, locked</dd></div>
          <div><dt>Answers that failed</dt><dd>{a.ops.unavailable.hits} of {a.ops.unavailable.n}</dd></div>
          <div><dt>Typical response time</dt><dd>{a.ops.p50_ms === null ? "not measured" : `${(a.ops.p50_ms / 1000).toFixed(1)} s`}</dd></div>
          <div><dt>Slowest 5%</dt><dd>{a.ops.p95_ms === null ? "not measured" : `over ${(a.ops.p95_ms / 1000).toFixed(1)} s`}</dd></div>
          <div><dt>Cost per 1,000 audits</dt><dd>{a.ops.cost_per_1k_usd === null ? "not measured" : `$${a.ops.cost_per_1k_usd.toFixed(2)}`}</dd></div>
          <div><dt>Data version</dt><dd className="num break-all">{run.dataset_version?.slice(0, 12)}</dd></div>
          <div className="sm:col-span-2 lg:col-span-4"><dt>Run number and code version</dt><dd className="num text-sm break-all">{run.run_id}, {run.git_sha?.slice(0, 12) ?? "unknown"}</dd></div>
        </dl>
        {a.ops.p50_ms !== null && <p className="prose-width text-sm text-muted">Times were measured from our computer with six requests at once. The price is Cloudflare&apos;s list price for the units used. The free daily amount covers it.</p>}
        {a.ops.p50_ms === null && <p className="prose-width text-sm text-muted">The model was called through a command-line tool for this run, so time and cost per call would not be comparable with the live service. We left them out.</p>}
      </section>
    </>
  );
}
