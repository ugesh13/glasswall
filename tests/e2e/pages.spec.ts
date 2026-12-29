import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { stateOf } from "./people";

/** Read-only checks of every page, on a laptop and on a small phone. */
const SIZES = [{ name: "laptop", width: 1440, height: 900 }, { name: "phone", width: 320, height: 700 }];
const PUBLIC = ["/", "/scoreboard", "/scoreboard/ROA", "/patterns", "/metrics", "/how-it-works", "/login", "/privacy", "/terms", "/grievance", "/accessibility", "/data-disclosure"];
const SIGNED_IN: [person: string, path: string][] = [["asha", "/citizen"], ["asha", "/citizen/new"], ["off014", "/officer"], ["sup02", "/officer"], ["admin", "/admin"]];

async function open(browser: Browser, size: (typeof SIZES)[number], path: string, person?: string): Promise<{ page: Page; problems: string[] }> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, reducedMotion: "reduce", ...(person && { storageState: stateOf(person) }) });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" || /hydrat|content security/i.test(m.text())) problems.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => problems.push(e.message));
  const response = await page.goto(path, { waitUntil: "load" });
  expect(response?.status(), path).toBe(200);
  return { page, problems };
}

async function check(page: Page, problems: string[]): Promise<void> {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page).toHaveTitle(/Glass Wall/);
  await expect(page.getByText("Synthetic demo data", { exact: false }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, "sideways scrolling").toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  expect(problems).toEqual([]);
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    for (const path of PUBLIC) test(path, async ({ browser }) => { const { page, problems } = await open(browser, size, path); await check(page, problems); await page.context().close(); });
    for (const [person, path] of SIGNED_IN) test(`${path} as ${person}`, async ({ browser }) => { const { page, problems } = await open(browser, size, path, person); await check(page, problems); await page.context().close(); });

    test("one case, seen by the public, the citizen and the officer", async ({ browser }) => {
      const list = await open(browser, size, "/citizen", "asha");
      const mine = await list.page.locator('a[href^="/citizen/"]:not([href="/citizen/new"])').first().getAttribute("href");
      await list.page.context().close();
      const own = await open(browser, size, mine!, "asha");
      await check(own.page, own.problems);
      const shared = await own.page.locator('a[href^="/case/"]').first().getAttribute("href");
      await own.page.context().close();
      const open1 = await open(browser, size, shared!);
      await check(open1.page, open1.problems);
      await open1.page.context().close();
      const queue = await open(browser, size, "/officer", "off014");
      const work = await queue.page.locator('a[href^="/officer/"]').first().getAttribute("href");
      await queue.page.context().close();
      const held = await open(browser, size, work!, "off014");
      await check(held.page, held.problems);
      await held.page.context().close();
    });
  });
}

test.describe("closed doors", () => {
  test("private areas send a visitor to the sign-in page and back", async ({ page }) => {
    for (const path of ["/citizen", "/officer", "/admin"]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}$`));
    }
  });

  test("a person cannot open another person's area, and gets a clear page", async ({ browser }) => {
    for (const [person, path] of [["asha", "/admin"], ["asha", "/officer"], ["off014", "/admin"], ["admin", "/citizen"]] as const) {
      const context = await browser.newContext({ storageState: stateOf(person) });
      const page = await context.newPage();
      const response = await page.goto(path);
      expect(response?.status(), `${person} ${path}`).toBe(403);
      await expect(page.locator("h1")).toHaveCount(1);
      await context.close();
    }
  });

  test("the API refuses strangers, other websites and unknown addresses", async ({ request, baseURL }) => {
    const own = { origin: new URL(baseURL!).origin };
    expect((await request.get("/api/complaints/mine")).status()).toBe(401);
    expect((await request.post("/api/admin/reset", { data: { confirm: "RESET" }, headers: own })).status()).toBe(401);
    expect((await request.post("/api/admin/reset", { data: { confirm: "RESET" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
    expect((await request.post("/api/cron/sweep")).status()).toBe(401);
    expect((await request.get("/api/public/cases/GW%2F2026%2FROA%2F999999")).status()).toBe(404);
    expect((await request.get("/no-such-page")).status()).toBe(404);
  });

  test("every page carries the security headers and a fresh script nonce", async ({ request }) => {
    const [a, b] = [(await request.get("/")).headers(), (await request.get("/")).headers()];
    expect(a["x-content-type-options"]).toBe("nosniff");
    expect(a["x-frame-options"]).toBe("DENY");
    expect(a["strict-transport-security"]).toContain("max-age");
    expect(a["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+'/);
    expect(a["content-security-policy"]).not.toBe(b["content-security-policy"]);
    expect(a["x-powered-by"]).toBeUndefined();
  });
});

test("one very long word never widens a page", async ({ browser }) => {
  for (const [person, list, link] of [["asha", "/citizen", 'a[href^="/citizen/"]:not([href="/citizen/new"])'], ["off014", "/officer", 'a[href^="/officer/"]']] as const) {
    const { page } = await open(browser, SIZES[1]!, list, person);
    const address = await page.locator(link).first().getAttribute("href");
    for (const path of [list, address!]) {
      await page.goto(path, { waitUntil: "networkidle" });
      const wide = await page.evaluate(() => {
        for (const e of document.querySelectorAll("main p, main h1, main h3, main blockquote, main th a")) (e.querySelector("a") ?? e).textContent = `https://maps.example.com/${"KA04SL004521B".repeat(30)}`;
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
      });
      expect(wide, `${path} as ${person}`).toBeLessThanOrEqual(0);
    }
    await page.context().close();
  }
});

test("a button never swallows a click while the page is still loading", async ({ browser }) => {
  const context = await browser.newContext({ storageState: stateOf("asha") });
  const page = await context.newPage();
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await page.route("**/*", async (route) => { if (route.request().resourceType() === "script") await held; await route.continue(); });
  await page.goto("/citizen/new", { waitUntil: "commit" });
  const example = page.getByRole("button", { name: "Streetlight" });
  await expect(example).toBeVisible();
  await expect(example).toBeDisabled();
  await expect(page.getByLabel("Title")).toBeDisabled();
  release();
  await page.waitForLoadState("load");
  await example.click();
  await expect(page.getByLabel("Title")).toHaveValue(/pole 4521/);
  await context.close();
});
