import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("organizer reviews and acknowledges demo readiness flags", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page, 14000);

  const readiness = artifact(page, "Demo readiness audit");
  await expect(readiness).toContainText("2 flags");
  await expect(readiness).toContainText("Sponsor Compass");
  await expect(readiness).toContainText("Scope Volcano");
  await expect(readiness).toContainText("Intervene");

  await readiness.getByRole("button", { name: "Acknowledge & message flagged teams" }).click();

  expectNoPageErrors(pageErrors);
  await expect(readiness).toContainText("Reviewed");
});
