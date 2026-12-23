import { NextRequest, NextResponse } from "next/server";
import { getSharedSubtensorClient } from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const network = sp.get("network") ?? "testnet";
    const address = sp.get("address") ?? "";
    const netuid = Number(sp.get("netuid") ?? "1") || 1;

    if (!address.trim()) {
      return NextResponse.json({ error: "Missing SS58 address parameter." }, { status: 400 });
    }

    const client = getSharedSubtensorClient(network);
    const info = await client.getWalletReadiness(address, netuid);
    return NextResponse.json(info);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to query wallet balance";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
