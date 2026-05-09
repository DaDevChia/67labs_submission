import { expect, test } from "@playwright/test";
import { openHandoff } from "./handoff-helpers";

test("handoff initial screen shows the command center and empty artifact canvas", async ({ page }) => {
  await openHandoff(page);

  await expect(page.getByText("67labs").first()).toBeVisible();
  await expect(page.getByText("Event OS")).toBeVisible();
  await expect(page.locator(".prompt-card").getByRole("button", { name: "Run plan" })).toBeVisible();
  await expect(page.getByText("Workflow graph")).toBeVisible();
  await expect(page.getByText("Cards land here as agents finish their work.")).toBeVisible();
  await expect(page.getByPlaceholder(/Search artifacts/)).toBeVisible();
  await expect(page.getByText(/need[s]? you|No approvals waiting/)).toBeVisible();
});
