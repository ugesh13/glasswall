/** Loads the "Bengaluru reality check": counts from the public BBMP Sahaaya 2.0 export (docs/DATA.md, part 2).
 *    pnpm real-data                      download, count, write public/data/, load the database
 *    pnpm real-data --file x.csv.gz      the same from a file that is already here
 *    pnpm real-data --dry                count and write the file, leave the database alone
 *  Uses the ops role from this machine only. The raw file holds names of staff, so it is read as a stream and
 *  never saved: only counts per ward, category and year leave this script. */
import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import { Readable, Transform } from "node:stream";
import { createGunzip } from "node:zlib";
import type { ReadableStream } from "node:stream/web";
import { openSql } from "../src/lib/db/postgres";
import { loadEnv, requireEnv } from "./env";
import { summarise } from "./lib/real-data";

/** One fixed version of the export, so the numbers can be checked by anybody. */
const COMMIT = "d5f684c452af479ffdf577f6574873857041e0cc";
const FILE_URL = `https://raw.githubusercontent.com/Vonter/bbmp-citizen-grievances/${COMMIT}/data/citizen-grievances.csv.gz`;
const SHA256 = "cd7c20690a52e7a64243c61dbe8125cbb384aa886be59ebe2d7c9c21a148c37d";
const SOURCE = {
  name: "BBMP Citizen Grievances (Sahaaya 2.0), collected by Vivek Matthew (Vonter)", page_url: "https://github.com/Vonter/bbmp-citizen-grievances", file_url: FILE_URL,
  licence: "Open Database License (ODbL) 1.0", licence_url: "https://opendatacommons.org/licenses/odbl/1-0/", retrieved_on: "2026-12-30",
};

const at = process.argv.indexOf("--file");
const file = at < 0 ? null : process.argv[at + 1]!;
const source = file ? createReadStream(file) : await download();
async function download(): Promise<Readable> {
  const res = await fetch(FILE_URL);
  if (!res.ok || !res.body) throw new Error(`The export could not be downloaded (${res.status}).`);
  return Readable.fromWeb(res.body as ReadableStream);
}
const hash = createHash("sha256");
const watched = source.pipe(new Transform({ transform(chunk: Buffer, _enc, next) { hash.update(chunk); next(null, chunk); } }));
const { stats, rows, dropped, from, to } = await summarise(watched.pipe(createGunzip()));
const sha = hash.digest("hex");
if (sha !== SHA256) throw new Error(`This is not the version of the export we checked (${sha}).`);

// The licence asks that a database made from theirs can be had under the same terms.
const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const COLUMNS = ["ward", "category", "year", "filed", "closed", "rated", "one_star", "reopened"] as const;
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/bbmp-ward-stats.csv", `${COLUMNS.join(",")}\n${stats.map((s) => COLUMNS.map((c) => cell(s[c])).join(",")).join("\n")}\n`);
console.log(`${rows} rows read, ${dropped} dropped, ${from} to ${to}, ${stats.length} groups written to public/data/bbmp-ward-stats.csv`);

if (!process.argv.includes("--dry")) {
  loadEnv();
  const url = requireEnv("DATABASE_OPS_URL");
  if (!url.includes("ycpyejsqsevbmltipdza")) throw new Error("DATABASE_OPS_URL does not point at the glasswall-dev project.");
  const sql = openSql(`${url}?sslmode=require`);
  try {
    // Old counts stay visible until the new ones are complete.
    await sql.begin(async (tx) => {
      await tx.unsafe("delete from real_ward_stats");
      for (let i = 0; i < stats.length; i += 2000) {
        await tx.unsafe(`insert into real_ward_stats (${COLUMNS.join(", ")}) select ${COLUMNS.join(", ")} from jsonb_to_recordset($1::jsonb) as r(ward text, category text, year smallint, filed int, closed int, rated int, one_star int, reopened int)`, [JSON.stringify(stats.slice(i, i + 2000))]);
      }
      const meta = { ...SOURCE, file_sha256: sha, period_from: from, period_to: to, rows_read: rows, rows_dropped: dropped };
      await tx.unsafe("delete from real_data_source");
      await tx.unsafe("insert into real_data_source select 1, r.name, r.page_url, r.file_url, r.licence, r.licence_url, r.file_sha256, r.retrieved_on, r.period_from, r.period_to, r.rows_read, r.rows_dropped from jsonb_populate_record(null::real_data_source, $1::jsonb) r", [JSON.stringify(meta)]);
    });
    console.log("database loaded");
  } finally { await sql.end(); }
}
