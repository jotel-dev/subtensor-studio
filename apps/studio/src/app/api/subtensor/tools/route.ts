import { NextRequest, NextResponse } from "next/server";
import {
  buildBtcliCommands,
  decodeSubtensorError,
  getBtcliNetworkFlag,
  listKnownSubtensorErrors,
  resolveEndpoint,
} from "@subtensor-studio/sdk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const network = sp.get("network") ?? "testnet";
    const netuid = Number(sp.get("netuid") ?? "1") || 1;
    const errorName = sp.get("error") ?? "SettingWeightsTooFast";
    const walletName = sp.get("wallet") ?? "owner";
    const hotkeyName = sp.get("hotkey") ?? "default";

    const { preset, endpoint } = resolveEndpoint(network);
    const btcliFlag = getBtcliNetworkFlag(preset, endpoint);

    return NextResponse.json({
      decoded: decodeSubtensorError(errorName, "subtensorModule", { netuid, btcliFlag }),
      knownErrors: listKnownSubtensorErrors(),
      btcliCommands: buildBtcliCommands({ netuid, btcliFlag, walletName, hotkeyName }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to decode error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
