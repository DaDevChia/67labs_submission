import { EventBrief } from "@/types/workflow";

const defaultSponsors = [
  "OpenAI",
  "Convex",
  "Exa",
  "Smithery",
  "Fal",
  "ElevenLabs",
  "Cursor",
  "Daytona",
  "Vercel",
  "Cloudflare"
];

export function parseEventIntake(prompt: string): EventBrief {
  const normalized = prompt.toLowerCase();
  const attendeeMatch = normalized.match(/(\d{2,5})[\s-]?(person|people|participant|participants|attendee|attendees|builder|builders)/);
  const attendeeCount = attendeeMatch ? Number(attendeeMatch[1]) : 300;
  const city = extractCity(prompt) ?? "Singapore";
  const eventType = normalized.includes("demo day")
    ? "Demo day"
    : normalized.includes("conference")
      ? "Conference"
      : normalized.includes("meetup")
        ? "Meetup"
        : "Hackathon";
  const aiFocus = normalized.includes("ai") || normalized.includes("agent") || normalized.includes("api");
  const dateTime = normalized.includes("next weekend")
    ? "Next weekend"
    : normalized.includes("tomorrow")
      ? "Tomorrow"
      : "TBD date";
  const budgetMatch = prompt.match(/(?:sgd|\$)\s?([\d,]+)/i);
  const budget = budgetMatch ? `SGD ${budgetMatch[1].replaceAll(",", "")}` : "TBD budget";
  const missing = [
    dateTime === "TBD date" ? "event date/time" : "",
    budget === "TBD budget" ? "budget" : "",
    normalized.includes("judge") ? "" : "judging format"
  ].filter(Boolean);

  return {
    name: inferEventName(prompt, eventType, aiFocus),
    eventType,
    city,
    audience: aiFocus ? `${attendeeCount} AI builders and sponsor API teams` : `${attendeeCount} participants`,
    attendeeCount,
    dateTime,
    budget,
    goal: normalized.includes("plan")
      ? "Plan and run the event end to end with approval-gated automation."
      : "Turn the organiser brief into a complete event operating plan.",
    sponsors: aiFocus ? defaultSponsors : ["Community partners", "Venue partner", "Food sponsor"],
    sourcePrompt: prompt,
    missing
  };
}

function inferEventName(prompt: string, eventType: string, aiFocus: boolean): string {
  if (aiFocus && eventType === "Hackathon") {
    return "AI Engineer Hackathon";
  }

  const escapedType = eventType.replace(/\s+/g, "\\s+");
  const topicMatch = prompt.match(new RegExp(`(?:a|an|the)?\\s*([a-zA-Z][a-zA-Z\\s-]{1,40}?)\\s+${escapedType}`, "i"));
  const topic = topicMatch?.[1]
    ?.replace(/\b\d+[-\s]?(person|people|participant|participants|attendee|attendees|builder|builders)\b/gi, "")
    .replace(/\b(plan|host|run|organize|for|with|in|at|next|this|tomorrow|person|people|participant|participants|attendee|attendees|builder|builders)\b/gi, "")
    .trim();

  if (topic) {
    return `${titleCase(topic)} ${titleCase(eventType)}`;
  }

  return `${eventType} Operating Plan`;
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function extractCity(prompt: string): string | null {
  const cityMatch = prompt.match(/\b(?:in|at)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  if (!cityMatch) {
    return null;
  }
  return cityMatch[1].replace(/\s+(next|this|tomorrow)$/i, "");
}
