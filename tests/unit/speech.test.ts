import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEAF, type Deaf, listen, QUIET_AFTER } from "@/components/voice/speech";

/** docs/Phone.md: whatever goes wrong with the microphone, the caller reads a clear sentence and can type. */
class Ear {
  static last: Ear;
  static refuses = false;
  lang = ""; onresult: ((e: unknown) => void) | null = null; onerror: ((e: { error: string }) => void) | null = null; onend: (() => void) | null = null;
  /** A browser that never answers, not even to "stop". */
  dead = false; stops = 0;
  constructor() { Ear.last = this; }
  start() { if (Ear.refuses) throw new Error("InvalidStateError"); }
  stop() { this.stops += 1; if (!this.dead) this.onend?.(); }
  abort() { if (!this.dead) this.onend?.(); }
  hears(text: string) { this.onresult?.({ results: [{ 0: { transcript: text } }] }); }
  fails(error: string) { this.onerror?.({ error }); this.onend?.(); }
}
const on = () => ({ partial: vi.fn(), done: vi.fn(), deaf: vi.fn<(why: Deaf) => void>(), quiet: vi.fn() });

beforeEach(() => {
  vi.useFakeTimers();
  Ear.refuses = false;
  vi.stubGlobal("window", { SpeechRecognition: Ear, setTimeout, clearTimeout });
  vi.stubGlobal("navigator", { userAgent: "Chrome" });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("listening", () => {
  it.each<[string, Deaf]>([
    ["not-allowed", "blocked"], ["no-speech", "silent"], ["audio-capture", "no_mic"], ["network", "offline"], ["language-not-supported", "language"],
    ["service-not-allowed", "failed"], ["aborted", "failed"], ["something new", "failed"],
  ])("the browser says %s", (error, why) => {
    const told = on();
    listen("en", 900, told);
    Ear.last.fails(error);
    expect(told.deaf.mock.calls).toEqual([[why]]);
    expect(told.done).not.toHaveBeenCalled();
  });

  it("has a sentence of its own for every reason, and each one offers typing", () => {
    expect(new Set(Object.values(DEAF)).size).toBe(6);
    for (const text of Object.values(DEAF)) expect(text).toMatch(/type/i);
    expect(DEAF.offline).toContain("Google");
  });

  it("says after six seconds of silence that it hears nothing, and goes on listening", () => {
    const told = on();
    listen("en", 900, told);
    vi.advanceTimersByTime(QUIET_AFTER - 1);
    expect(told.quiet).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(QUIET_AFTER).toBe(6000);
    expect(told.quiet).toHaveBeenCalledTimes(1);
    expect(told.deaf).not.toHaveBeenCalled();
    Ear.last.hears("yes");
    vi.advanceTimersByTime(900);
    expect(told.done).toHaveBeenCalledWith("yes");
  });

  it("does not interrupt somebody who speaks", () => {
    const told = on();
    listen("en", 5000, told);
    vi.advanceTimersByTime(2000);
    Ear.last.hears("the light");
    vi.advanceTimersByTime(4500);
    expect(told.quiet).not.toHaveBeenCalled();
  });

  it("ends by itself when the browser never answers", () => {
    const told = on();
    listen("en", 900, told);
    Ear.last.dead = true;
    vi.advanceTimersByTime(60_000);
    expect(told.deaf.mock.calls).toEqual([["silent"]]);
  });

  it("keeps the words when the browser stops answering after them", () => {
    const told = on();
    listen("en", 900, told);
    Ear.last.dead = true;
    Ear.last.hears("two weeks");
    vi.advanceTimersByTime(10_000);
    expect(told.done.mock.calls).toEqual([["two weeks"]]);
    expect(told.deaf).not.toHaveBeenCalled();
  });

  it("tells it at once when the browser has no recognition, or refuses to start", () => {
    const refused = on(), missing = on();
    Ear.refuses = true;
    listen("en", 900, refused);
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    listen("en", 900, missing);
    for (const told of [refused, missing]) { vi.advanceTimersByTime(60_000); expect(told.deaf.mock.calls).toEqual([["failed"]]); expect(told.quiet).not.toHaveBeenCalled(); }
  });

  it("stays silent after hanging up", () => {
    const told = on();
    listen("en", 900, told).drop();
    vi.advanceTimersByTime(60_000);
    for (const f of Object.values(told)) expect(f).not.toHaveBeenCalled();
  });
});
