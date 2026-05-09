import { CommunicationDraft, CommunicationPack } from "@/types/communications";
import { EventBrief } from "@/types/workflow";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

export async function generateCommunicationPack(eventBrief: EventBrief | null): Promise<CommunicationPack> {
  if (process.env.TEST_AGENT_FAST_MODE === "1" || !process.env.OPENAI_API_KEY) {
    return {
      mode: "mock",
      model: getOpenAIModel(),
      drafts: fallbackDrafts(eventBrief),
      trace: [
        {
          tool: "openai.responses",
          status: process.env.OPENAI_API_KEY ? "mock" : "skipped",
          summary: process.env.OPENAI_API_KEY
            ? "Fast test mode: skipped live OpenAI communications generation."
            : "OPENAI_API_KEY missing; generated deterministic communication drafts."
        }
      ]
    };
  }

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: getOpenAIModel(),
        input: [
          {
            role: "system",
            content:
              "You are 67labs, an agentic event communications operator. Return JSON only. Every draft must be approval-gated and must not claim it was sent."
          },
          {
            role: "user",
            content: JSON.stringify({
              task: "Generate event communications pack",
              eventBrief,
              requiredAudiences: ["participants", "judges", "sponsors", "vendors", "volunteers"],
              requiredShape: {
                drafts: [
                  {
                    audience: "participants",
                    channel: "email",
                    subject: "string",
                    body: "string"
                  }
                ]
              }
            })
          }
        ],
        text: {
          format: {
            type: "json_object"
          }
        }
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI returned ${response.status}`);
    }

    const data = (await response.json()) as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> };
    const outputText = data.output_text ?? data.output?.flatMap((item) => item.content ?? []).map((content) => content.text ?? "").join("") ?? "";
    const parsed = JSON.parse(outputText || "{}") as { drafts?: Partial<CommunicationDraft>[] };
    const drafts = sanitizeDrafts(parsed.drafts, eventBrief);

    return {
      mode: "live",
      model: getOpenAIModel(),
      drafts,
      trace: [
        {
          tool: "openai.responses",
          status: "live",
          summary: `Generated ${drafts.length} approval-gated communication drafts.`
        }
      ]
    };
  } catch (error) {
    return {
      mode: "mock",
      model: getOpenAIModel(),
      drafts: fallbackDrafts(eventBrief),
      trace: [
        {
          tool: "openai.responses",
          status: "error",
          summary: `Communications generation failed; using deterministic fallback. ${error instanceof Error ? error.message : "Unknown error"}`
        }
      ]
    };
  }
}

function getOpenAIModel() {
  return process.env.OPENAI_MODEL || process.env.OPENAI_SMALL_MODEL || "gpt-5.5";
}

function sanitizeDrafts(value: unknown, eventBrief: EventBrief | null): CommunicationDraft[] {
  if (!Array.isArray(value) || value.length === 0) {
    return fallbackDrafts(eventBrief);
  }

  return value.slice(0, 8).map((draft, index) => {
    const item = draft as Partial<CommunicationDraft>;
    return {
      id: `comm-${index + 1}`,
      audience: isAudience(item.audience) ? item.audience : "participants",
      channel: item.channel === "announcement" ? "announcement" : "email",
      subject: typeof item.subject === "string" && item.subject ? item.subject : `${eventBrief?.name ?? "Hackathon"} update`,
      body: typeof item.body === "string" && item.body ? item.body : "Draft prepared for organiser review.",
      approvalStatus: "needs_approval"
    };
  });
}

function isAudience(value: unknown): value is CommunicationDraft["audience"] {
  return typeof value === "string" && ["participants", "judges", "sponsors", "vendors", "volunteers"].includes(value);
}

function fallbackDrafts(eventBrief: EventBrief | null): CommunicationDraft[] {
  const name = eventBrief?.name ?? "Event Operating Plan";
  const city = eventBrief?.city ?? "the target city";
  const eventType = eventBrief?.eventType ?? "event";
  const dateTime = eventBrief?.dateTime ?? "the published date";
  return [
    {
      id: "comm-participants",
      audience: "participants",
      channel: "email",
      subject: `${name}: arrival, team formation, and submission details`,
      body: `Hi, ${name} is planned in ${city} on ${dateTime}. Check in early, bring what you need for the ${eventType.toLowerCase()}, and watch for organiser updates on schedule, food, and support.`,
      approvalStatus: "needs_approval"
    },
    {
      id: "comm-judges",
      audience: "judges",
      channel: "email",
      subject: `${name}: judging packet and demo flow`,
      body: "Judges or reviewers will receive participant summaries, sponsor or partner context, presentation links, risks, and suggested questions. Please focus on clear outcomes and evidence.",
      approvalStatus: "needs_approval"
    },
    {
      id: "comm-sponsors",
      audience: "sponsors",
      channel: "email",
      subject: `${name}: sponsor office hours and track reminders`,
      body: "We will route participants to relevant sponsor or partner moments, highlight meaningful engagement, and prepare a post-event recap with evidence.",
      approvalStatus: "needs_approval"
    },
    {
      id: "comm-vendors",
      audience: "vendors",
      channel: "email",
      subject: `${name}: logistics confirmation`,
      body: "Please confirm delivery windows, dietary labels, contact person, loading access, cleanup plan, and emergency contact details.",
      approvalStatus: "needs_approval"
    }
  ];
}
