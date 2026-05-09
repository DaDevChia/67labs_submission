import { AgentTraceStep } from "@/types/agent";
import { EventBrief } from "@/types/workflow";

export type ResearchMode = "live" | "mock" | "error";

export type ResearchRequest = {
  query: string;
  eventBrief?: EventBrief | null;
};

export type ResearchSearchResult = {
  title: string;
  url: string;
  summary: string;
};

export type ResearchResult = {
  mode: ResearchMode;
  query: string;
  results: ResearchSearchResult[];
  trace: AgentTraceStep[];
};

export type ResearchResponse =
  | {
      ok: true;
      result: ResearchResult;
    }
  | {
      ok: false;
      error: string;
    };
