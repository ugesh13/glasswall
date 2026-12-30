import { DAY, HOUR, MINUTE, type Ms } from "../clock";
import type { Tx } from "../db/types";
import { reloadDemo } from "./admin";
import { runSweep, type SweepResult } from "./sweep";

const LATE_MINUTES = 75; // the timer runs every 30 minutes, so two runs were missed
const FEW_CASES = 100;
const FAR_AHEAD = 3 * DAY;

export interface Health { lastSweepAt: string | null; cases: number; clockAheadHours: number; warnings: string[] }

/** What a visitor could notice as "the demo is broken", in words. Nothing is repaired by itself. */
export async function health(tx: Tx): Promise<Health> {
  const [r] = await tx.query<{ at: Date | null; late: boolean; ahead: number; cases: number; demo: boolean }>(
    `select last_sweep_at as at, coalesce(last_sweep_at < now() - make_interval(mins => $1), true) as late, clock_offset_seconds::float8 as ahead, demo_mode as demo,
       (select count(*)::int from complaints) as cases from app_settings where id = 1`, [LATE_MINUTES],
  );
  if (!r) throw new Error("app_settings is empty");
  const warnings = [
    r.late && `The deadline check has not run in the last ${LATE_MINUTES} minutes.`,
    r.demo && r.cases < FEW_CASES && `The demo has fewer than ${FEW_CASES} cases.`,
    r.demo && r.ahead * 1000 > FAR_AHEAD && "The demo clock is more than 3 days ahead of real time.",
  ].filter((w) => w !== false);
  return { lastSweepAt: r.at?.toISOString() ?? null, cases: r.cases, clockAheadHours: Math.floor((r.ahead * 1000) / HOUR), warnings };
}

/** The one run of the timer between 02:00 and 02:30 in India. */
export const resetDue = (at: Ms): boolean => { const ist = (at + 5.5 * HOUR) % DAY; return ist >= 2 * HOUR && ist < 2 * HOUR + 30 * MINUTE; };

/** Everything the 30-minute timer does. `at` is real time, because the demo clock may stand anywhere. */
export async function onTimer(tx: Tx, { dailyReset }: { dailyReset: boolean }, at?: Ms): Promise<SweepResult & Health & { reset: boolean }> {
  const now = at ?? (await tx.query<{ t: Date }>("select now() as t"))[0]!.t.getTime();
  const reset = dailyReset && resetDue(now);
  if (reset) await reloadDemo(tx);
  const swept = await runSweep(tx, "everything");
  return { ...swept, ...(await health(tx)), reset };
}
