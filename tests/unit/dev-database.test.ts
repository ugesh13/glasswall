import { afterEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { devDatabase } from "../../scripts/env";

afterEach(() => vi.unstubAllEnvs());
const url = (ref: string) => `postgresql://glasswall_ops.${ref}:secret@pooler.test:5432/postgres`;
const OURS = "ycpyejsqsevbmltipdza", THEIRS = "abcdefghijklmnopqrst";

describe("the scripts that write to a database", () => {
  it("accept our dev project, or the one that .env.local names, and nothing else", () => {
    vi.stubEnv("DEV_PROJECT_REF", "");
    vi.stubEnv("DATABASE_OPS_URL", url(OURS));
    expect(devDatabase()).toBe(`${url(OURS)}?sslmode=require`);
    vi.stubEnv("DATABASE_OPS_URL", url(THEIRS));
    expect(() => devDatabase()).toThrow("does not point at");
    vi.stubEnv("DEV_PROJECT_REF", THEIRS);
    expect(devDatabase()).toBe(`${url(THEIRS)}?sslmode=require`);
    vi.stubEnv("DEV_PROJECT_REF", "a"); // too short to name one project
    expect(() => devDatabase()).toThrow("DEV_PROJECT_REF");
  });

  it("never print the address, because it holds the password", () => {
    vi.stubEnv("DEV_PROJECT_REF", "");
    vi.stubEnv("DATABASE_OPS_URL", url(THEIRS));
    expect(() => devDatabase()).toThrow(/^(?!.*secret).*$/);
  });

  it("all ask for it in the same way", () => {
    const direct = readdirSync("scripts").filter((f) => f.endsWith(".ts") && f !== "env.ts" && readFileSync(`scripts/${f}`, "utf8").includes("DATABASE_OPS_URL"));
    expect(direct).toEqual([]);
  });
});
