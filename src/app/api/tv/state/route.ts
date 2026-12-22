import { NextResponse } from "next/server";

import { getTvState } from "@/lib/tv/tv-state.server";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  const state = await getTvState();
  return state
    ? NextResponse.json(state, { headers })
    : NextResponse.json({ status: "error" }, { status: 503, headers });
}
