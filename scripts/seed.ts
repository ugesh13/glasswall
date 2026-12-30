/** Loads the synthetic dataset into the dev project and resets the demo to it. Safe to run again.
 *  Uses the ops role from this machine only. Order: pnpm db:push, pnpm audits, pnpm synth, pnpm seed. */
import { readFileSync } from "node:fs";
import type { Sql } from "postgres";
import { PROMPT_VERSION } from "../src/lib/auditor/prompt";
import { openSql, postgresDb } from "../src/lib/db/postgres";
import { refreshPatternFlags, runSweep } from "../src/lib/services/sweep";
import { now } from "../src/lib/clock";
import { loadEnv, requireEnv } from "./env";
import { AUDIT_MODEL, AuditStore, TRANSPORT } from "./lib/audit-store";
import { buildDataset } from "./lib/dataset";
import { REFERENCE_AT } from "./lib/plan";
import { ADMIN, categoryId, CITIZENS, DEPARTMENTS, departmentId, idFor, PERSONAS, SLA_HOURS, STAFF } from "./lib/reference";
import { databaseRows, type DbRow, SEED_TABLES } from "./lib/rows";

loadEnv();
const url = requireEnv("DATABASE_OPS_URL");
const password = requireEnv("DEMO_PASSWORD");
// These scripts may only ever touch our own dev project.
if (!url.includes("ycpyejsqsevbmltipdza")) throw new Error("DATABASE_OPS_URL does not point at the glasswall-dev project.");

const stores = { dev: new AuditStore("dev"), test: new AuditStore("test") };
const { rows, missing } = await buildDataset(stores);
if (missing.length > 0) throw new Error(`${missing.length} audits are missing. Run "pnpm audits" first.`);
const meta = JSON.parse(readFileSync("data/synth/meta.json", "utf8")) as { dataset_hash: string };

const LANES = 8;
const sql = openSql(`${url}?sslmode=require`, LANES);
const started = performance.now();
const step = (text: string) => console.log(`${((performance.now() - started) / 1000).toFixed(1)}s ${text}`);

/** Sends rows as JSON, so one statement can carry many of them. `conflict` keeps reruns harmless. */
async function load(db: Sql, table: string, list: readonly DbRow[], conflict = ""): Promise<void> {
  if (list.length === 0) return;
  const columns = Object.keys(list[0]!).map((c) => `"${c}"`).join(", ");
  for (let i = 0; i < list.length; i += 1000) {
    await db.unsafe(`insert into ${table} (${columns}) select ${columns} from jsonb_populate_recordset(null::${table}, $1::jsonb) ${conflict}`, [JSON.stringify(list.slice(i, i + 1000))]);
  }
}

try {
  const people = [...CITIZENS, ...STAFF, ADMIN];
  await sql.begin(async (raw) => {
    const tx = raw as unknown as Sql;
    await load(tx, "departments", DEPARTMENTS.map((d) => ({ id: departmentId(d.code), code: d.code, name: d.name })), "on conflict (id) do update set code = excluded.code, name = excluded.name");
    await load(tx, "categories", DEPARTMENTS.flatMap((d) => d.categories.map((name) => ({ id: categoryId(d.code, name), department_id: departmentId(d.code), name }))), "on conflict (id) do update set name = excluded.name");
    await load(tx, "sla_policies", DEPARTMENTS.flatMap((d) => Object.entries(SLA_HOURS).map(([priority, sla_hours]) => ({ id: idFor(`sla:${d.code}:${priority}`), department_id: departmentId(d.code), priority, sla_hours }))), "on conflict (id) do update set sla_hours = excluded.sla_hours");
    await load(tx, "profiles", people.map((p) => ({ id: p.id, role: p.role, display_name: p.name, pseudonym: p.pseudonym, department_id: p.dept && departmentId(p.dept), is_head: p.isHead, created_at: new Date(REFERENCE_AT).toISOString() })),
      "on conflict (id) do update set role = excluded.role, display_name = excluded.display_name, pseudonym = excluded.pseudonym, department_id = excluded.department_id, is_head = excluded.is_head");
  });
  for (const { email, person } of PERSONAS) await sql.unsafe("select private.seed_persona($1::uuid, $2, $3, $4, $5::uuid)", [person.id, email, password, person.role, person.dept && departmentId(person.dept)]);
  step(`${people.length} people, ${PERSONAS.length} of them can sign in`);

  const tables = databaseRows(rows);
  const cache = [...stores.dev.answers, ...stores.test.answers].flatMap(([input_hash, { audit }]) => (audit ? [{ input_hash, prompt_version: PROMPT_VERSION, model: AUDIT_MODEL, transport: TRANSPORT, ...audit, created_at: new Date(REFERENCE_AT).toISOString() }] : []));
  // One connection uploads about 75 KB/s, so the snapshot goes up in chunks over several of them.
  // The live tables are only replaced below, once every chunk has arrived.
  await sql.unsafe(`truncate ${SEED_TABLES.map((t) => `seed.${t}`).join(", ")}, seed.pattern_flags`);
  const chunks = SEED_TABLES.flatMap((t) => Array.from({ length: Math.ceil(tables[t].length / 300) }, (_, i) => ({ t, rows: tables[t].slice(i * 300, (i + 1) * 300) })));
  await Promise.all(Array.from({ length: LANES }, async () => {
    for (let c = chunks.shift(); c; c = chunks.shift()) await load(sql, `seed.${c.t}`, c.rows);
  }));
  for (const t of SEED_TABLES) {
    const [row] = await sql.unsafe(`select count(*)::int as n from seed.${t}`);
    if (row?.n !== tables[t].length) throw new Error(`seed.${t} has ${row?.n} rows, expected ${tables[t].length}`);
  }
  await sql.begin(async (raw) => {
    const tx = raw as unknown as Sql;
    await tx.unsafe("insert into seed.meta (id, reference_at, dataset_version) values (1, $1::timestamptz, $2) on conflict (id) do update set reference_at = excluded.reference_at, dataset_version = excluded.dataset_version", [new Date(REFERENCE_AT).toISOString(), meta.dataset_hash]);
    await tx.unsafe("delete from audit_cache where transport = $1", [TRANSPORT]);
    await load(tx, "audit_cache", cache, "on conflict (input_hash, prompt_version, model) do nothing");
    await tx.unsafe("delete from demo_samples");
    await load(tx, "demo_samples", rows.flatMap((r) => r.samples.map((s) => ({ id: idFor(`sample:${s.complaintId}:${s.kind}`), complaint_id: s.complaintId, sample_key: s.complaintId, kind: s.kind, remark: s.text.remark, evidence_type: s.text.evidenceType, evidence_note: s.text.evidenceNote || null }))));
  });
  step(`snapshot: ${SEED_TABLES.map((t) => `${t} ${tables[t].length}`).join(", ")}, saved audits ${cache.length}`);

  const [reloaded] = await sql.unsafe("select reload_demo_cases() as n");
  const db = postgresDb(sql);
  // The live sweep must agree that nothing is left to do, or the generator and the site disagree.
  const sweep = await db.asApp((tx) => runSweep(tx, "deadlines"));
  const flags = await db.asApp(async (tx) => refreshPatternFlags(tx, await now(tx)));
  await sql.unsafe("insert into seed.pattern_flags select * from pattern_flags");
  step(`demo reset to ${reloaded?.n} cases, ${flags} pattern flags`);
  console.log(`check: the live sweep found ${sweep.escalations} new escalations and ${sweep.expired} expired windows`);
  console.table((await sql.unsafe("select kind, scope, coalesce(officer_pseudonym, zone, (select code from departments d where d.id = department_id)) as who, n, round(stat, 2)::text as stat, round(threshold, 2)::text as threshold from pattern_flags order by kind, scope, who")).map((r) => ({ ...r })));
} finally {
  await sql.end();
}
