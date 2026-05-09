import { NextRequest, NextResponse } from "next/server";
import { checkEventbrite } from "@/lib/server/eventbriteWorkflow";

export async function POST(request: NextRequest) {
  let body: { eventId?: string };
  try {
    body = (await request.json()) as { eventId?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await checkEventbrite(body.eventId?.trim() || undefined);
  return NextResponse.json({ ok: true, result });
}
