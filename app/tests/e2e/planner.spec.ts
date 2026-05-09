import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("run demo materializes the handoff artifacts and agent trace", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page);

  expectNoPageErrors(pageErrors);
  await expect(artifact(page, "Multi-agent workflow")).toBeVisible();
  await expect(artifact(page, "Event brief").locator(".kv-input").first()).toHaveValue(/AI Engineer Hackathon/);
  await expect(artifact(page, "Prerequisite tree")).toContainText("Eventbrite copy approved");
  await expect(artifact(page, "Sponsor / partner matching")).toContainText("OpenAI");
  await expect(artifact(page, "Catering shortlist")).toContainText("Request quotes");
  await expect(artifact(page, "Eventbrite copy")).toContainText("Open in Eventbrite");
  await expect(artifact(page, "Eventbrite copy").locator(".api-check")).toBeVisible();
  await expect(artifact(page, "Email campaign")).toContainText(/Approve all/);
  await expect(artifact(page, "Demo readiness audit")).toContainText("Intervene");
  await expect(page.getByRole("heading", { name: "Plan ready to ship" })).toBeVisible();

  await page.getByPlaceholder(/Search artifacts/).fill("exa.search");
  await expect(artifact(page, "Search: exa.search")).toContainText("trace");
  await expect(artifact(page, "Search: exa.search")).toContainText("exa.search");
});
