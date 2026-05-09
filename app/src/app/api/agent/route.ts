import { NextRequest, NextResponse } from "next/server";
import { runEventPlanAgent } from "@/lib/server/agentWorkflow";
import { AgentPlanRequest } from "@/types/agent";

export async function POST(request: NextRequest) {
  let body: AgentPlanRequest;
  try {
    body = (await request.json()) as AgentPlanRequest;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  if (body.task !== "event_plan") {
    return NextResponse.json({ ok: false, error: "Unsupported agent task" }, { status: 400 });
  }

  const result = await runEventPlanAgent(body.eventBrief);
  return NextResponse.json({ ok: true, result });
}
