import { expect, test } from "@playwright/test";

test("communications and Eventbrite API routes return safe workflow results", async ({ request }) => {
  const communications = await request.post("/api/communications", {
    data: {
      eventBrief: {
        name: "AI Engineer Hackathon",
        eventType: "Hackathon",
        city: "Singapore",
        audience: "300 AI builders",
        attendeeCount: 300,
        dateTime: "Next weekend",
        budget: "TBD budget",
        goal: "Plan and run the event",
        sponsors: ["OpenAI", "Exa"],
        sourcePrompt: "Plan an AI hackathon",
        missing: []
      }
    }
  });
  expect(communications.ok()).toBeTruthy();
  const commsJson = await communications.json();
  expect(commsJson.result.drafts.length).toBeGreaterThan(0);
  expect(JSON.stringify(commsJson)).not.toContain("sk-");

  const eventbrite = await request.post("/api/eventbrite/check", {
    data: {
      eventId: ""
    }
  });
  expect(eventbrite.ok()).toBeTruthy();
  const eventbriteJson = await eventbrite.json();
  expect(eventbriteJson.result.trace.length).toBeGreaterThan(0);
  expect(JSON.stringify(eventbriteJson)).not.toContain("Bearer");
});
