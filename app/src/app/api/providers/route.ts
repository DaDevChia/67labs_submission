import { NextResponse } from "next/server";
import { getProviderStatuses } from "@/lib/server/agentWorkflow";

export async function GET() {
  return NextResponse.json({ ok: true, providers: getProviderStatuses() });
}
