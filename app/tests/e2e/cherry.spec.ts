import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("audience Q&A surfaces event-state answers in the live handoff", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page, 13000);

  const cherry = artifact(page, "Audience Q&A");
  await expect(cherry).toContainText("Where is the event?");
  await expect(cherry).toContainText("AI Engineer Hackathon is planned for Singapore");
  await expect(cherry).toContainText("What about food?");
  await expect(cherry.locator(".cherry-ask")).toBeVisible();

  await cherry.getByPlaceholder(/Ask Cherry/).fill("When do demos start?");
  await cherry.getByRole("button", { name: "Ask Cherry" }).click();
  await expect(cherry).toContainText("18:00 demos");

  await cherry.getByRole("button", { name: "What about food?" }).click();
  await expect(cherry).toContainText("dietary labels");

  expectNoPageErrors(pageErrors);
});
