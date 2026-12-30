"use server";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { LIMITS, limitKey, takeToken } from "@/lib/api/limits";
import { HOME, PERSONAS } from "@/lib/auth/personas";
import { authClient } from "@/lib/auth/supabase";
import { ApiError } from "@/lib/api/errors";
import { withDb } from "@/lib/db";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/auth/next-path";

/** Signs in as one of the fixed demo people. The password never leaves the server. */
export async function demoLogin(form: FormData): Promise<void> {
  if (!env().DEMO_MODE) notFound();
  const persona = PERSONAS.find((p) => p.key === form.get("persona"));
  if (!persona) redirect("/login?error=unknown");
  const next = safeNext(form.get("next"), persona.role);
  const failed = await signIn(persona.email);
  if (failed) redirect(`/login?error=${failed}`);
  redirect(next ?? HOME[persona.role]);
}

async function signIn(email: string): Promise<"busy" | "failed" | null> {
  try {
    const ip = (await headers()).get("cf-connecting-ip") ?? "local";
    const key = await limitKey(LIMITS.login, ip, null, env().CRON_SECRET);
    await withDb((db) => db.asApp((tx) => takeToken(tx, key, LIMITS.login)));
    const { error } = await authClient(await cookies()).auth.signInWithPassword({ email, password: env().DEMO_PASSWORD ?? "" });
    if (error) console.error("demo sign-in failed", { code: error.code, status: error.status });
    return error ? "failed" : null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 429) return "busy";
    console.error("demo sign-in failed", err instanceof Error ? err.name : "unknown");
    return "failed";
  }
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  await authClient(jar).auth.signOut({ scope: "local" }).catch(() => {});
  for (const c of jar.getAll()) if (c.name.startsWith("sb-")) jar.delete(c.name);
  redirect("/");
}
