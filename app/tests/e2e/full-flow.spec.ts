import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("organizer can work across the handoff artifacts after the demo run", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page);

  await page.getByPlaceholder(/Search artifacts/).fill("OpenAI");
  await expect(artifact(page, "Search: OpenAI")).toContainText("OpenAI");

  const participants = artifact(page, "Participants");
  await participants.getByPlaceholder(/Search attendees/).fill("Noah");
  await expect(participants).toContainText("Noah Singh");

  const emails = artifact(page, "Email campaign");
  await emails.getByRole("button", { name: /Approve all/ }).click();
  await expect(emails).toContainText("Sending starts from the approved timeline");

  const cherry = artifact(page, "Audience Q&A");
  await cherry.getByPlaceholder(/Ask Cherry/).fill("When do demos start?");
  await cherry.getByRole("button", { name: "Ask Cherry" }).click();
  await expect(cherry).toContainText("18:00 demos");
  await expect(cherry).toContainText("AI Engineer Hackathon");
  await expect(page.getByRole("heading", { name: "Plan ready to ship" })).toBeVisible();

  expectNoPageErrors(pageErrors);
});
