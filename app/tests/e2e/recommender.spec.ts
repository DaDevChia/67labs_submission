import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("organizer sees sponsor track matching in the handoff", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page, 7000);

  const sponsors = artifact(page, "Sponsor / partner matching");
  await expect(sponsors).toContainText("Prize-winning track");
  await expect(sponsors).toContainText("OpenAI");
  await expect(sponsors).toContainText(/Cherry Pit Crew|AI Engineer Hackathon/);
  await expect(sponsors).toContainText("Docs");

  await page.getByPlaceholder(/Search artifacts/).fill("sponsor");
  await expect(artifact(page, "Search: sponsor")).toContainText("sponsor");

  expectNoPageErrors(pageErrors);
});
