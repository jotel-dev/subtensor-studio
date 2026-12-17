import { NextRequest, NextResponse } from "next/server";
import { getSharedSubtensorClient } from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const network = sp.get("network") ?? "testnet";
    const netuid = Number(sp.get("netuid") ?? "1");
    const details = sp.get("details") !== "0";
    const refresh = sp.get("refresh") === "1";

    if (!Number.isInteger(netuid) || netuid < 0) {
      return NextResponse.json({ error: "Invalid netuid parameter." }, { status: 400 });
    }

    const client = getSharedSubtensorClient(network);
    if (refresh) client.clearCache();

    const snapshot = await client.getMetagraph(netuid, {
      includeColdkeysAndAxons: details,
    });
    return NextResponse.json(snapshot);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load metagraph";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
