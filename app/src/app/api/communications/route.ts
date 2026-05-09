import { NextRequest, NextResponse } from "next/server";
import { generateCommunicationPack } from "@/lib/server/communicationsWorkflow";
import { EventBrief } from "@/types/workflow";

export async function POST(request: NextRequest) {
  let body: { eventBrief: EventBrief | null };
  try {
    body = (await request.json()) as { eventBrief: EventBrief | null };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await generateCommunicationPack(body.eventBrief);
  return NextResponse.json({ ok: true, result });
}
