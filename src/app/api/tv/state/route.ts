import { NextResponse, type NextRequest } from "next/server";

import { isTvScreenId } from "@/lib/tv/tv-config";
import { getTvState } from "@/lib/tv/tv-state.server";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const screen = request.nextUrl.searchParams.get("screen");
  if (!isTvScreenId(screen)) {
    return NextResponse.json({ status: "error" }, { status: 404, headers });
  }
  const state = await getTvState(screen);
  return state
    ? NextResponse.json(state, { headers })
    : NextResponse.json({ status: "error" }, { status: 503, headers });
}
