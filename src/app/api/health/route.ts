import { withDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await withDb((db) => db.asAnon((tx) => tx.query("select 1 as ok")));
    return Response.json({ ok: true, db: true });
  } catch (err) {
    console.error("health check failed", err instanceof Error ? err.message : "unknown");
    return Response.json({ ok: false, db: false }, { status: 503 });
  }
}
