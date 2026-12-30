import { beforeEach, describe, expect, it, vi } from "vitest";

const good = {
  NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "x".repeat(24), NEXT_PUBLIC_SITE_URL: "https://glasswall.test", CRON_SECRET: "c".repeat(32),
};
const NAMES = ["DEMO_MODE", "DEMO_PASSWORD"];
/** The settings are read once per process, so every case loads the file again. */
async function read(extra: Record<string, string>) {
  vi.resetModules();
  for (const name of NAMES) vi.stubEnv(name, extra[name] ?? "");
  for (const [k, v] of Object.entries({ ...good, ...extra })) vi.stubEnv(k, v);
  return (await import("@/lib/env")).env();
}
beforeEach(() => vi.unstubAllEnvs());

describe("settings", () => {
  it("needs the demo password only while demo mode is on", async () => {
    expect((await read({ DEMO_MODE: "false" })).DEMO_PASSWORD).toBeNull();
    expect((await read({ DEMO_MODE: "true", DEMO_PASSWORD: "p".repeat(30) })).DEMO_PASSWORD).toBe("p".repeat(30));
    await expect(read({ DEMO_MODE: "true" })).rejects.toThrow("DEMO_PASSWORD");
    await expect(read({ DEMO_MODE: "true", DEMO_PASSWORD: "short" })).rejects.toThrow("DEMO_PASSWORD");
  });

  it("names a bad setting but never prints its value", async () => {
    const error = await read({ DEMO_MODE: "true", DEMO_PASSWORD: "tooshort-value" }).catch((e: Error) => e.message);
    expect(error).toContain("DEMO_PASSWORD");
    expect(error).not.toContain("tooshort-value");
  });
});
