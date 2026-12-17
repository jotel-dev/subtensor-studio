import { NextRequest, NextResponse } from "next/server";
import { getSharedSubtensorClient } from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const network = request.nextUrl.searchParams.get("network") ?? "testnet";
    const refresh = request.nextUrl.searchParams.get("refresh") === "1";
    const client = getSharedSubtensorClient(network);
    if (refresh) client.clearCache();

    const health = await client.getChainHealth();
    return NextResponse.json(health);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to connect to Subtensor RPC";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
