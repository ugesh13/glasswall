import { describe, expect, it } from "vitest";
import type { Deaf } from "@/components/voice/speech";
import { browserOf, type Facts, findings, verdictFor } from "@/lib/voice/device-check";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const good: Facts = { agent: CHROME, lang: "en", secure: true, recognition: true, permission: "granted", began: true, heard: { text: "the street light is off" }, voice: true, played: "yes" };
const of = (f: Partial<Facts>, name: string) => findings({ ...good, ...f }).find((x) => x.name === name)!;

describe("the self-test of the call page", () => {
  it("names the browser", () => {
    expect(browserOf(CHROME)).toEqual({ name: "Chrome", text: "Chrome 143 on Windows" });
    expect(browserOf(`${CHROME} Edg/143.0.0.0`).text).toBe("Edge 143 on Windows");
    expect(browserOf("Mozilla/5.0 (Linux; Android 16; Pixel) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36").text).toBe("Samsung Internet 29 on Android");
    expect(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1").text).toBe("Safari 26 on iPhone or iPad");
    expect(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0").text).toBe("Firefox 146 on Windows");
    expect(browserOf("curl").name).toBe("unknown");
  });

  it("passes everything only after words came back", () => {
    expect(findings(good).every((x) => x.mark === "pass")).toBe(true);
    expect(verdictFor(good).mark).toBe("pass");
    expect(verdictFor({ ...good, heard: null }).mark).toBe("unknown");
    expect(verdictFor({ ...good, heard: null, permission: "prompt", began: false }).mark).toBe("unknown");
  });

  it.each<[string, Partial<Facts>, string]>([
    ["Safe connection", { secure: false }, "https"], ["Speech to text", { recognition: false }, "Use Chrome"], ["Permission for the microphone", { permission: "denied" }, "allow the microphone"],
  ])("%s can fail, with something to do", (name, facts, text) => {
    expect(of(facts, name).mark).toBe("fail");
    expect(of(facts, name).text).toContain(text);
    expect(verdictFor({ ...good, ...facts }).mark).toBe("fail");
  });

  it.each<Deaf>(["blocked", "no_mic", "silent", "offline", "language", "failed"])("listening can fail because of %s, and typing is always offered", (why) => {
    const found = of({ heard: { why } }, "Listening");
    expect(found.mark).toBe("fail");
    expect(found.text).toMatch(/type your answers/i);
    expect(verdictFor({ ...good, heard: { why } }).text).toContain("The call still works");
  });

  it("says unknown when the browser does not tell, and never guesses", () => {
    expect(of({ permission: null }, "Permission for the microphone").mark).toBe("unknown");
    expect(of({ played: null }, "Reading aloud").mark).toBe("unknown");
    expect(of({ heard: null, began: false }, "Listening").mark).toBe("unknown");
    expect(of({ agent: `${CHROME} Edg/143.0` }, "Browser").mark).toBe("unknown");
  });

  it("a missing voice does not stop the caller from speaking", () => {
    expect(of({ voice: false, lang: "hi" }, "Reading aloud").text).toContain("no voice for Hindi");
    expect(verdictFor({ ...good, voice: false }).mark).toBe("pass");
  });
});
