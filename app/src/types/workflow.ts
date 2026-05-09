export type StageId =
  | "start"
  | "event-setup"
  | "registration"
  | "participants"
  | "teams"
  | "schedule"
  | "communications"
  | "submissions"
  | "judging"
  | "results"
  | "cherry"
  | "approvals";

export type StageStatus = "not_started" | "in_progress" | "needs_review" | "approved" | "ready" | "blocked";

export type EventBrief = {
  name: string;
  eventType: string;
  city: string;
  audience: string;
  attendeeCount: number;
  dateTime: string;
  budget: string;
  goal: string;
  sponsors: string[];
  sourcePrompt: string;
  missing: string[];
};

export type ChatMessage = {
  id: string;
  role: "assistant" | "organizer";
  content: string;
};
