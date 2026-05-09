import { NextRequest, NextResponse } from "next/server";
import { AgentTraceStep } from "@/types/agent";
import { EventBrief } from "@/types/workflow";
import { ResearchRequest, ResearchResult, ResearchSearchResult } from "@/types/research";

const EXA_SEARCH_URL = "https://api.exa.ai/search";
const EXA_TIMEOUT_MS = 8000;
const RESULT_LIMIT = 5;
const SUMMARY_LIMIT = 360;

type ExaResult = {
  title?: unknown;
  url?: unknown;
  summary?: unknown;
  text?: unknown;
  highlights?: unknown;
  page?: {
    title?: unknown;
    url?: unknown;
    summary?: unknown;
    content?: unknown;
  };
};

type ExaSearchResponse = {
  results?: ExaResult[];
};

type SeededResearchSource = {
  title: string;
  url: string;
  tags: string[];
  summary: (context: SeededContext) => string;
};

type SeededContext = {
  query: string;
  city: string;
  audience: string;
  attendeeCount: string;
  sponsors: string;
};

const SEEDED_RESEARCH_SOURCES: SeededResearchSource[] = [
  {
    title: "Eventbrite registration planning",
    url: "https://www.eventbrite.com/",
    tags: ["eventbrite", "registration", "tickets", "rsvp", "attendee"],
    summary: ({ query, city, attendeeCount }) =>
      `Seeded fallback for "${query}": use Eventbrite for free RSVP ticketing, attendee export, and check-in planning for ${attendeeCount} participants in ${city}.`
  },
  {
    title: "Exa search-grounded research workflow",
    url: "https://docs.exa.ai/",
    tags: ["exa", "search", "research", "source", "grounded", "docs"],
    summary: ({ query, sponsors }) =>
      `Seeded fallback for "${query}": keep sponsor and venue recommendations source-backed, with links, short summaries, and clear evidence for ${sponsors}.`
  },
  {
    title: "Luma-style event page checklist",
    url: "https://lu.ma/",
    tags: ["luma", "event page", "copy", "community", "audience"],
    summary: ({ audience }) =>
      `Seeded fallback: publish concise public copy, visible schedule blocks, sponsor expectations, and preparation notes tailored for ${audience}.`
  },
  {
    title: "Venue readiness and logistics checklist",
    url: "https://example.com/67labs/seeded/venue-readiness",
    tags: ["venue", "wifi", "power", "av", "accessibility", "logistics"],
    summary: ({ city, attendeeCount }) =>
      `Seeded fallback: shortlist venues in ${city} by capacity for ${attendeeCount}, power density, dedicated Wi-Fi, AV reliability, accessibility, catering rules, and loading access.`
  },
  {
    title: "Hackathon catering operations checklist",
    url: "https://example.com/67labs/seeded/catering-ops",
    tags: ["catering", "food", "dietary", "vendor", "budget"],
    summary: ({ attendeeCount }) =>
      `Seeded fallback: request dietary counts early, split meals from snacks, label allergens, and reserve buffer portions for ${attendeeCount} builders and staff.`
  },
  {
    title: "Sponsor API evidence checklist",
    url: "https://example.com/67labs/seeded/sponsor-evidence",
    tags: ["sponsor", "api", "judging", "track", "evidence"],
    summary: ({ sponsors }) =>
      `Seeded fallback: ask teams to preserve API call evidence, source links, screenshots, and judge-ready explanations for ${sponsors}.`
  },
  {
    title: "Participant communications cadence",
    url: "https://example.com/67labs/seeded/communications",
    tags: ["communications", "email", "announcement", "participant", "reminder"],
    summary: ({ audience }) =>
      `Seeded fallback: sequence confirmation, prep, check-in, deadline, demo, and follow-up messages so ${audience} know what to do next.`
  }
];

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isResearchRequest(body)) {
    return NextResponse.json({ ok: false, error: "query must be a non-empty string" }, { status: 400 });
  }

  const query = body.query.trim();
  const eventBrief = normalizeEventBrief(body.eventBrief);
  const result = await runResearch(query, eventBrief);

  return NextResponse.json({ ok: true, result });
}

async function runResearch(query: string, eventBrief: EventBrief | null): Promise<ResearchResult> {
  const exaApiKey = getExaApiKey();

  if (!exaApiKey) {
    return buildSeededResult("mock", query, eventBrief, [
      {
        tool: "exa.search",
        status: "mock",
        summary: "EXA_API_KEY is not configured; returned deterministic seeded research."
      }
    ]);
  }

  const exaQuery = buildExaQuery(query, eventBrief);

  try {
    const response = await fetch(EXA_SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": exaApiKey
      },
      signal: AbortSignal.timeout(EXA_TIMEOUT_MS),
      body: JSON.stringify({
        query: exaQuery,
        type: "auto",
        numResults: RESULT_LIMIT,
        contents: {
          text: {
            maxCharacters: 900
          },
          highlights: {
            maxCharacters: 500
          },
          summary: true
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Exa returned ${response.status}`);
    }

    const data = (await response.json()) as ExaSearchResponse;
    const results = normalizeExaResults(data.results);

    if (!results.length) {
      return buildSeededResult("error", query, eventBrief, [
        {
          tool: "exa.search",
          status: "error",
          summary: "Live Exa search completed without usable results; returned deterministic seeded research."
        }
      ]);
    }

    return {
      mode: "live",
      query,
      results,
      trace: [
        {
          tool: "exa.search",
          status: "live",
          summary: `Searched Exa for "${truncateForTrace(query)}" and returned ${results.length} usable sources.`,
          sources: results.map((result) => result.url)
        }
      ]
    };
  } catch (error) {
    return buildSeededResult("error", query, eventBrief, [
      {
        tool: "exa.search",
        status: "error",
        summary: `Live Exa search failed; returned deterministic seeded research. ${safeErrorSummary(error)}`
      }
    ]);
  }
}

function buildSeededResult(
  mode: "mock" | "error",
  query: string,
  eventBrief: EventBrief | null,
  trace: AgentTraceStep[]
): ResearchResult {
  const results = seededFallbackResults(query, eventBrief);
  return {
    mode,
    query,
    results,
    trace: trace.map((step) => ({
      ...step,
      sources: step.sources ?? results.map((result) => result.url)
    }))
  };
}

function normalizeExaResults(results: ExaResult[] | undefined): ResearchSearchResult[] {
  if (!Array.isArray(results)) return [];

  const seen = new Set<string>();
  return results
    .map((result) => normalizeExaResult(result))
    .filter((result): result is ResearchSearchResult => Boolean(result))
    .filter((result) => {
      if (seen.has(result.url)) return false;
      seen.add(result.url);
      return true;
    })
    .slice(0, RESULT_LIMIT);
}

function normalizeExaResult(result: ExaResult): ResearchSearchResult | null {
  const url = firstString(result.url, result.page?.url);
  if (!url || !isHttpUrl(url)) return null;

  const title = firstString(result.title, result.page?.title) ?? titleFromUrl(url);
  const summary =
    firstString(result.summary, result.page?.summary) ??
    highlightsToSummary(result.highlights) ??
    firstString(result.text, result.page?.content) ??
    "Live source returned without an extracted summary.";

  return {
    title: sanitizeText(title, 120),
    url,
    summary: sanitizeText(summary, SUMMARY_LIMIT)
  };
}

function seededFallbackResults(query: string, eventBrief: EventBrief | null): ResearchSearchResult[] {
  const context = seededContext(query, eventBrief);
  const haystack = `${query} ${context.city} ${context.audience} ${context.sponsors}`.toLowerCase();
  const seed = hashString(haystack);

  return SEEDED_RESEARCH_SOURCES.map((source, index) => ({
    source,
    index,
    score: source.tags.reduce((score, tag) => score + (haystack.includes(tag) ? 10 : 0), 0) + ((seed + index * 17) % 9)
  }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, Math.min(4, SEEDED_RESEARCH_SOURCES.length))
    .map(({ source }) => ({
      title: source.title,
      url: source.url,
      summary: sanitizeText(source.summary(context), SUMMARY_LIMIT)
    }));
}

function seededContext(query: string, eventBrief: EventBrief | null): SeededContext {
  return {
    query,
    city: safeBriefText(eventBrief?.city) ?? "the target city",
    audience: safeBriefText(eventBrief?.audience) ?? "builders, sponsors, and judges",
    attendeeCount: typeof eventBrief?.attendeeCount === "number" && eventBrief.attendeeCount > 0 ? String(eventBrief.attendeeCount) : "the planned",
    sponsors: Array.isArray(eventBrief?.sponsors) && eventBrief.sponsors.length ? eventBrief.sponsors.join(", ") : "sponsor APIs"
  };
}

function buildExaQuery(query: string, eventBrief: EventBrief | null) {
  const context = [
    safeBriefText(eventBrief?.name),
    safeBriefText(eventBrief?.eventType),
    safeBriefText(eventBrief?.city),
    safeBriefText(eventBrief?.audience),
    Array.isArray(eventBrief?.sponsors) ? eventBrief.sponsors.join(" ") : undefined
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ");

  return context ? `${query} ${context}` : query;
}

function isResearchRequest(value: unknown): value is ResearchRequest {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { query?: unknown }).query === "string" &&
    (value as { query: string }).query.trim().length > 0
  );
}

function normalizeEventBrief(value: unknown): EventBrief | null {
  return typeof value === "object" && value !== null ? (value as EventBrief) : null;
}

function safeBriefText(value: unknown) {
  if (typeof value !== "string") return undefined;
  const cleaned = sanitizeText(value, 120);
  return cleaned.length ? cleaned : undefined;
}

function firstString(...values: unknown[]) {
  return values.find((value): value is string => typeof value === "string" && value.trim().length > 0);
}

function highlightsToSummary(value: unknown) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return undefined;

  const highlights = value
    .map((item) => {
      if (typeof item === "string") return item;
      if (typeof item === "object" && item !== null && typeof (item as { text?: unknown }).text === "string") {
        return (item as { text: string }).text;
      }
      return "";
    })
    .filter(Boolean);

  return highlights.length ? highlights.join(" ") : undefined;
}

function sanitizeText(value: string, maxLength: number) {
  const sanitized = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return sanitized.length > maxLength ? `${sanitized.slice(0, Math.max(0, maxLength - 1)).trim()}...` : sanitized;
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function titleFromUrl(value: string) {
  try {
    const url = new URL(value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return "Untitled source";
  }
}

function hashString(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function truncateForTrace(value: string) {
  return sanitizeText(value, 96);
}

function safeErrorSummary(error: unknown) {
  const message = error instanceof Error ? error.message : "Unknown error";
  const apiKey = getExaApiKey();
  return apiKey ? sanitizeText(message.replaceAll(apiKey, "[redacted]"), 120) : sanitizeText(message, 120);
}

function getExaApiKey() {
  return process.env.EXA_API_KEY?.trim() || "";
}
