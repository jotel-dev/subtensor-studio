import { NextRequest, NextResponse } from "next/server";
import { getSharedSubtensorClient } from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const network = sp.get("network") ?? "testnet";
    const netuid = Number(sp.get("netuid") ?? "1") || 1;
    const blocksBack = Number(sp.get("blocks") ?? "4") || 4;
    const refresh = sp.get("refresh") === "1";

    const client = getSharedSubtensorClient(network);
    if (refresh) client.clearCache();

    const events = await client.getRecentEvents({ blocksBack, netuid });
    return NextResponse.json({ events });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch recent events";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
