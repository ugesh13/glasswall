import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { stateOf } from "./people";

/** The golden path without a mouse: only Tab, Space, Enter, the arrow keys and typing. Every control that is used
 *  must be reachable with Tab and must show where the focus is. */
async function reach(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeEnabled();
  for (let i = 0; i < 90; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) {
      const ring = await target.evaluate((e) => { const s = getComputedStyle(e); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2; });
      expect(ring, "the focus is visible").toBe(true);
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error(`not reachable with Tab: ${target}`);
}
async function press(page: Page, target: Locator, key: "Enter" | "Space" = "Enter"): Promise<void> {
  await reach(page, target);
  await page.keyboard.press(key);
}
const as = async (browser: Browser, person: string): Promise<Page> => (await browser.newContext({ storageState: stateOf(person) })).newPage();
const nextStep = (page: Page) => page.getByRole("complementary", { name: "Your next step" });

test("the golden path works with the keyboard only", async ({ browser }) => {
  test.setTimeout(180_000);
  const asha = await (await browser.newContext()).newPage();
  let id = "", ref = "";

  await test.step("sign in and file a complaint", async () => {
    await asha.goto("/login?next=/citizen/new");
    await press(asha, asha.locator('button[value="asha"]'));
    await asha.waitForURL(/\/citizen\/new$/);
    await press(asha, asha.getByRole("button", { name: "Streetlight" }));
    await expect(asha.getByLabel("Title")).toHaveValue(/pole 4521/);
    await press(asha, asha.getByRole("checkbox", { name: /privacy notice/ }), "Space");
    await press(asha, asha.getByRole("checkbox", { name: /terms/ }), "Space");
    await press(asha, asha.getByRole("button", { name: "File complaint" }));
    const anyway = asha.getByRole("button", { name: "File anyway" });
    await expect(anyway.or(asha.getByRole("heading", { name: "What happened" }))).toBeVisible();
    if (await anyway.isVisible()) await press(asha, anyway); // an earlier run filed the same text
    await asha.waitForURL(/\/citizen\/[0-9a-f-]{36}$/);
    id = asha.url().split("/").pop()!;
    ref = (await asha.getByText(/GW\/\d{4}\/ROA\/\d{6}/).first().innerText()).match(/GW\/\d{4}\/ROA\/\d{6}/)![0];
  });

  await test.step("the officer takes the case, and the audit returns an empty closure", async () => {
    const officer = await as(browser, "off014");
    await officer.goto(`/officer/${id}`);
    await press(officer, officer.getByRole("button", { name: "Take this case" }));
    await expect(nextStep(officer).getByRole("heading", { name: "You hold this case" })).toBeVisible();
    await press(officer, officer.getByRole("button", { name: "Fill in a stock phrase" }));
    await press(officer, officer.getByRole("button", { name: "Submit closure" }));
    await expect(nextStep(officer).getByRole("heading", { name: "The audit returned your closure" })).toBeVisible({ timeout: 45_000 });
    await press(officer, officer.getByRole("button", { name: "Fill in a specific remark" }));
    await press(officer, officer.getByRole("button", { name: "Submit closure" }));
    await expect(nextStep(officer).getByRole("heading", { name: "The citizen decides now" })).toBeVisible({ timeout: 45_000 });
    await officer.context().close();
  });

  await test.step("the citizen says no", async () => {
    await asha.reload();
    await press(asha, asha.getByRole("button", { name: "No, it is not fixed" }));
    const dialog = asha.getByRole("dialog");
    await expect(dialog).toBeVisible();
    // Escape and the button again before the browser has reported that the dialog is closed: the second press counts.
    await asha.evaluate(async () => {
      document.querySelector<HTMLDialogElement>("dialog[open]")!.requestClose();
      for (let i = 0; i < 10; i++) await Promise.resolve(); // what a browser finishes between two key presses. "close" comes later
      [...document.querySelectorAll("button")].find((b) => b.textContent === "No, it is not fixed")!.click();
    });
    await asha.waitForTimeout(300);
    await expect(dialog).toBeVisible();
    await asha.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(asha.getByRole("button", { name: "No, it is not fixed" })).toBeFocused(); // back where it was opened
    await asha.keyboard.press("Enter");
    await press(asha, dialog.getByRole("radio").first());
    await asha.keyboard.press("Space");
    await expect(dialog.getByRole("radio").first()).toBeChecked();
    await press(asha, dialog.getByRole("button", { name: "It is not fixed" }));
    await expect(dialog).toBeHidden();
    await expect(asha.getByText("L1 Supervisor").first()).toBeVisible();
  });

  await test.step("the supervisor approves the e-mail, and the public page shows the case", async () => {
    const supervisor = await as(browser, "sup02");
    await supervisor.goto(`/officer/${id}`);
    await press(supervisor, supervisor.getByRole("button", { name: `Approve the e-mail about ${ref}` }));
    await expect(supervisor.getByRole("button", { name: `Copy the e-mail about ${ref}` })).toBeVisible();
    await supervisor.context().close();
    await asha.goto(`/case/${ref.replaceAll("/", "-")}`);
    await expect(asha.getByRole("table", { name: "Everyone who held this case" })).toBeVisible();
  });
  await asha.context().close();
});
