import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("organizer can run the Eventbrite API readiness check from the handoff card", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page, 8000);

  const eventbrite = artifact(page, "Eventbrite copy");
  await expect(eventbrite).toContainText("Open in Eventbrite");
  await expect(eventbrite.locator(".eb-copy-block")).toBeVisible();
  await expect(eventbrite.locator(".api-check")).toBeVisible();

  await eventbrite.getByPlaceholder(/Optional Eventbrite event ID/).fill("1234567890");
  await eventbrite.getByRole("button", { name: /Check Eventbrite API/i }).click();

  expectNoPageErrors(pageErrors);
  await expect(page.getByRole("status")).toContainText(/Eventbrite check:/);
  await expect(eventbrite.locator(".compact-list")).toContainText(/eventbrite\.(auth|users\.me|api)/);
  await expect(eventbrite).toContainText(/human approval|manual|credential/i);
});
