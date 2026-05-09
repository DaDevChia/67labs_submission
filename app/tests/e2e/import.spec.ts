import { expect, test } from "@playwright/test";
import { artifact, collectPageErrors, expectNoPageErrors, startDemo } from "./handoff-helpers";

test("organizer imports Eventbrite-style attendee CSV and filters the participant list", async ({ page }) => {
  const pageErrors = collectPageErrors(page);

  await startDemo(page, 6000);

  const participants = artifact(page, "Participants");
  await expect(participants).toContainText("searchable CSV import");
  await participants.locator("textarea.raw-csv").fill(`name,email,skills,interests,checkedIn,lookingForTeam,preferredApis
Taylor Ng,taylor@example.com,frontend;voice,announcements;helpdesk,true,true,OpenAI;ElevenLabs`);
  await participants.getByRole("button", { name: "Import attendees" }).click();
  await participants.getByPlaceholder(/Search attendees/).fill("Taylor");

  expectNoPageErrors(pageErrors);
  await expect(participants).toContainText("Taylor Ng");
  await expect(participants).toContainText("frontend, voice");
  await expect(participants).toContainText("Looking");
});
