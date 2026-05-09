import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, openHandoff } from "./handoff-helpers";

test("organizer can run an arbitrary event prompt through the handoff", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await page.clock.install({ time: new Date("2026-05-09T00:00:00Z") });
  await openHandoff(page);
  await page.getByLabel("Event planning prompt").fill("Plan a 120-person biotech demo day in Boston tomorrow with judges, sponsors, and catered lunch.");
  await page.locator(".prompt-card").getByRole("button", { name: "Run plan" }).click();
  await page.clock.runFor(2500);

  const brief = artifact(page, "Event brief");
  await expect(brief.locator(".kv-input").nth(0)).toHaveValue("Biotech Demo Day");
  await expect(brief.locator(".kv-input").nth(2)).toHaveValue("Boston");
  await expect(brief.locator(".kv-input").nth(3)).toHaveValue("120 participants");
  await expect(brief.locator(".kv-input").nth(4)).toHaveValue("Tomorrow");
  expectNoPageErrors(pageErrors);
});

test("dock search opens local handoff results without leaving the workspace", async ({ page }) => {
  await openHandoff(page);

  await page.getByPlaceholder(/Search artifacts/).fill("Cherry");

  const search = page.locator("article").filter({ hasText: "Search: Cherry" });
  await expect(search.getByRole("heading", { name: "Search: Cherry" })).toBeVisible();
  await expect(search).toContainText("Local results");
  await expect(search).toContainText("artifact");
  await expect(search).toContainText("cherry");
  await expect(search).toContainText("Cherry Pit Crew");
  await expect(search).toContainText("Grounded research");
  await search.getByRole("button", { name: "Run web research" }).click();

  await expect(search.locator(".link-row").first()).toBeVisible({ timeout: 15000 });
});
