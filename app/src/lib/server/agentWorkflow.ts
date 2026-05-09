import { AgentEventbriteDraft, AgentPlanResult, AgentTraceStep, ProviderStatus } from "@/types/agent";
import { GeneratedPlan } from "@/types/domain";
import { EventBrief } from "@/types/workflow";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";
const EXA_SEARCH_URL = "https://api.exa.ai/search";
const EXA_TIMEOUT_MS = 8000;
const OPENAI_TIMEOUT_MS = 30000;

type ExaResult = {
  title?: string;
  url?: string;
  text?: string;
  summary?: string;
};

export function getProviderStatuses(): ProviderStatus[] {
  return [
    {
      provider: "openai",
      configured: Boolean(process.env.OPENAI_API_KEY),
      mode: process.env.OPENAI_API_KEY ? "live" : "mock",
      detail: process.env.OPENAI_API_KEY
        ? `Ready for Responses API with ${getOpenAIModel()}`
        : "Missing OPENAI_API_KEY; using deterministic agent fallback."
    },
    {
      provider: "exa",
      configured: Boolean(process.env.EXA_API_KEY),
      mode: process.env.EXA_API_KEY ? "live" : "mock",
      detail: process.env.EXA_API_KEY ? "Ready for venue/sponsor/Eventbrite research." : "Missing EXA_API_KEY; using seeded research."
    },
    {
      provider: "eventbrite",
      configured: Boolean(process.env.EVENTBRITE_PRIVATE_TOKEN || process.env.EVENTBRITE_API_KEY),
      mode: process.env.EVENTBRITE_PRIVATE_TOKEN || process.env.EVENTBRITE_API_KEY ? "live" : "mock",
      detail:
        process.env.EVENTBRITE_PRIVATE_TOKEN || process.env.EVENTBRITE_API_KEY
          ? "Credential present; create/update actions still require human approval."
          : "Missing Eventbrite credential; manual Eventbrite copy workflow enabled."
    }
  ];
}

export async function runEventPlanAgent(eventBrief: EventBrief | null): Promise<AgentPlanResult> {
  if (process.env.TEST_AGENT_FAST_MODE === "1") {
    const eventbrite = prepareEventbriteDraft(eventBrief);
    const plan = buildFallbackPlan(eventBrief);
    const trace: AgentTraceStep[] = [
      {
        tool: "exa.search",
        status: "mock",
        summary: `Fast test mode: skipped live Exa search while preserving agent trace shape for ${eventBrief?.name ?? "the event"}.`,
        sources: ["67labs/eventbrite.md"]
      },
      {
        tool: "eventbrite.prepare_event_draft",
        status: hasEventbriteCredential() ? "live" : "mock",
        summary: "Fast test mode: prepared Eventbrite draft without external mutation."
      },
      {
        tool: "openai.responses",
        status: "skipped",
        summary: `Fast test mode: generated deterministic operating plan from the organizer prompt. Production uses ${getOpenAIModel()}.`
      }
    ];
    return {
      mode: "mock",
      model: getOpenAIModel(),
      plan,
      eventbrite,
      research: trace.slice(0, 1),
      trace
    };
  }

  const trace: AgentTraceStep[] = [];
  const research = await researchEventOps(eventBrief);
  trace.push(...research);

  const eventbrite = prepareEventbriteDraft(eventBrief);
  trace.push({
    tool: "eventbrite.prepare_event_draft",
    status: hasEventbriteCredential() ? "live" : "mock",
    summary: hasEventbriteCredential()
      ? "Prepared Eventbrite payload for human approval; no publish/update call was executed."
      : "Prepared manual Eventbrite copy because Eventbrite credential is not configured."
  });

  const openaiResult = await synthesizePlanWithOpenAI(eventBrief, research, eventbrite);
  trace.push(openaiResult.trace);

  return {
    mode: openaiResult.mode,
    model: openaiResult.model,
    plan: openaiResult.plan,
    eventbrite,
    research,
    trace
  };
}

function getOpenAIModel() {
  return process.env.OPENAI_MODEL || process.env.OPENAI_SMALL_MODEL || "gpt-5.5";
}

function hasEventbriteCredential() {
  return Boolean(process.env.EVENTBRITE_PRIVATE_TOKEN || process.env.EVENTBRITE_API_KEY);
}

async function researchEventOps(eventBrief: EventBrief | null): Promise<AgentTraceStep[]> {
  if (!process.env.EXA_API_KEY) {
    return [
      {
        tool: "exa.search",
        status: "mock",
        summary: `Seeded research: ${eventBrief?.eventType ?? "event"} registration, logistics, and attendee import remain available without live Exa.`,
        sources: ["67labs/eventbrite.md", "seeded sponsor data"]
      }
    ];
  }

  const query = `${eventBrief?.city ?? "Singapore"} ${eventBrief?.eventType ?? "event"} venue Eventbrite free event registration sponsor partner event planning`;
  try {
    const response = await fetch(EXA_SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.EXA_API_KEY
      },
      signal: AbortSignal.timeout(EXA_TIMEOUT_MS),
      body: JSON.stringify({
        query,
        numResults: 4,
        contents: {
          text: {
            maxCharacters: 500
          },
          highlights: true,
          summary: true
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Exa returned ${response.status}`);
    }

    const data = (await response.json()) as { results?: ExaResult[] };
    const sources = (data.results ?? []).map((result) => result.url).filter((url): url is string => Boolean(url));
    return [
      {
        tool: "exa.search",
        status: "live",
        summary: `Searched live web for "${query}" and found ${sources.length} usable sources.`,
        sources
      }
    ];
  } catch (error) {
    return [
      {
        tool: "exa.search",
        status: "error",
        summary: `Exa search failed; using seeded research fallback. ${error instanceof Error ? error.message : "Unknown error"}`,
        sources: ["67labs/eventbrite.md", "seeded sponsor data"]
      }
    ];
  }
}

function prepareEventbriteDraft(eventBrief: EventBrief | null): AgentEventbriteDraft {
  const title = eventBrief?.name ?? "Event Operating Plan";
  const capacity = eventBrief?.attendeeCount ?? 300;
  const city = eventBrief?.city ?? "the target city";
  const eventType = eventBrief?.eventType ?? "event";
  const dateTime = eventBrief?.dateTime ?? "the published event date";
  const audience = eventBrief?.audience ?? `${capacity} participants`;
  return {
    title,
    summary: `${title} is a ${eventType.toLowerCase()} in ${city} for ${audience}.`,
    description:
      `Eventbrite-ready draft for ${dateTime}: explain the event goal, audience, agenda, venue, sponsors or partners, food and accessibility notes, what to bring, and any submission or participation deadlines. Human approval is required before creating or publishing an Eventbrite event.`,
    ticketType: "Free RSVP",
    capacity,
    publishMode: hasEventbriteCredential() ? "api_ready" : "manual_review"
  };
}

async function synthesizePlanWithOpenAI(
  eventBrief: EventBrief | null,
  research: AgentTraceStep[],
  eventbrite: AgentEventbriteDraft
): Promise<{ mode: "live" | "mock"; model: string; plan: GeneratedPlan | null; trace: AgentTraceStep }> {
  const model = getOpenAIModel();

  if (!process.env.OPENAI_API_KEY) {
    const plan = buildFallbackPlan(eventBrief);
    return {
      mode: "mock",
      model,
      plan,
      trace: {
        tool: "openai.responses",
        status: "skipped",
        summary: "OPENAI_API_KEY missing; generated deterministic operating plan from the organizer prompt."
      }
    };
  }

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content:
              "You are 67labs, an agentic event operations organiser. Produce concise JSON only. Respect human approval for all external actions."
          },
          {
            role: "user",
            content: JSON.stringify({
              task: "Generate an event operating plan",
              eventBrief,
              eventbrite,
              research,
              requiredShape: {
                concept: "string",
                positioning: "string",
                checklist: ["string"],
                runOfShow: ["string"],
                venueRecommendation: "specific venue recommendation string, or omit if unavailable",
                venueRequirements: ["string"],
                cateringRecommendation: "specific catering vendor/plan recommendation string, or omit if unavailable",
                cateringPlan: ["string"],
                logisticsChecklist: ["string"],
                lumaCopy: "Eventbrite-ready public event copy string",
                emailTimeline: ["string"]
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
    const parsed = JSON.parse(outputText || "{}") as Partial<GeneratedPlan>;
    const plan: GeneratedPlan = {
      concept: typeof parsed.concept === "string" ? parsed.concept : "",
      positioning: typeof parsed.positioning === "string" ? parsed.positioning : "",
      checklist: sanitizeList(parsed.checklist),
      runOfShow: sanitizeList(parsed.runOfShow),
      venueRecommendation: typeof parsed.venueRecommendation === "string" ? parsed.venueRecommendation : undefined,
      venueRequirements: sanitizeList(parsed.venueRequirements),
      cateringRecommendation: typeof parsed.cateringRecommendation === "string" ? parsed.cateringRecommendation : undefined,
      cateringPlan: sanitizeList(parsed.cateringPlan),
      logisticsChecklist: sanitizeList(parsed.logisticsChecklist),
      lumaCopy: typeof parsed.lumaCopy === "string" ? parsed.lumaCopy : "",
      emailTimeline: sanitizeList(parsed.emailTimeline)
    };

    return {
      mode: "live",
      model,
      plan: hasPlanContent(plan) ? plan : null,
      trace: {
        tool: "openai.responses",
        status: "live",
        summary: `Generated plan with ${model}.`
      }
    };
  } catch (error) {
    return {
      mode: "mock",
      model,
      plan: buildFallbackPlan(eventBrief),
      trace: {
        tool: "openai.responses",
        status: "error",
        summary: `OpenAI plan generation failed; generated deterministic fallback plan. ${error instanceof Error ? error.message : "Unknown error"}`
      }
    };
  }
}

function buildFallbackPlan(eventBrief: EventBrief | null): GeneratedPlan {
  const name = eventBrief?.name ?? "Event Operating Plan";
  const type = eventBrief?.eventType ?? "Event";
  const city = eventBrief?.city ?? "the target city";
  const audience = eventBrief?.audience ?? "participants";
  const attendeeCount = eventBrief?.attendeeCount ?? 300;
  const dateTime = eventBrief?.dateTime ?? "TBD date";
  const sponsors = eventBrief?.sponsors?.length ? eventBrief.sponsors.slice(0, 4).join(", ") : "partners and sponsors";

  return {
    concept: `${name} is a ${type.toLowerCase()} for ${audience} in ${city}.`,
    positioning: `A focused operating plan for ${attendeeCount} attendees covering registration, venue, agenda, communications, sponsors, catering, and day-of support.`,
    checklist: [
      `Confirm ${city} venue capacity, AV, Wi-Fi, accessibility, and loading path for ${attendeeCount} attendees`,
      `Publish registration copy and approval-gated attendee communications for ${dateTime}`,
      `Lock sponsor, judge, volunteer, vendor, and organiser owners before doors open`,
      "Prepare importable attendee data, check-in flow, signage, helpdesk, and fallback contacts",
      "Review every external action before sending emails, posting public copy, or contacting vendors"
    ],
    runOfShow: [
      "09:00 check-in opens and helpdesk goes live",
      "10:00 welcome, agenda, sponsor and safety briefing",
      "11:00 participant routing, team or session formation, and mentor availability",
      "13:00 lunch and logistics reset",
      "15:30 sponsor, judge, mentor, or partner office hours",
      "17:00 submission, feedback, or final-content deadline",
      "18:00 demos, presentations, judging, or closing program"
    ],
    venueRecommendation: `Shortlist central ${city} venues sized for ${attendeeCount} attendees`,
    venueRequirements: [
      `Capacity for ${attendeeCount} attendees plus staff, sponsors, judges, vendors, and quiet space`,
      "Reliable Wi-Fi, table power, AV, microphones, projector or display, and support contacts",
      "Accessible entrance, clear check-in queue, catering path, loading access, and emergency plan"
    ],
    cateringRecommendation: `Request quotes from ${city} caterers with dietary labels and delivery windows`,
    cateringPlan: [
      `Plan meals and snacks for ${attendeeCount} attendees plus staff buffer`,
      "Collect dietary restrictions, label allergens, and keep water and coffee available",
      "Assign delivery, setup, queue, cleanup, and vendor escalation owners"
    ],
    logisticsChecklist: [
      "Badges, lanyards, signage, Wi-Fi cards, room labels, and check-in devices",
      "Power strips, AV adapters, microphones, volunteer kits, first-aid, and emergency contacts",
      "Attendee CSV import, sponsor notes, judge packets, communication approvals, and day-of runbook"
    ],
    lumaCopy: `${name} brings ${audience} together in ${city} on ${dateTime}. Expect a clear agenda, sponsor or partner moments, catered breaks, and an approval-gated operations workflow.`,
    emailTimeline: [
      "Confirmation: registration details, arrival time, and what to bring",
      "One-week reminder: agenda, venue, sponsor or partner context, and prep links",
      "One-day reminder: check-in, food, Wi-Fi, schedule, and support contact",
      "Morning-of: doors, helpdesk, key deadlines, and location notes",
      `Post-event: recap, next steps, sponsor or partner follow-up, and ${sponsors} acknowledgements`
    ]
  };
}

function sanitizeList(value: unknown) {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : [];
}

function hasPlanContent(plan: GeneratedPlan) {
  return [
    plan.concept,
    plan.positioning,
    plan.venueRecommendation,
    plan.cateringRecommendation,
    plan.lumaCopy,
    ...plan.checklist,
    ...plan.runOfShow,
    ...plan.venueRequirements,
    ...plan.cateringPlan,
    ...plan.logisticsChecklist,
    ...plan.emailTimeline
  ].some((item) => typeof item === "string" && item.trim().length > 0);
}
