import { expect, test as setup } from "@playwright/test";
import { stateOf } from "./people";

/** Signs in once per person and keeps the cookies, so that the page checks stay below the sign-in limit. */

for (const person of ["asha", "off014", "sup02", "admin"]) {
  setup(`sign in as ${person}`, async ({ page }) => {
    await page.goto("/login");
    await page.locator(`button[value="${person}"]`).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    await page.context().storageState({ path: stateOf(person) });
  });
}
