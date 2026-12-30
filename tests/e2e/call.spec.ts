import AxeBuilder from "@axe-core/playwright";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { stateOf } from "./people";

/** docs/Phone.md: the helpline in a browser with and without speech, and the moment the whole project is
 *  about: a department says "done", and a second call says "no". These tests file cases in the demo. */
const helpline = (page: Page) => page.getByRole("log", { name: "The call in writing" });

/** A browser without speech recognition, like Firefox. */
async function withoutSpeech(browser: Browser, width = 1440): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await context.addInitScript(() => { for (const key of ["SpeechRecognition", "webkitSpeechRecognition"]) Object.defineProperty(window, key, { value: undefined }); });
  return context;
}
/** A browser that "hears" what the test wants. It gives the words in two parts, like Chrome does. */
async function withSpeech(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  await context.addInitScript(() => {
    const w = window as unknown as { heard: (string | { error: string })[]; asked: string[]; webkitSpeechRecognition: unknown; SpeechRecognition: unknown };
    w.heard = []; w.asked = [];
    class Ear {
      lang = ""; onresult: ((e: unknown) => void) | null = null; onerror: ((e: unknown) => void) | null = null; onend: (() => void) | null = null;
      timer = 0; over = false;
      start() { w.asked.push(this.lang); this.wait(); }
      wait() {
        const next = w.heard.shift();
        if (next === undefined) { this.timer = window.setTimeout(() => this.wait(), 100); return; }
        if (typeof next !== "string") { this.onerror?.(next); this.end(); return; }
        const half = Math.ceil(next.length / 2);
        this.onresult?.({ results: [{ 0: { transcript: next.slice(0, half) } }] });
        this.timer = window.setTimeout(() => this.onresult?.({ results: [{ 0: { transcript: next } }] }), 60);
      }
      end() { if (!this.over) { this.over = true; window.clearTimeout(this.timer); this.onend?.(); } }
      stop() { this.end(); }
      abort() { this.end(); }
    }
    w.webkitSpeechRecognition = Ear; w.SpeechRecognition = Ear;
  });
  return context;
}

async function type(page: Page, text: string, next: string | RegExp) {
  await page.getByLabel("Or type your answer").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(helpline(page).getByText(next).last()).toBeVisible({ timeout: 40_000 });
}
async function choose(page: Page, label: string, next: string | RegExp) {
  await page.getByRole("group", { name: "Quick answers" }).getByRole("button", { name: label, exact: true }).click();
  await expect(helpline(page).getByText(next).last()).toBeVisible({ timeout: 40_000 });
}
async function clean(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "sideways scrolling").toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("without speech: a typed call files a case, the department claims it is done, a second call says no", async ({ browser }) => {
  test.setTimeout(240_000);
  const context = await withoutSpeech(browser, 320);
  const page = await context.newPage();
  let ref = "", code = "";

  await test.step("the first call files the complaint", async () => {
    await page.goto("/call");
    await expect(page.getByText("This browser cannot turn speech into text.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Call the Glass Wall helpline" }).click();
    await expect(helpline(page).getByText("Do you agree?", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Speak" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Type instead" })).toHaveCount(0); // there is nothing else
    await clean(page);
    await choose(page, "Yes", /What would you like to do/);
    await choose(page, "Report a problem", /What happened\?/);
    // Everything the model could read from this sentence is asked for when it does not.
    await page.getByLabel("Or type your answer").fill("The street light on pole 77 near the park gate in Hebbal has been off for two weeks. The lane is dark at night.");
    await page.getByRole("button", { name: "Send" }).click();
    const answers: [RegExp, string][] = [[/Which ward or neighbourhood/, "Hebbal"], [/More than one ward/, "Hebbal"], [/Since when/, "two weeks"], [/Which service/, "roads and street lights"], [/fits best/, "Streetlight not working"], [/Is it dangerous/, "no"], [/Is it the same problem|Is this the same problem/, "no"], [/Say yes to file it/, "yes"]];
    for (let i = 0; i < 14; i++) {
      await expect(page.getByRole("button", { name: "Send" }).or(page.getByRole("button", { name: "New call" })).first()).toBeVisible();
      await expect(page.getByText("One moment…")).toHaveCount(0, { timeout: 40_000 });
      if (await page.getByRole("heading", { name: "Call ended" }).isVisible()) break;
      const last = await helpline(page).locator("p").last().innerText();
      const answer = answers.find(([q]) => q.test(last))?.[1];
      expect(answer, `no answer for: ${last}`).toBeDefined();
      await page.getByLabel("Or type your answer").fill(answer!);
      await page.getByRole("button", { name: "Send" }).click();
    }
    await expect(page.getByRole("heading", { name: "Call ended" })).toBeVisible();
    ref = (await page.locator("dd").filter({ hasText: /^GW\/\d{4}\/ROA\/\d{6}$/ }).innerText()).trim();
    code = (await page.locator("dd").filter({ hasText: /^\d{6}$/ }).innerText()).trim();
    await clean(page);
  });

  await test.step("the department says that the work is done, and the audit lets it pass", async () => {
    const officer = await (await browser.newContext({ storageState: stateOf("off014") })).newPage();
    await officer.goto("/officer?tab=unassigned");
    const next = officer.getByRole("link", { name: "Next 20 cases" });
    while (!(await officer.getByText(ref).isVisible()) && (await next.isVisible())) await officer.goto((await next.getAttribute("href"))!);
    await officer.locator('a[href^="/officer/"]').filter({ hasText: ref }).or(officer.getByRole("row").filter({ hasText: ref }).locator('a[href^="/officer/"]')).first().click();
    await expect(officer.getByText("Reported by phone").first()).toBeVisible();
    await officer.getByRole("button", { name: "Take this case" }).click();
    const step = officer.getByRole("complementary", { name: "Your next step" });
    await expect(step.getByRole("heading", { name: "You hold this case" })).toBeVisible();
    await officer.getByLabel("What was done?").or(officer.getByRole("textbox", { name: /closure|remark|done/i })).first().fill(`Replaced the burnt LED lamp and the loose wire on pole 77 near the park gate in Hebbal on 30 December, tested after dark at 19:10, light is on. Job card ${code}.`);
    await officer.getByRole("button", { name: "Submit closure" }).click();
    await expect(step.getByRole("heading", { name: "The citizen decides now" })).toBeVisible({ timeout: 45_000 });
    await officer.context().close();
  });

  await test.step("the second call says no, and the case moves up", async () => {
    await page.getByRole("button", { name: "New call" }).click();
    await page.getByRole("button", { name: "Call the Glass Wall helpline" }).click();
    await choose(page, "Yes", /What would you like to do/);
    await choose(page, "Answer about a case", /last six digits/);
    await type(page, ref, /six-digit code/);
    await type(page, code.split("").join(" "), /Is it really fixed\?/);
    await expect(helpline(page).getByText(/The department says: Replaced the burnt LED lamp/)).toBeVisible();
    await choose(page, "No", /Shall I record that\?/);
    await choose(page, "Yes", /The case is open again and went to the department supervisor/);
    await expect(page.getByRole("link", { name: /See the case on its public page/ })).toHaveAttribute("href", `/case/${ref.replaceAll("/", "-")}`);
    expect(await page.locator("dd").filter({ hasText: /^\d{6}$/ }).count(), "the code is shown once only").toBe(0);
  });

  await test.step("the e-mail draft is ready, and the public sees the claim and the answer", async () => {
    const admin = await (await browser.newContext({ storageState: stateOf("admin") })).newPage();
    await admin.goto("/admin");
    await expect(admin.getByRole("button", { name: `Approve the e-mail about ${ref}` })).toBeVisible();
    await admin.context().close();
    await page.goto(`/case/${ref.replaceAll("/", "-")}`);
    const body = await page.content();
    for (const secret of ["pole 77", "park gate", "burnt LED", code, "Phone caller", "two weeks"]) expect(body, secret).not.toContain(secret);
    await page.goto("/scoreboard");
    await expect(page.getByRole("region", { name: "Reported by phone" }).getByText("Claimed closed")).toBeVisible();
    await clean(page);
  });
  await context.close();
});

test("with speech: the helpline listens after each question, in the chosen language", async ({ browser }) => {
  const context = await withSpeech(browser);
  const page = await context.newPage();
  const say = (text: string | { error: string }) => page.evaluate((t) => { (window as unknown as { heard: unknown[] }).heard.push(t); }, text);
  await page.goto("/call");
  await page.getByRole("radio", { name: "हिन्दी" }).check();
  await expect(page.getByText("Hindi sentences are not yet reviewed by a native speaker.")).toBeVisible();
  await page.getByRole("button", { name: "Call the Glass Wall helpline" }).click();
  await expect(helpline(page).getByText("क्या आप सहमत हैं?", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: /^(Speak|Stop listening)$/ }).click(); // does not wait until the helpline has finished
  await expect(page.getByText("Listening. Please speak now.")).toBeVisible();
  await say("हाँ");
  await expect(helpline(page).getByText("आप क्या करना चाहते हैं", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { asked: string[] }).asked[0])).toBe("hi-IN");
  const aloud = page.getByLabel("Read aloud"); // only on a device with a Hindi voice
  if (await aloud.isVisible()) { await aloud.uncheck(); await page.getByRole("button", { name: "Speak" }).click(); }
  await expect(page.getByText("Listening. Please speak now.")).toBeVisible();
  await say({ error: "no-speech" });
  await expect(page.getByText("I did not hear anything.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Speak" }).click();
  await say("नई समस्या बताना");
  await expect(helpline(page).getByText("क्या हुआ है?", { exact: false })).toBeVisible();
  await expect(page.getByText("Listening. Please speak now.")).toBeVisible(); // by itself now
  await say({ error: "not-allowed" });
  await expect(page.getByText("This page may not use the microphone.", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Or type your answer")).toBeFocused();
  await clean(page);
  await page.getByRole("button", { name: "Hang up" }).click();
  await expect(page.getByRole("heading", { name: "Start a call" })).toBeVisible();
  await context.close();
});

test("whatever goes wrong with the microphone, the caller reads why and goes on in writing", async ({ browser }) => {
  const context = await withSpeech(browser);
  const page = await context.newPage();
  const say = (text: string | { error: string }) => page.evaluate((t) => { (window as unknown as { heard: unknown[] }).heard.push(t); }, text);
  const field = page.getByLabel("Or type your answer"), speakNow = page.getByRole("button", { name: "Speak", exact: true }), typeInstead = page.getByRole("button", { name: "Type instead" });
  await page.goto("/call");
  await page.getByRole("button", { name: "Type instead" }).click(); // a call that begins in writing
  await expect(helpline(page).getByText("Do you agree?", { exact: false })).toBeVisible();
  for (const [error, text] of [
    ["not-allowed", "This page may not use the microphone."], ["no-speech", "I did not hear anything."], ["audio-capture", "The browser found no microphone"],
    ["network", "The speech service of the browser did not answer. In Chrome that is a service of Google"], ["language-not-supported", "This browser cannot understand the chosen language."], ["aborted", "The browser could not turn your voice into text."],
  ] as const) {
    await speakNow.click();
    await expect(page.getByText("Listening. Please speak now.")).toBeVisible();
    await expect(typeInstead).toBeVisible();
    await say({ error });
    await expect(page.getByRole("alert").getByText(text, { exact: false }), error).toBeVisible();
    await expect(field, error).toBeFocused();
    await expect(page.getByText("Your turn.")).toBeVisible();
  }
  await speakNow.click();
  await expect(page.getByText("I do not hear anything yet.", { exact: false })).toBeVisible({ timeout: 8_000 });
  await expect(page.getByText("Listening. Please speak now.")).toBeVisible(); // it goes on listening
  await clean(page);
  await typeInstead.click();
  await expect(field).toBeFocused();
  await expect(page.getByText("I do not hear anything yet.", { exact: false })).toHaveCount(0);
  await type(page, "Yes", /What would you like to do/);
  await expect(page.getByText("Your turn.")).toBeVisible(); // and does not listen again by itself
  await context.close();
});

test("the self-test says what works, what fails and what to do", async ({ browser }) => {
  const context = await withSpeech(browser);
  const page = await context.newPage();
  const say = (text: string | { error: string }) => page.evaluate((t) => { (window as unknown as { heard: unknown[] }).heard.push(t); }, text);
  const row = (name: string) => page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
  await page.goto("/call");
  await page.getByRole("link", { name: "Test the microphone first" }).click();
  await expect(page).toHaveURL(/\/call\/check$/);
  await expect(row("Browser").getByText(/^(Headless)?Chrome \d+/i)).toBeVisible();
  for (const name of ["Safe connection", "Speech to text"]) await expect(row(name).getByText("Pass")).toBeVisible();
  await expect(row("Listening").getByText("Unknown")).toBeVisible();
  await expect(page.getByText("Not known yet. Test the microphone.")).toBeVisible();
  for (const [error, text] of [["not-allowed", "The browser refused the microphone."], ["network", "some networks block it"], ["audio-capture", "found no microphone"], ["no-speech", "heard no words"], ["language-not-supported", "cannot understand the chosen language"]] as const) {
    await page.getByRole("button", { name: "Test the microphone" }).click();
    await expect(page.getByText("Listening. Please say:", { exact: false })).toBeVisible();
    await say({ error });
    await expect(row("Listening").getByText("Fail"), error).toBeVisible();
    await expect(row("Listening").getByText(text, { exact: false }), error).toBeVisible();
    await expect(page.getByText("Speaking does not work here right now.", { exact: false })).toBeVisible();
  }
  await page.getByRole("button", { name: "Test the microphone" }).click();
  await say("the street light near the park is off");
  await expect(row("Listening").getByText("Pass")).toBeVisible();
  await expect(row("Listening").getByText("“the street light near the park is off”", { exact: false })).toBeVisible();
  await clean(page);
  await context.close();

  const without = await withoutSpeech(browser, 320);
  const other = await without.newPage();
  await other.goto("/call/check");
  await expect(other.getByText("This browser does not offer it. Use Chrome, or type your answers.")).toBeVisible();
  await expect(other.getByRole("button", { name: "Test the microphone" })).toBeDisabled();
  await clean(other);
  await without.close();
});

test("a lost answer is asked for again and counts once, and a refusal ends the call", async ({ browser }) => {
  const context = await withoutSpeech(browser);
  const page = await context.newPage();
  await page.goto("/call");
  await page.getByRole("button", { name: "Call the Glass Wall helpline" }).click();
  await expect(helpline(page).getByText("Do you agree?", { exact: false })).toBeVisible();
  let turns = 0;
  await page.route("**/api/calls/*/turns", async (route) => { if (turns++ === 0) { await route.fetch(); await route.abort("connectionreset"); } else await route.continue(); });
  await choose(page, "Yes", /What would you like to do/);
  expect(turns).toBe(2);
  await expect(helpline(page).getByText("What would you like to do", { exact: false })).toHaveCount(1);
  await page.getByRole("button", { name: "Hang up" }).click();
  await page.getByRole("button", { name: "Call the Glass Wall helpline" }).click();
  await choose(page, "No", /We have stored nothing that you said/);
  await expect(page.getByRole("heading", { name: "Call ended" })).toBeVisible();
  await context.close();
});

test("the simulator plays a call from the admin page through the same helpline", async ({ browser }) => {
  const context = await browser.newContext({ storageState: stateOf("admin") });
  const page = await context.newPage();
  await page.goto("/admin");
  const box = page.getByRole("region", { name: "Simulate a call" });
  await box.getByRole("button", { name: "Play the first call" }).click();
  await expect(box.getByText("The call has ended.")).toBeVisible({ timeout: 75_000 });
  await expect(box.getByLabel("Case number")).toHaveValue(/^GW\/\d{4}\/ROA\/\d{6}$/);
  await expect(box.getByLabel("Secret code")).toHaveValue(/^\d{6}$/);
  await box.getByRole("button", { name: "Play the second call" }).click();
  await expect(box.getByText(/The department has not said yet that the work is done/)).toBeVisible({ timeout: 30_000 });
  await context.close();
});

test("only this page may use the microphone, and links load it afresh", async ({ page, request }) => {
  expect((await request.get("/call")).headers()["permissions-policy"]).toContain("microphone=(self)");
  expect((await request.get("/call/check")).headers()["permissions-policy"]).toContain("microphone=(self)");
  for (const path of ["/", "/scoreboard", "/login"]) expect((await request.get(path)).headers()["permissions-policy"], path).toContain("microphone=()");
  await page.goto("/how-it-works", { waitUntil: "networkidle" });
  const loaded = page.waitForRequest((r) => r.resourceType() === "document" && new URL(r.url()).pathname === "/call");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Call" }).click();
  await loaded;
  expect(await page.evaluate(() => (document as unknown as { permissionsPolicy?: { allowsFeature(f: string): boolean } }).permissionsPolicy?.allowsFeature("microphone") ?? true)).toBe(true);
});
