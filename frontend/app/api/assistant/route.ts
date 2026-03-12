import { NextResponse } from "next/server";

import { getAssistantPayload } from "@/lib/runtime-energy";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const payload = (await request.json()) as { question?: string };
  return NextResponse.json(getAssistantPayload(payload.question ?? ""));
}
