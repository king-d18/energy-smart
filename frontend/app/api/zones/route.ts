import { NextResponse } from "next/server";

import { getZonesPayload } from "@/lib/runtime-energy";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getZonesPayload());
}
