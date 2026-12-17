import { NextRequest, NextResponse } from "next/server";
import { compareSubnets, getSharedSubtensorClient } from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const network = sp.get("network") ?? "testnet";
    const netuidA = Number(sp.get("netuidA") ?? "1");
    const netuidB = Number(sp.get("netuidB") ?? "2");

    if (
      !Number.isInteger(netuidA) ||
      netuidA < 0 ||
      !Number.isInteger(netuidB) ||
      netuidB < 0
    ) {
      return NextResponse.json(
        { error: "netuidA and netuidB must be non-negative integers." },
        { status: 400 }
      );
    }

    const client = getSharedSubtensorClient(network);
    const [snapshotA, snapshotB] = await Promise.all([
      client.getMetagraph(netuidA, { includeColdkeysAndAxons: false }),
      client.getMetagraph(netuidB, { includeColdkeysAndAxons: false }),
    ]);

    const comparison = compareSubnets(snapshotA, snapshotB);
    return NextResponse.json({ comparison, blockNumber: snapshotA.blockNumber });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compare subnets";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
