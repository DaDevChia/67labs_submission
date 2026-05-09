import { GeneratedPlan } from "@/types/domain";
import { EventBrief } from "@/types/workflow";

export type ProviderName = "openai" | "exa" | "eventbrite";

export type ProviderStatus = {
  provider: ProviderName;
  configured: boolean;
  mode: "live" | "mock";
  detail: string;
};

export type AgentTraceStep = {
  tool: string;
  status: "live" | "mock" | "skipped" | "error";
  summary: string;
  sources?: string[];
};

export type AgentEventbriteDraft = {
  title: string;
  summary: string;
  description: string;
  ticketType: string;
  capacity: number;
  publishMode: "manual_review" | "api_ready";
};

export type AgentPlanResult = {
  mode: "live" | "mock";
  model: string;
  plan: GeneratedPlan | null;
  eventbrite: AgentEventbriteDraft;
  research: AgentTraceStep[];
  trace: AgentTraceStep[];
};

export type AgentPlanRequest = {
  task: "event_plan";
  eventBrief: EventBrief | null;
};

export type AgentPlanResponse =
  | {
      ok: true;
      result: AgentPlanResult;
    }
  | {
      ok: false;
      error: string;
      result: AgentPlanResult;
    };
