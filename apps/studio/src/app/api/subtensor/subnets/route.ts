import { NextRequest, NextResponse } from "next/server";
import { getSharedSubtensorClient } from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const network = sp.get("network") ?? "testnet";
    const offset = Number(sp.get("offset") ?? "0") || 0;
    const limit = Number(sp.get("limit") ?? "24") || 24;
    const query = sp.get("query") ?? "";
    const refresh = sp.get("refresh") === "1";

    const client = getSharedSubtensorClient(network);
    if (refresh) client.clearCache();

    const data = await client.listSubnets({ offset, limit, query });
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list subnets";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
