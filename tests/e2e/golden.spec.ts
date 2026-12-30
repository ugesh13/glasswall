import { type Browser, expect, type Page, test } from "@playwright/test";

/** docs/DemoScript.md, scenes 2 to 9, in the order of the GW-3 "Must-Show Demo". Every person has
 *  their own browser context, like the separate browser profiles used for the recording. */
async function login(browser: Browser, key: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/login");
  await page.locator(`button[value="${key}"]`).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login") || u.searchParams.has("error"));
  // One run signs in 6 times and the site allows 10 a minute per network: wait a minute between two runs.
  expect(new URL(page.url()).searchParams.get("error"), "sign-in was refused").toBeNull();
  return page;
}
const panel = (page: Page, name: string) => page.getByRole("complementary", { name });
const step = "Your next step";

test("a complaint goes from filing to a rejected fake closure, an escalation and the public view", async ({ browser }) => {
  const [asha, off014, off021, sup02, admin] = await Promise.all((["asha", "off014", "off021", "sup02", "admin"] as const).map((key) => login(browser, key))) as [Page, Page, Page, Page, Page];
  const anyone = await (await browser.newContext()).newPage();
  let id = "", ref = "";

  await test.step("1 and 2: Asha files a complaint and the clock starts", async () => {
    await asha.goto("/citizen/new");
    const submit = asha.getByRole("button", { name: "File complaint" });
    await asha.getByRole("button", { name: "Streetlight" }).click();
    await expect(asha.getByLabel("Title")).toHaveValue(/pole 4521/);
    await asha.getByLabel("Ward or area in Bengaluru (optional)").fill("Indiranagar");
    await expect(submit).toBeDisabled(); // no consent, no filing
    await asha.getByRole("checkbox", { name: /privacy notice/ }).check();
    await asha.getByRole("checkbox", { name: /terms/ }).check();
    await submit.click();
    const anyway = asha.getByRole("button", { name: "File anyway" });
    await expect(anyway.or(asha.getByRole("heading", { name: "What happened" }))).toBeVisible();
    if (await anyway.isVisible()) await anyway.click(); // an earlier run filed the same text
    await asha.waitForURL(/\/citizen\/[0-9a-f-]{36}$/);
    id = asha.url().split("/").pop()!;
    ref = (await asha.getByText(/GW\/\d{4}\/ROA\/\d{6}/).first().innerText()).match(/GW\/\d{4}\/ROA\/\d{6}/)![0];
    await expect(asha.getByText(/% used, .* left/).first()).toBeVisible();
    const office = asha.getByRole("region", { name: "Responsible office" });
    await expect(office.getByText("Ward: Indiranagar (Central)")).toBeVisible();
    await expect(office.getByRole("link", { name: "1533" })).toHaveAttribute("href", "tel:1533");
  });

  await test.step("3: ownership and a hand-off with a reason", async () => {
    await off014.goto(`/officer/${id}`);
    await off014.getByRole("button", { name: "Take this case" }).click();
    await expect(panel(off014, step).getByRole("heading", { name: "You hold this case" })).toBeVisible();
    await off014.getByText("Hand over to a colleague").click();
    await off014.getByLabel("Officer", { exact: true }).selectOption({ label: "OFF-021" });
    await off014.getByLabel("Reason").fill("OFF-021 works in Zone C this week");
    await off014.getByRole("button", { name: "Hand over", exact: true }).click();
    await expect(panel(off014, step).getByRole("heading", { name: "OFF-021 holds this case" })).toBeVisible();
    await expect(off014.getByText(/Reason: OFF-021 works in Zone C/)).toBeVisible();
  });

  await test.step("4: the audit returns a fake closure and lets a specific one through", async () => {
    await off021.goto(`/officer/${id}`);
    await off021.getByRole("button", { name: "Fill in a stock phrase" }).click();
    await off021.getByRole("button", { name: "Submit closure" }).click();
    await expect(panel(off021, step).getByText("Suspect", { exact: true }).or(panel(off021, step).getByText("Invalid", { exact: true }))).toBeVisible({ timeout: 30_000 });
    await expect(panel(off021, step).getByRole("heading", { name: "The audit returned your closure" })).toBeVisible();
    await off021.getByRole("button", { name: "Fill in a specific remark" }).click();
    await off021.getByRole("button", { name: "Submit closure" }).click();
    await expect(panel(off021, step).getByText("Genuine", { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(panel(off021, step).getByRole("heading", { name: "The citizen decides now" })).toBeVisible();
  });

  await test.step("5: Asha rejects it, and the case moves to a supervisor by itself", async () => {
    await asha.reload();
    const yes = asha.getByRole("button", { name: "Yes, it is fixed" });
    const no = asha.getByRole("button", { name: "No, it is not fixed" });
    const [a, b] = [await yes.boundingBox(), await no.boundingBox()];
    expect(a!.height).toBe(b!.height); // equal weight, no dark pattern
    expect(Math.abs(a!.width - b!.width)).toBeLessThan(2);
    await no.click();
    const dialog = asha.getByRole("dialog");
    await dialog.getByRole("button", { name: "It is not fixed" }).click();
    await expect(dialog.getByText("Choose a reason first.")).toBeVisible();
    await dialog.getByLabel("The problem is still there").check();
    await dialog.getByRole("button", { name: "It is not fixed" }).click();
    await expect(dialog).toBeHidden();
    await expect(asha.getByText("L1 Supervisor").first()).toBeVisible();
    await sup02.goto("/officer?tab=escalations");
    // The list starts with the most time used. After many demos without a reset, a fresh case is on a later page.
    const next = sup02.getByRole("link", { name: "Next 20 cases" });
    while (!(await sup02.getByText(ref).isVisible()) && (await next.isVisible())) await sup02.goto((await next.getAttribute("href"))!);
    await expect(sup02.getByText(ref)).toBeVisible();
  });

  await test.step("5b: the e-mail about the escalation is ready, and the demo refuses to send it to an office", async () => {
    await sup02.goto(`/officer/${id}`);
    const mail = sup02.getByRole("listitem").filter({ has: sup02.getByRole("button", { name: `Approve and send the e-mail about ${ref}` }) });
    await expect(mail.getByText("Waiting for approval")).toBeVisible();
    await mail.getByText("Read the e-mail").click();
    await expect(mail.getByText(`/case/${ref.replaceAll("/", "-")}`)).toBeVisible();
    for (const secret of ["pole 4521", "Asha", "Canal Colony"]) await expect(mail).not.toContainText(secret);
    await mail.getByRole("button", { name: /Approve and send/ }).click();
    await expect(mail.getByText(/^(Approved, not sent|Sent)$/)).toBeVisible();
  });

  await test.step("6: a missed deadline escalates with no other click", async () => {
    await admin.goto("/admin");
    await admin.getByRole("button", { name: "+4 days" }).click();
    await expect(admin.getByText(/Moved 4 days forward/)).toBeVisible({ timeout: 45_000 });
    await expect(admin.getByText(/ahead of real time/)).toBeVisible();
    await asha.reload();
    await expect(asha.getByText(/L[23] (Dept head|Nodal officer)/).first()).toBeVisible();
    await expect(asha.getByText("Read the notice that was sent").first()).toBeVisible();
  });

  await test.step("7: the public page shows every holder and nothing personal", async () => {
    await anyone.goto(`/case/${ref.replaceAll("/", "-")}`);
    const table = anyone.getByRole("table", { name: "Everyone who held this case" });
    await expect(table.getByRole("rowheader", { name: "OFF-014" })).toBeVisible();
    await expect(table.getByRole("rowheader", { name: "OFF-021" })).toBeVisible();
    await expect(table.getByRole("rowheader", { name: "SUP-02" })).toBeVisible();
    const body = await anyone.content();
    for (const secret of ["pole 4521", "Asha", "Canal Colony", "works in Zone C", "@glasswall", "two people have already tripped", "Indiranagar"]) expect(body).not.toContain(secret);
  });

  await test.step("9: the admin sees flags of manipulation and one person who was left alone", async () => {
    await expect(admin.getByRole("heading", { name: "False reports and manipulation" })).toBeVisible();
    await expect(admin.getByRole("rowheader", { name: "Flood of duplicates" }).first()).toBeVisible();
    await expect(admin.getByRole("rowheader", { name: /Confirmed from the officer/ }).first()).toBeVisible();
    await expect(admin.getByText("Looked at, and not flagged")).toBeVisible();
  });

});

/** The clock is shared by every visitor, so it goes back to real time even when a step above failed. */
test.afterAll(async ({ browser }) => {
  const admin = await login(browser, "admin");
  const back = admin.getByRole("button", { name: "Real time" });
  if (await back.isEnabled()) { await back.click(); await expect(admin.getByText(/Back to real time/)).toBeVisible({ timeout: 45_000 }); }
});
