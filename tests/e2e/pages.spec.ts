import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { stateOf } from "./people";

/** Read-only checks of every page, on a laptop and on a small phone. */
const SIZES = [{ name: "laptop", width: 1440, height: 900 }, { name: "phone", width: 320, height: 700 }];
const PUBLIC = ["/", "/scoreboard", "/scoreboard/ROA", "/patterns", "/metrics", "/how-it-works", "/call", "/call/check", "/login", "/privacy", "/terms", "/grievance", "/accessibility", "/data-disclosure"];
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
  await expect(page.getByText("Workflow demo: synthetic cases and people.", { exact: false }).first()).toBeVisible();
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
      const cases = queue.page.locator('a[href^="/officer/"]');
      // After many demos without a reset this officer may hold no open case, so any free case will do.
      if ((await cases.count()) === 0) await queue.page.goto("/officer?tab=unassigned");
      const work = await cases.first().getAttribute("href");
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

  test("the browser keeps the pictures and the typeface between visits", async ({ request }) => {
    test.skip(!process.env.BASE_URL, "only the deployed site sends these headers");
    for (const path of ["/photo/lane-dusk.webp", "/photo/city.webp", "/fonts/public-sans.woff2"]) {
      const h = (await request.get(path)).headers();
      expect(Number(/max-age=(\d+)/.exec(h["cache-control"] ?? "")?.[1]), path).toBeGreaterThanOrEqual(86_400);
      expect(h["x-content-type-options"], path).toBe("nosniff");
    }
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("every public page can still be read", async ({ page }) => {
    for (const path of [...PUBLIC, "/case/GW-2026-ROA-000001"]) {
      await page.goto(path);
      await expect(page.locator("main h1").first(), path).toBeVisible();
      expect((await page.locator("main").innerText()).length, path).toBeGreaterThan(300);
      await expect(page.locator("main .skeleton"), path).toHaveCount(0);
    }
  });
});

test("an unknown case or department answers 404", async ({ request }) => {
  for (const path of ["/case/GW-2026-ROA-999999", "/case/nonsense", "/case/%25", "/scoreboard/XXX"]) expect((await request.get(path)).status(), path).toBe(404);
});

test("odd words in an address never break a page", async ({ request }) => {
  for (const path of ["/login?error=constructor", "/login?error=__proto__", "/scoreboard?sort=constructor&from=2026-13-45", "/scoreboard/ROA?page=1e99&status=toString", "/patterns?kind=constructor", "/case?ref=%25"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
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

/** What a visitor gets when the film cannot run: every part one below the other, each with its picture. */
async function expectStills(page: Page) {
  const film = page.locator(".film");
  await expect(film).toHaveAttribute("data-film", "off");
  const titles = film.locator(".film-beats > li :is(h1, h2)");
  await expect(titles).toHaveCount(7);
  for (const title of await titles.all()) {
    await title.scrollIntoViewIfNeeded();
    await expect(title).toBeVisible();
    await expect.poll(() => title.evaluate((e) => { let seen = 1; for (let n: Element | null = e; n; n = n.parentElement) seen *= Number(getComputedStyle(n).opacity); return seen; })).toBeGreaterThan(0.95);
  }
  await expect.poll(() => film.locator("img").evaluateAll((all) => all.filter((i) => (i as HTMLImageElement).checkVisibility() && !(i as HTMLImageElement).naturalWidth).length)).toBe(0);
  await expect(film.locator("canvas:visible")).toHaveCount(0);
}

/** True where the browser has to draw 3D with the processor, as on GitHub's machines. */
const withoutGraphicsCard = (page: Page) => page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return !gl || /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
});

test.describe("with motion", () => {
  test("without 3D, the home page shows all seven parts with their pictures", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
    await context.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext as (kind: string, ...rest: unknown[]) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith("webgl") ? null : real.call(this, kind, ...rest); } as typeof HTMLCanvasElement.prototype.getContext;
    });
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "load" });
    await expectStills(page);
    await context.close();
  });

  for (const size of [SIZES[0]!, { name: "phone", width: 390, height: 844 }]) {
    test(`the film on the home page plays on a ${size.name}, and only one part can be read at a time`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, reducedMotion: "no-preference" });
      const page = await context.newPage();
      const problems: string[] = [];
      page.on("console", (m) => { if (m.type() === "error") problems.push(m.text().slice(0, 200)); });
      page.on("pageerror", (e) => problems.push(e.message));
      await page.goto("/", { waitUntil: "load" });
      const film = page.locator(".film");
      await expect(film).toHaveAttribute("data-ready", "true", { timeout: 40_000 });
      const shown = page.locator(".film-beats > li[data-here] :is(h1, h2)");
      await expect(shown).toHaveText(/Closed is/);
      const seen = new Set<string>();
      for (let part = 0; part <= 28; part++) {
        await film.evaluate((e, share) => window.scrollTo({ top: share * (e.getBoundingClientRect().bottom + window.scrollY - window.innerHeight), behavior: "instant" }), part / 28);
        await page.waitForTimeout(350);
        if (await film.getAttribute("data-film") === "off") break;
        for (const title of await shown.allTextContents()) seen.add(title);
        expect(await shown.count()).toBeLessThanOrEqual(1);
      }
      // A computer without a graphics card may be too slow for the film. Then the still version has to be complete.
      if (await film.getAttribute("data-film") === "off") {
        expect(await withoutGraphicsCard(page), "the film may only give up without a graphics card").toBe(true);
        await expectStills(page);
      } else expect(seen.size).toBe(7);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      expect(problems).toEqual([]);
      await context.close();
    });
  }

  test("one lost download does not switch the film off", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
    const page = await context.newPage();
    let street = 0, light = 0;
    await page.route("**/photo/lane-dusk.webp", (route) => street++ === 0 ? route.abort("connectionreset") : route.continue());
    await page.route("**/photo/lane-lamp.webp", (route) => light++ === 0 ? route.abort("connectionreset") : route.continue());
    await page.goto("/", { waitUntil: "load" });
    const film = page.locator(".film");
    await expect(film).toHaveAttribute("data-ready", "true", { timeout: 40_000 });
    await page.mouse.wheel(0, 700);
    await expect.poll(() => [street, light], { timeout: 20_000 }).toEqual([2, 2]);
    await page.waitForTimeout(1500);
    if (!(await withoutGraphicsCard(page))) await expect(film).not.toHaveAttribute("data-film", "off");
    await context.close();
  });

  test("the skyline turns with the pointer and back to its resting angle", async ({ page }) => {
    await page.goto("/scoreboard", { waitUntil: "networkidle" });
    const angle = () => page.locator(".skyline").evaluate((e) => Math.round(parseFloat(getComputedStyle(e).getPropertyValue("--ry"))));
    expect(await angle()).toBe(0);
    await page.locator(".tower").nth(6).hover();
    await expect.poll(angle).toBeGreaterThan(3);
    await page.mouse.move(5, 5);
    await expect.poll(angle).toBe(0);
  });
});
