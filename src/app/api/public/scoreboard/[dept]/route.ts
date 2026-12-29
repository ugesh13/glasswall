import { notFound } from "@/lib/api/errors";
import { LIMITS } from "@/lib/api/limits";
import { route } from "@/lib/api/handler";
import { patterns, scoreboard, weekly } from "@/lib/services/public";
import { DeptCode } from "@/lib/validation/schemas";

export const GET = route({ who: "anyone", limit: LIMITS.publicRead }, async ({ db, params }) => {
  const code = DeptCode.safeParse(params.dept?.toUpperCase());
  if (!code.success) throw notFound();
  return db.asAnon(async (tx) => {
    const department = (await scoreboard(tx)).rows.find((r) => r.code === code.data);
    if (!department) throw notFound();
    return { department, weekly: await weekly(tx, code.data), flags: await patterns(tx, code.data) };
  });
});
