import { NextResponse } from "next/server";

import { getPredictionPayload } from "@/lib/runtime-energy";
import type { PredictionRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const payload = (await request.json()) as PredictionRequest;
  return NextResponse.json(getPredictionPayload(payload));
}
