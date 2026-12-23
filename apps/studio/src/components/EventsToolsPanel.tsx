"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Bug,
  CheckCircle2,
  Droplets,
  Terminal,
  Wallet,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  TESTNET_FAUCET_URL,
  type BtcliCommandTemplate,
  type DecodedChainEvent,
  type DecodedSubtensorError,
  type WalletReadinessInfo,
} from "@subtensor-studio/sdk";
import { CopyButton } from "./CopyButton";

interface EventsToolsPanelProps {
  network: string;
  netuid: number;
  events: DecodedChainEvent[];
  eventsLoading: boolean;
  onRefreshEvents: () => void;
}

interface ToolsPayload {
  decoded: DecodedSubtensorError;
  knownErrors: string[];
  btcliCommands: BtcliCommandTemplate[];
}

export function EventsToolsPanel({
  network,
  netuid,
  events,
  eventsLoading,
  onRefreshEvents,
}: EventsToolsPanelProps) {
  const [selectedError, setSelectedError] = useState("SettingWeightsTooFast");
  const [walletName, setWalletName] = useState("owner");
  const [hotkeyName, setHotkeyName] = useState("default");
  const [tools, setTools] = useState<ToolsPayload | null>(null);

  // Live Wallet Balance & Registration Readiness state
  const [addressInput, setAddressInput] = useState("");
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [walletInfo, setWalletInfo] = useState<WalletReadinessInfo | null>(null);

  const checkWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    setWalletLoading(true);
    setWalletError(null);
    try {
      const params = new URLSearchParams({
        network,
        netuid: String(netuid),
        address: addressInput.trim(),
      });
      const res = await fetch(`/api/subtensor/wallet?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to check wallet");
      setWalletInfo(data);
    } catch (err) {
      setWalletInfo(null);
      setWalletError(err instanceof Error ? err.message : "Failed to query wallet");
    } finally {
      setWalletLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      network,
      netuid: String(netuid),
      error: selectedError,
      wallet: walletName,
      hotkey: hotkeyName,
    });
    fetch(`/api/subtensor/tools?${params.toString()}`)
      .then((r) => r.json())
      .then((data: ToolsPayload) => {
        if (!cancelled && data.decoded) setTools(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [network, netuid, selectedError, walletName, hotkeyName]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Live Block Events */}
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Recent Subtensor Events &amp; Extrinsic Failures
                </h2>
                <p className="text-xs text-zinc-400">
                  Decoded live from the latest 4 blocks on the connected RPC
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRefreshEvents}
              disabled={eventsLoading}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
            >
              {eventsLoading ? "Scanning…" : "Scan Latest"}
            </button>
          </div>

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {events.length === 0 ? (
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-500">
                {eventsLoading
                  ? "Scanning recent blocks for subtensorModule events…"
                  : "No subtensorModule events or failures found in the last 4 blocks."}
              </div>
            ) : (
              events.map((ev) => (
                <div
                  key={`${ev.blockNumber}-${ev.index}`}
                  className={`rounded-lg border p-3 text-xs ${
                    ev.status === "failed"
                      ? "border-rose-500/35 bg-rose-500/8"
                      : "border-zinc-800 bg-zinc-950/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">
                        #{ev.blockNumber}
                      </span>
                      <span
                        className={
                          ev.status === "failed"
                            ? "font-semibold text-rose-300"
                            : "font-semibold text-emerald-300"
                        }
                      >
                        {ev.section}.{ev.method}
                      </span>
                    </div>
                    <span className="text-zinc-500">idx {ev.index}</span>
                  </div>
                  <p className="mt-1.5 text-zinc-300">{ev.summary}</p>
                  {ev.decodedError && (
                    <div className="mt-2 rounded border border-rose-500/25 bg-zinc-950/90 p-2 text-[11px]">
                      <div className="text-zinc-400">
                        <strong className="text-zinc-200">Fix:</strong> {ev.decodedError.remediation}
                      </div>
                      {ev.decodedError.btcliCommand && (
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <code className="truncate font-mono text-emerald-300">
                            {ev.decodedError.btcliCommand}
                          </code>
                          <CopyButton text={ev.decodedError.btcliCommand} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Interactive Runtime Error Decoder */}
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 xl:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <Bug className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Subtensor Runtime Error Decoder
              </h2>
              <p className="text-xs text-zinc-400">
                Translate Substrate pallet errors into fixes &amp; btcli commands
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <select
              value={selectedError}
              onChange={(e) => setSelectedError(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
            >
              {(tools?.knownErrors ?? [selectedError]).map((errName) => (
                <option key={errName} value={errName}>
                  subtensorModule.{errName}
                </option>
              ))}
            </select>

            {tools?.decoded && (
              <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Summary
                  </span>
                  <p className="mt-1 font-medium text-zinc-100">{tools.decoded.summary}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Likely Cause
                  </span>
                  <p className="mt-1 text-zinc-300">{tools.decoded.likelyCause}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Remediation
                  </span>
                  <p className="mt-1 text-emerald-300">{tools.decoded.remediation}</p>
                </div>
                {tools.decoded.btcliCommand && (
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Suggested btcli Command
                    </span>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-2">
                      <code className="truncate font-mono text-[11px] text-emerald-300">
                        {tools.decoded.btcliCommand}
                      </code>
                      <CopyButton text={tools.decoded.btcliCommand} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Wallet Balance & Registration Readiness Checker */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Wallet Balance &amp; Registration Readiness Checker
              </h2>
              <p className="text-xs text-zinc-400">
                Check any SS58 address against live SN{netuid} burn cost and subnet creation lock cost
              </p>
            </div>
          </div>

          {network === "testnet" && (
            <a
              href={TESTNET_FAUCET_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/12 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
            >
              <Droplets className="h-3.5 w-3.5 text-cyan-400" />
              TaoSwap Testnet Faucet (1 tTAO / 5m)
            </a>
          )}
        </div>

        <form onSubmit={checkWallet} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder="Paste SS58 coldkey or hotkey (e.g. 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY)"
            className="min-w-[280px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={walletLoading}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {walletLoading ? "Checking…" : "Check Readiness"}
          </button>
        </form>

        {walletError && (
          <div className="mt-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-200">
            {walletError}
          </div>
        )}

        {walletInfo && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
              <div className="text-[11px] text-zinc-400">Free Balance (#{walletInfo.blockNumber.toLocaleString()})</div>
              <div className="mt-1 font-mono text-lg font-semibold text-zinc-100">
                {walletInfo.freeTao.toFixed(4)} τ
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                Reserved: {walletInfo.reservedTao.toFixed(4)} τ
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Register on SN{netuid}</span>
                {walletInfo.canRegisterOnSubnet ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-400" />
                )}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-zinc-100">
                {walletInfo.canRegisterOnSubnet ? "Ready to Register" : "Insufficient tTAO"}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                Burn Cost: {walletInfo.subnetBurnTao.toFixed(4)} τ
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Create New Subnet</span>
                {walletInfo.canCreateSubnet ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-400" />
                )}
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-zinc-100">
                {walletInfo.canCreateSubnet === null
                  ? "Lock Cost N/A"
                  : walletInfo.canCreateSubnet
                    ? "Ready to Create"
                    : "Needs More TAO"}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                {walletInfo.subnetLockCostTao !== null
                  ? `Lock Cost: ${walletInfo.subnetLockCostTao.toFixed(2)} τ`
                  : "Check via btcli"}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Parameterized btcli Command Builder */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-cyan-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Context-Aware <code className="font-mono text-cyan-300">btcli</code> Command Builder
              </h2>
              <p className="text-xs text-zinc-400">
                Pre-filled for <span className="font-mono text-zinc-200">{network}</span> &amp;{" "}
                <span className="font-mono text-zinc-200">SN{netuid}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-zinc-400">
              Wallet
              <input
                type="text"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                className="w-24 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-xs text-zinc-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-zinc-400">
              Hotkey
              <input
                type="text"
                value={hotkeyName}
                onChange={(e) => setHotkeyName(e.target.value)}
                className="w-24 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-xs text-zinc-100"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {(tools?.btcliCommands ?? []).map((cmd) => (
            <div
              key={cmd.id}
              className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="text-xs font-semibold text-zinc-100">{cmd.title}</span>
                </div>
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                  {cmd.category}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">{cmd.description}</p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5">
                <code className="truncate font-mono text-[11px] text-emerald-300">
                  {cmd.command}
                </code>
                <CopyButton text={cmd.command} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
