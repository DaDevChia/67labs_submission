import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("organizer approves the handoff communications draft pack", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page, 9000);

  const emails = artifact(page, "Email campaign");
  await expect(emails).toContainText("Awaiting approval");
  await expect(emails.locator(".emails")).toContainText(/participants|judges|sponsors|vendors|volunteers/);

  await emails.getByRole("button", { name: /Approve all/ }).click();

  expectNoPageErrors(pageErrors);
  await expect(emails).toContainText("Sending starts from the approved timeline");
  await expect(page.getByText("All clear").or(page.getByText(/need[s]? you/))).toBeVisible();
});
