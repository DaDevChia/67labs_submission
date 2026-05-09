import { expect, test } from "@playwright/test";

test("server reports agent provider status without exposing secrets", async ({ request }) => {
  const response = await request.get("/api/providers");
  expect(response.ok()).toBeTruthy();
  const data = await response.json();

  expect(data.ok).toBe(true);
  expect(data.providers).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ provider: "openai" }),
      expect.objectContaining({ provider: "exa" }),
      expect.objectContaining({ provider: "eventbrite" })
    ])
  );
  expect(JSON.stringify(data)).not.toContain("sk-");
});
