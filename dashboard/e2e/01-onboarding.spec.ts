import { test, expect } from "@playwright/test";
import { EMPTY, SEEDED } from "../playwright.config";

const shot = (name: string) => ({ path: `test-results/flows/${name}.png`, fullPage: true });

test.describe("Flow 1 · a fresh deployment", () => {
  test("an empty dashboard tells you exactly how to fill it", async ({ page }) => {
    await page.goto(EMPTY);

    // The h1 is the screen's identity — it renders even with nobody uploaded.
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Team");

    // The onboarding block carries the exact command to run — not a generic
    // "no data" shrug.
    await expect(page.getByText("Nobody has uploaded sessions yet.")).toBeVisible();
    // ...pointed at this very server, as the browser reached it: never a
    // hard-coded localhost that only works on the operator's own machine.
    await expect(page.locator("code")).toHaveText(`uvx gnomon-cli --dashboard-url=${EMPTY}`);

    // No table, nothing pretending to have data.
    await expect(page.locator("table")).toHaveCount(0);

    await page.screenshot(shot("01-empty-state"));
  });

  test("the command copies with one click", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: EMPTY });
    await page.goto(EMPTY);

    const copy = page.getByRole("button", { name: "Copy command" });
    await copy.click();
    await expect(copy).toHaveText("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `uvx gnomon-cli --dashboard-url=${EMPTY}`
    );
  });

  test("a seeded dashboard shows the team instead", async ({ page }) => {
    await page.goto(SEEDED);
    await expect(page.getByRole("heading", { name: "People", exact: true })).toBeVisible();
    await expect(page.getByText("Nobody has uploaded sessions yet.")).toHaveCount(0);
  });
});
