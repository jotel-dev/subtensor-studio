"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, Cpu, Droplets, Globe, HardDrive, PlayCircle, Radio, RefreshCw, Terminal } from "lucide-react";
import { TESTNET_FAUCET_URL, type ChainHealth } from "@subtensor-studio/sdk";
import { CopyButton } from "./CopyButton";

interface NetworkBarProps {
  network: string;
  health: ChainHealth | null;
  healthError: string | null;
  loading: boolean;
  autoPoll: boolean;
  shareUrl: string;
  onSelectNetwork: (network: string) => void;
  onToggleAutoPoll: () => void;
  onRefresh: () => void;
}

const PRESETS = [
  { id: "testnet", label: "Testnet", icon: Globe },
  { id: "localnet", label: "Localnet", icon: HardDrive },
  { id: "mainnet", label: "Mainnet", icon: Cpu },
] as const;

export function NetworkBar({
  network,
  health,
  healthError,
  loading,
  autoPoll,
  shareUrl,
  onSelectNetwork,
  onToggleAutoPoll,
  onRefresh,
}: NetworkBarProps) {
  const [customUrl, setCustomUrl] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const isPreset = PRESETS.some((p) => p.id === network);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customUrl.trim();
    if (!trimmed) return;
    onSelectNetwork(trimmed);
    setShowCustom(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                Subtensor Studio
              </h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                SDK + Debugger
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Bittensor Localnet &amp; Testnet Workbench
            </p>
          </div>
        </div>

        {/* Network Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
            {PRESETS.map((preset) => {
              const Icon = preset.icon;
              const active = network === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectNetwork(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-zinc-800 text-zinc-100 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowCustom((prev) => !prev)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                !isPreset || showCustom
                  ? "bg-zinc-800 text-cyan-300"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Custom RPC
            </button>
          </div>

          {showCustom && (
            <form onSubmit={handleCustomSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="ws://127.0.0.1:9944"
                className="w-56 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
              >
                Connect
              </button>
            </form>
          )}
        </div>

        {/* Live Health Pill & Refresh */}
        <div className="flex items-center gap-2.5">
          {healthError ? (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              <span>RPC Unreachable</span>
            </div>
          ) : health ? (
            <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 font-mono text-xs">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                #{health.blockNumber.toLocaleString()}
              </span>
              <span className="text-zinc-500">|</span>
              <span className="text-zinc-300">spec v{health.specVersion}</span>
              <span className="hidden text-zinc-500 sm:inline">|</span>
              <span className="hidden items-center gap-1 text-zinc-400 sm:inline-flex">
                <Activity className="h-3 w-3 text-cyan-400" />
                {health.latencyMs}ms
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
              Connecting…
            </div>
          )}

          <button
            type="button"
            onClick={onToggleAutoPoll}
            title="Auto-refresh every 12 seconds (1 Bittensor block)"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              autoPoll
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${autoPoll ? "animate-pulse" : ""}`} />
            <span className="hidden sm:inline">{autoPoll ? "Live 12s" : "Live"}</span>
          </button>

          {network === "testnet" && (
            <a
              href={TESTNET_FAUCET_URL}
              target="_blank"
              rel="noreferrer"
              title="Official TaoSwap Testnet Faucet — drips 1 tTAO every 5 minutes"
              className="hidden items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/12 px-2.5 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20 lg:inline-flex"
            >
              <Droplets className="h-3.5 w-3.5 text-cyan-400" />
              Faucet
            </a>
          )}

          {shareUrl && <CopyButton text={shareUrl} label="Share" className="py-1.5" />}

          <Link
            href="/demo"
            className="hidden items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-zinc-700 hover:bg-zinc-800 md:inline-flex"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            Demo
          </Link>

          <a
            href="https://github.com/jotel-dev/subtensor-studio"
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 md:inline-flex"
          >
            GitHub
          </a>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>
    </header>
  );
}
