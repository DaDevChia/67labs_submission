import { EventbriteCheckResult } from "@/types/communications";
import { AgentTraceStep } from "@/types/agent";

const EVENTBRITE_API_BASE = "https://www.eventbriteapi.com/v3";

type EventbriteUser = {
  id?: string;
  name?: string;
  emails?: Array<{ email?: string; primary?: boolean }>;
};

type EventbriteAttendee = {
  profile?: {
    name?: string;
    email?: string;
  };
  status?: string;
};

export async function checkEventbrite(eventId?: string): Promise<EventbriteCheckResult> {
  const token = process.env.EVENTBRITE_PRIVATE_TOKEN || process.env.EVENTBRITE_API_KEY;
  if (!token) {
    return {
      mode: "mock",
      configured: false,
      eventId,
      attendeePreview: [],
      trace: [
        {
          tool: "eventbrite.auth",
          status: "skipped",
          summary: "No Eventbrite credential configured. Manual Eventbrite copy and CSV import remain active."
        }
      ]
    };
  }

  try {
    const userResponse = await eventbriteFetch<EventbriteUser>("/users/me/", token);
    const primaryEmail = userResponse.emails?.find((email) => email.primary)?.email ?? userResponse.emails?.[0]?.email;
    const trace: AgentTraceStep[] = [
      {
        tool: "eventbrite.users.me",
        status: "live" as const,
        summary: "Validated Eventbrite credential against the current user endpoint."
      }
    ];

    let attendeePreview: EventbriteCheckResult["attendeePreview"] = [];
    if (eventId) {
      const attendeeData = await eventbriteFetch<{ attendees?: EventbriteAttendee[] }>(`/events/${eventId}/attendees/`, token);
      attendeePreview = (attendeeData.attendees ?? []).slice(0, 5).map((attendee) => ({
        name: attendee.profile?.name ?? "Unknown attendee",
        email: attendee.profile?.email ?? "missing-email",
        status: attendee.status ?? "unknown"
      }));
      trace.push({
        tool: "eventbrite.events.attendees",
        status: "live",
        summary: `Fetched ${attendeePreview.length} attendee preview rows for Eventbrite event ${eventId}.`
      });
    } else {
      trace.push({
        tool: "eventbrite.events.attendees",
        status: "skipped",
        summary: "No Eventbrite event ID provided, so attendee preview was skipped."
      });
    }

    return {
      mode: "live",
      configured: true,
      user: {
        id: userResponse.id,
        name: userResponse.name,
        email: primaryEmail
      },
      eventId,
      attendeePreview,
      trace
    };
  } catch (error) {
    return {
      mode: "error",
      configured: true,
      eventId,
      attendeePreview: [],
      trace: [
        {
          tool: "eventbrite.api",
          status: "error",
          summary: `Eventbrite check failed. ${error instanceof Error ? error.message : "Unknown error"}`
        }
      ]
    };
  }
}

async function eventbriteFetch<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${EVENTBRITE_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Eventbrite returned ${response.status} for ${path}`);
  }

  return (await response.json()) as T;
}
