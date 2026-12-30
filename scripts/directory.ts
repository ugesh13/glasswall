/** Loads the wards and the responsible offices from data/directory/ (docs/DATA.md, part 3). Safe to run again.
 *  The two files were filled by hand from official pages. Each row names its page and the day. */
import { readFileSync } from "node:fs";
import { z } from "zod";
import { CORPORATIONS } from "../src/lib/directory/wards";
import { openSql } from "../src/lib/db/postgres";
import { loadEnv, requireEnv } from "./env";

const Corporation = z.enum(CORPORATIONS);
const Wards = z.object({ retrieved_on: z.iso.date(), index_url: z.url(), wards: z.array(z.object({ code: z.string(), number: z.int().positive(), name: z.string().min(2), corporation: Corporation, assembly: z.string(), source_url: z.url() }).strict()) });
const Offices = z.object({ retrieved_on: z.iso.date(), offices: z.array(z.object({
  key: z.string(), corporation: Corporation.nullable(), department: z.string().length(3).nullable(), role: z.enum(["helpline", "ward_office", "zonal_office", "commissioner", "chief_commissioner"]), name: z.string(),
  public_phone: z.string().regex(/^\d{3,12}$/).nullable(), public_email: z.email().nullable(), note: z.string().nullable(), source_url: z.url(), verified: z.boolean(),
}).strict()) });
const read = <T,>(file: string, schema: z.ZodType<T>): T => schema.parse(JSON.parse(readFileSync(`data/directory/${file}.json`, "utf8")));

loadEnv();
const url = requireEnv("DATABASE_OPS_URL");
if (!url.includes("ycpyejsqsevbmltipdza")) throw new Error("DATABASE_OPS_URL does not point at the glasswall-dev project.");
const { wards, ...w } = read("wards", Wards);
const { offices, ...o } = read("offices", Offices);
const sql = openSql(`${url}?sslmode=require`);
try {
  await sql.begin(async (tx) => {
    await tx.unsafe(
      `insert into wards (code, number, name, corporation, assembly, source_url, retrieved_on) select code, number, name, corporation, assembly, source_url, $2::date from jsonb_populate_recordset(null::wards, $1::jsonb)
       on conflict (code) do update set name = excluded.name, assembly = excluded.assembly, source_url = excluded.source_url, retrieved_on = excluded.retrieved_on`, [JSON.stringify(wards), w.retrieved_on]);
    await tx.unsafe(
      `insert into offices (key, corporation, department_id, role, name, public_phone, public_email, note, source_url, retrieved_on, verified)
       select r.key, r.corporation, d.id, r.role, r.name, r.public_phone, r.public_email, r.note, r.source_url, $2::date, r.verified
       from jsonb_to_recordset($1::jsonb) as r(key text, corporation text, department text, role text, name text, public_phone text, public_email text, note text, source_url text, verified boolean) left join departments d on d.code = r.department
       on conflict (key) do update set corporation = excluded.corporation, department_id = excluded.department_id, role = excluded.role, name = excluded.name, public_phone = excluded.public_phone,
         public_email = excluded.public_email, note = excluded.note, source_url = excluded.source_url, retrieved_on = excluded.retrieved_on, verified = excluded.verified`, [JSON.stringify(offices), o.retrieved_on]);
    await tx.unsafe("delete from offices where not key = any($1::text[])", [offices.map((x) => x.key)]);
  });
  const [n] = await sql.unsafe("select (select count(*) from wards)::int as wards, (select count(*) from offices)::int as offices, (select count(*) from offices where not verified)::int as unverified");
  console.log(`${n?.wards} wards, ${n?.offices} offices (${n?.unverified} not verified)`);
} finally { await sql.end(); }
