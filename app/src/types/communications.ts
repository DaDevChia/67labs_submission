import { AgentTraceStep } from "@/types/agent";

export type CommunicationDraft = {
  id: string;
  audience: "participants" | "judges" | "sponsors" | "vendors" | "volunteers";
  channel: "email" | "announcement";
  subject: string;
  body: string;
  approvalStatus: "needs_approval";
};

export type CommunicationPack = {
  mode: "live" | "mock";
  model: string;
  drafts: CommunicationDraft[];
  trace: AgentTraceStep[];
};

export type EventbriteCheckResult = {
  mode: "live" | "mock" | "error";
  configured: boolean;
  user?: {
    id?: string;
    name?: string;
    email?: string;
  };
  eventId?: string;
  attendeePreview: Array<{
    name: string;
    email: string;
    status: string;
  }>;
  trace: AgentTraceStep[];
};
