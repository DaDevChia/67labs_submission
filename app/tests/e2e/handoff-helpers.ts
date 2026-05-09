import { expect, type Page } from "@playwright/test";

export function collectPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

export async function openHandoff(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /One prompt\. Five agents\. Event, shipped\./ })).toBeVisible();
}

export async function startDemo(page: Page, elapsedMs = 17000) {
  await page.clock.install({ time: new Date("2026-05-09T00:00:00Z") });
  await openHandoff(page);
  await page.locator(".prompt-card").getByRole("button", { name: "Run plan" }).click();
  await expect(page.getByRole("status")).toContainText("Building live operating plan");
  await page.clock.runFor(elapsedMs);
}

export function artifact(page: Page, title: string | RegExp) {
  return page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: title }) })
    .first();
}

export function expectNoPageErrors(errors: string[]) {
  expect(errors, `Unexpected page errors:\n${errors.join("\n")}`).toEqual([]);
}
