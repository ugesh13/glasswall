import { withDb } from "@/lib/db";
import { health } from "@/lib/services/health";

export const dynamic = "force-dynamic";

/** For a person or a monitor. `ok` means that the site can work. A warning means that somebody should look. */
export async function GET() {
  try {
    const state = await withDb((db) => db.asApp((tx) => health(tx)));
    return Response.json({ ok: true, db: true, ...state }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("health check failed", err instanceof Error ? err.message : "unknown");
    return Response.json({ ok: false, db: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
