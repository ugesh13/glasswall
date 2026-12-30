import { ApiError, conflict, notFound } from "../api/errors";
import { type Limit, sha256, takeToken } from "../api/limits";
import type { GenerateJson } from "../ai/types";
import { now as clockNow, toMs } from "../clock";
import type { Db, Tx } from "../db/types";
import type { Corporation } from "../directory/wards";
import { refSlug } from "../format";
import { scrubPII } from "../scrub";
import { FileComplaint, type FileComplaintInput, ZONES } from "../validation/schemas";
import { type Act, type ActResult, after, type Category, choicesFor, type Ears, greet, hear, type State, type Turn } from "../voice/dialog";
import { type Lang, scrubSpoken } from "../voice/hear";
import { readAnswer } from "../voice/read";
import { CODE, type Line, spellOut } from "../voice/say";
import type { SessionUser } from "./case-row";
import { providerDay } from "./audit-budget";
import { answerInfo, fileComplaint, joinComplaint, type Where } from "./complaints";
import { listWards, resolveArea, resolveOffice } from "./directory";
import { VERIFY_WINDOW, verifyClosure } from "./verify";

/** A call from its first to its last sentence (docs/Phone.md). The browser page, the simulator and a later
 *  telephone line all use these two functions. */
export type Channel = "browser" | "simulator" | "phone";
export interface CallResult { refNo: string; path: string; code: string | null }
export interface CallReply { id: string; turn: number; step: State["step"]; status: State["status"]; say: Line[]; choices: { label: string; text: string }[]; result: CallResult | null }
export interface CallDeps {
  generate: GenerateJson | null;
  secret: string;
  /** Salted hashes of the caller's browser. They only count and compare, and never leave the server. */
  caller: string; device: string | null;
  /** Counts a try with the secret code for the caller's network. */
  countTry(tx: Tx): Promise<void>;
}

const LONGEST_CALL = "30 minutes";
/** For the whole site and day, so that calls can never use up the free amount that the audits need. */
export const DAY_LIMITS = {
  calls: { name: "call-day", max: 500, seconds: 86_400, per: "ip" }, reading: { name: "call-ai", max: 150, seconds: 86_400, per: "ip" },
  file: { name: "file-call", max: 5, seconds: 3600, per: "person" }, code: { name: "call-code", max: 40, seconds: 86_400, per: "person" },
} as const satisfies Record<string, Limit>;

/** Counted per day of the provider, like the audits, because both use the same free amount. */
const today = async (tx: Tx, limit: Limit): Promise<string> => `${limit.name}:${await providerDay(tx)}`;

/** Six digits that only this server can work out again from the case. They are stored nowhere. */
export async function callCode(secret: string, caseId: string): Promise<string> {
  return String(Number.parseInt((await sha256(`${secret}:call-code:${caseId}`)).slice(0, 12), 16) % 1_000_000).padStart(6, "0");
}

interface Row { id: string; channel: Channel; lang: Lang; turn: number; state: State & { said?: Line[]; result?: Omit<CallResult, "code"> | null }; complaint_id: string | null; caller_id: string | null; over: boolean }
const COLUMNS = `id, channel, lang, turn, state, complaint_id, caller_id, started_at < now() - interval '${LONGEST_CALL}' as over`;

/** The code goes in here, on the way out, and nowhere else. */
async function replyOf(row: Pick<Row, "id" | "lang" | "turn" | "complaint_id">, state: Row["state"], say: Line[], categories: readonly Category[], secret: string): Promise<CallReply> {
  const code = state.status === "filed" && row.complaint_id ? await callCode(secret, row.complaint_id) : null;
  const fill = (l: Line): Line => (code && l.text.includes(CODE) ? { text: l.text.replace(CODE, code), speak: l.text.replace(CODE, spellOut(code)) } : l);
  return { id: row.id, turn: row.turn, step: state.step, status: state.status, say: say.map(fill), choices: choicesFor(state, row.lang, { categories }), result: state.result ? { ...state.result, code } : null };
}

export async function startCall(tx: Tx, channel: Channel, lang: Lang): Promise<CallReply> {
  await takeToken(tx, await today(tx, DAY_LIMITS.calls), DAY_LIMITS.calls);
  const { state, say } = greet(lang);
  const [row] = await tx.query<{ id: string }>("insert into phone_intakes (channel, lang, state) values ($1, $2, $3::jsonb) returning id", [channel, lang, JSON.stringify({ ...state, said: say })]);
  if (!row) throw new Error("insert returned no row");
  return replyOf({ id: row.id, lang, turn: 0, complaint_id: null }, state, say, [], "");
}

const listCategories = (tx: Tx): Promise<Category[]> => tx.query<Category>("select c.name, d.code as dept from categories c join departments d on d.id = c.department_id order by d.code, c.name");

export async function takeTurn(db: Db, id: string, input: { turn: number; text: string }, deps: CallDeps): Promise<CallReply> {
  const { row, wards, categories } = await db.asApp(async (tx) => {
    const [found] = await tx.query<Row>(`select ${COLUMNS} from phone_intakes where id = $1`, [id]);
    return { row: found, wards: found ? await listWards(tx) : [], categories: found ? await listCategories(tx) : [] };
  });
  if (!row || row.over) throw notFound();
  const same = await repeated(row, input.turn, categories, deps.secret);
  if (same) return same;

  // The model is asked outside of a transaction, and only for the free answers.
  let model: string | null = null;
  const ears: Ears = {
    lang: row.lang, wards, categories,
    read: async (text) => {
      const answer = await readAnswer(text, row.lang, categories, await mayRead(db, deps));
      model = answer?.model ?? model;
      return answer?.reading ?? null;
    },
    area: async (text) => resolveArea(text, wards, await mayRead(db, deps)),
  };
  const heard = await hear(row.state, input.text, ears);

  return db.asApp(async (tx) => {
    const [now] = await tx.query<Row>(`select ${COLUMNS} from phone_intakes where id = $1 for update`, [id]);
    if (!now) throw notFound();
    const twice = await repeated(now, input.turn, categories, deps.secret);
    if (twice) return twice;
    const caller = row.channel === "simulator" ? `sim:${id}` : deps.caller;
    const done = heard.act ? await perform(tx, now, heard, { ...deps, caller, device: row.channel === "simulator" ? null : deps.device }) : { turn: heard };
    const { state, say } = done.turn;
    const agreed = state.step !== "consent" && state.status !== "refused";
    const first = row.state.step === "consent";
    // The short code is never written down, neither what the caller says nor what the helpline answers.
    const words = row.state.step === "code" ? "[code]" : scrubSpoken(input.text).slice(0, 600);
    const lines = agreed ? [{ who: "caller", text: words }, ...say.map((l) => ({ who: "helpline", text: l.text.replace(CODE, "[code]") }))] : [];
    const next = { ...state, said: say, result: done.result ?? null };
    const caseId = done.caseId ?? now.complaint_id;
    await tx.query(
      `update phone_intakes set turn = turn + 1, state = $2::jsonb, status = $3, transcript = transcript || $4::jsonb, model = coalesce($5, model), complaint_id = $6, caller_id = $7,
         consent_at = case when $8 then now() else consent_at end, caller_hash = case when $8 then $9 else caller_hash end where id = $1`,
      [id, JSON.stringify(next), state.status, JSON.stringify(lines), model, caseId, done.callerId ?? now.caller_id, agreed && first, await sha256(`caller:${caller}`)],
    );
    return replyOf({ id, lang: row.lang, turn: input.turn + 1, complaint_id: caseId }, next, say, categories, deps.secret);
  });
}

/** A lost answer is asked for again with the same number. It gets the same answer, and nothing happens twice. */
async function repeated(row: Row, turn: number, categories: readonly Category[], secret: string): Promise<CallReply | null> {
  if (row.turn === turn) return row.state.step === "end" ? replyOf(row, row.state, [], categories, secret) : null;
  if (row.turn === turn + 1) return replyOf(row, row.state, row.state.said ?? [], categories, secret);
  throw conflict("This call has moved on in another window.");
}

async function mayRead(db: Db, deps: CallDeps): Promise<GenerateJson | null> {
  if (!deps.generate) return null;
  try { await db.asApp(async (tx) => takeToken(tx, await today(tx, DAY_LIMITS.reading), DAY_LIMITS.reading)); return deps.generate; } catch (err) { if (err instanceof ApiError) return null; throw err; }
}

interface Done { turn: Turn; result?: Omit<CallResult, "code">; caseId?: string; callerId?: string }

async function perform(tx: Tx, row: Row, heard: Turn, deps: CallDeps): Promise<Done> {
  const act = heard.act!;
  const say = (result: ActResult, more: Omit<Done, "turn"> = {}): Done => ({ turn: after(heard.state, result, row.lang), ...more });
  try {
    if (act.do === "file" || act.do === "join") return await fileFromCall(tx, row, heard.state, act, deps, say);
    if (act.do === "open") return await openCase(tx, act, deps, say);
    const { caseId } = heard.state.fields;
    const [owner] = caseId ? await tx.query<{ citizen_id: string; ref_no: string }>("select citizen_id, ref_no from complaints where id = $1 and channel = 'phone'", [caseId]) : [];
    if (!caseId || !owner) return say({ is: "too_late" });
    const citizen: SessionUser = { id: owner.citizen_id, role: "citizen", departmentId: null };
    const result = { refNo: owner.ref_no, path: `/case/${refSlug(owner.ref_no)}` };
    if (act.do === "info") { await answerInfo(tx, citizen, caseId, act.text); return say({ is: "info_given" }, { result }); }
    const outcome = await verifyClosure(tx, citizen, caseId, act.verdict === "yes" ? { decision: "confirm" } : { decision: "reject", reasonCode: act.verdict === "partly" ? "PARTIAL" : "NOT_FIXED" }, deps.device);
    return say(outcome.escalatedTo ? { is: "reopened", level: outcome.escalatedTo.toLowerCase() } : { is: "proven" }, { result });
  } catch (err) {
    // These come before the first write of each action, so nothing is left half done.
    if (err instanceof ApiError && err.code === "RATE_LIMITED") return say({ is: "limit" });
    if (err instanceof ApiError && err.code === "CONFLICT") return say({ is: "too_late" });
    throw err;
  }
}

const ZONE_OF: Record<Corporation, (typeof ZONES)[number]> = { Central: "Zone A", North: "Zone B", East: "Zone C", South: "Zone D", West: "Zone E" };

/** Files with the same function as the web form, so the clock, the consent record and the checks are the same. */
async function fileFromCall(tx: Tx, row: Row, state: State, act: Extract<Act, { do: "file" | "join" }>, deps: CallDeps, say: (r: ActResult, more?: Omit<Done, "turn">) => Done): Promise<Done> {
  const f = state.fields;
  const [ids] = await tx.query<{ department_id: string; category_id: string; dept: string }>("select c.department_id, c.id as category_id, d.code as dept from categories c join departments d on d.id = c.department_id where c.name = $1", [f.category ?? ""]);
  const [ward] = f.wardCode ? await tx.query<{ name: string; corporation: Corporation }>("select name, corporation from wards where code = $1", [f.wardCode]) : [];
  if (!ids || !f.description) return say({ is: "failed" });

  const parsed = FileComplaint.safeParse({
    departmentId: ids.department_id, categoryId: ids.category_id, title: `${f.category}${ward ? `, ${ward.name}` : ""}`.slice(0, 120),
    description: [f.description, ...(f.english ? [`In English, translated by a machine: ${f.english}`] : []), `Since: ${f.since ?? "not known"}. Reported by phone.`].join("\n\n").slice(0, 1500),
    // The zones of the demo are invented. Each city corporation stands for one of them.
    zone: ward ? ZONE_OF[ward.corporation] : "Zone F", priority: f.urgent ? "urgent" : "normal", ...(f.urgent && { urgentReason: "The caller says that it is dangerous right now." }),
    consent: { privacy: true, terms: true }, ...(act.do === "file" && act.anyway && { fileAnyway: true }),
  });
  if (!parsed.success) return say({ is: "failed" });
  const input: FileComplaintInput = parsed.data;
  const where: Where = { wardCode: f.wardCode ?? null, locality: f.place ? scrubPII(f.place).slice(0, 120) : null, channel: "phone" };

  const caller = await sha256(`caller:${deps.caller}`);
  const [known] = await tx.query<{ caller_id: string }>("select caller_id from phone_intakes where caller_hash = $1 and caller_id is not null order by started_at desc limit 1", [caller]);
  const bucket = `${DAY_LIMITS.file.name}:${caller.slice(0, 16)}`;
  await takeToken(tx, bucket, DAY_LIMITS.file);
  const callerId = known?.caller_id ?? (await tx.query<{ id: string }>("select create_phone_caller() as id"))[0]!.id;
  const citizen: SessionUser = { id: callerId, role: "citizen", departmentId: null };

  if (act.do === "join") {
    try {
      const joined = await joinComplaint(tx, citizen, input, where);
      return say({ is: "joined", ref: joined.refNo, people: joined.people }, { callerId, result: { refNo: joined.refNo, path: `/case/${refSlug(joined.refNo)}` } });
    } catch (err) {
      // The other case was finished in the meantime, so this one is filed after all.
      if (!(err instanceof ApiError && err.code === "CONFLICT")) throw err;
      input.fileAnyway = true;
    }
  }
  try {
    const { id, refNo } = await fileComplaint(tx, citizen, input, where);
    const office = await resolveOffice(tx, { deptCode: ids.dept, category: f.category!, wardCode: where.wardCode, corporation: ward?.corporation ?? null, level: 0 });
    return say({ is: "filed", ref: refNo, office }, { caseId: id, callerId, result: { refNo, path: `/case/${refSlug(refNo)}` } });
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    const own = err.extra.existing as { refNo: string } | undefined, other = err.extra.reported as { refNo: string } | undefined;
    const twin = err.code === "POSSIBLE_DUPLICATE" ? own : err.code === "SAME_PROBLEM" ? other : undefined;
    if (!twin) throw err;
    await tx.query("select return_token($1, $2)", [bucket, DAY_LIMITS.file.seconds]); // a question is not a filed complaint
    return say({ is: "twin", ref: twin.refNo, own: twin === own }, { callerId });
  }
}

async function openCase(tx: Tx, act: Extract<Act, { do: "open" }>, deps: CallDeps, say: (r: ActResult, more?: Omit<Done, "turn">) => Done): Promise<Done> {
  await deps.countTry(tx);
  await takeToken(tx, `${DAY_LIMITS.code.name}:${act.number}`, DAY_LIMITS.code);
  const [c] = await tx.query<{ id: string; status: string; sla_stopped_at: Date | null; remark: string | null; question: string | null }>(
    `select c.id, c.status, c.sla_stopped_at, (select x.remark from closures x where x.complaint_id = c.id order by x.attempt desc limit 1) as remark,
       (select e.payload ->> 'question' from complaint_events e where e.complaint_id = c.id and e.event_type = 'info_requested' order by e.id desc limit 1) as question
     from complaints c where c.channel = 'phone' and split_part(c.ref_no, '/', 4) = $1`, [act.number]);
  if (!c || (await callCode(deps.secret, c.id)) !== act.code) return say({ is: "no_match" });
  const found = { caseId: c.id };
  if (c.status === "pending_citizen_info" && c.question) return say({ is: "question", caseId: c.id, question: scrubPII(c.question).slice(0, 300) }, found);
  if (c.status === "awaiting_citizen_verification" && c.remark && c.sla_stopped_at) {
    if ((await clockNow(tx)) > toMs(c.sla_stopped_at) + VERIFY_WINDOW) return say({ is: "too_late" }, found);
    return say({ is: "claim", caseId: c.id, remark: scrubPII(c.remark).slice(0, 300) }, found);
  }
  return say({ is: c.status === "resolved_confirmed" ? "proven_before" : c.status === "closed_unverified" ? "too_late" : "working" }, found);
}
