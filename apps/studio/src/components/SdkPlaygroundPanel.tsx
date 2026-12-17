"use client";

import { useState } from "react";
import { Code2, Play } from "lucide-react";
import { CopyButton } from "./CopyButton";

interface SdkPlaygroundPanelProps {
  network: string;
  netuid: number;
}

type SdkMethodId = "health" | "subnets" | "metagraph" | "events";

const METHODS: Array<{
  id: SdkMethodId;
  label: string;
  description: string;
  apiPath: (network: string, netuid: number) => string;
  snippet: (network: string, netuid: number) => string;
}> = [
  {
    id: "health",
    label: "client.getChainHealth()",
    description: "Fetch live block number, spec version, total subnets, and RPC latency.",
    apiPath: (network) => `/api/subtensor/health?network=${encodeURIComponent(network)}`,
    snippet: (network) =>
      `import { createSubtensorClient } from "@subtensor-studio/sdk";\n\nconst client = createSubtensorClient({ network: "${network}" });\nconst health = await client.getChainHealth();\nconsole.log(health);\nawait client.disconnect();`,
  },
  {
    id: "subnets",
    label: "client.listSubnets({ limit: 12 })",
    description: "Batch-fetch active subnets with neuron counts, tempo, burn, and dTAO pool via queryMulti.",
    apiPath: (network) => `/api/subtensor/subnets?network=${encodeURIComponent(network)}&limit=12`,
    snippet: (network) =>
      `import { createSubtensorClient } from "@subtensor-studio/sdk";\n\nconst client = createSubtensorClient({ network: "${network}" });\nconst page = await client.listSubnets({ offset: 0, limit: 12 });\nconsole.log(page.subnets);\nawait client.disconnect();`,
  },
  {
    id: "metagraph",
    label: "client.getMetagraph(netuid)",
    description: "Pull neurons, normalized weights, hyperparameters, and automated anomaly diagnostics.",
    apiPath: (network, netuid) =>
      `/api/subtensor/metagraph?network=${encodeURIComponent(network)}&netuid=${netuid}`,
    snippet: (network, netuid) =>
      `import { createSubtensorClient } from "@subtensor-studio/sdk";\n\nconst client = createSubtensorClient({ network: "${network}" });\nconst snap = await client.getMetagraph(${netuid});\nconsole.log({ neurons: snap.neurons.length, alerts: snap.alerts, analytics: snap.weightAnalytics });\nawait client.disconnect();`,
  },
  {
    id: "events",
    label: "client.getRecentEvents({ blocksBack: 4 })",
    description: "Scan the latest blocks for subtensorModule events and decode failed extrinsics.",
    apiPath: (network, netuid) =>
      `/api/subtensor/events?network=${encodeURIComponent(network)}&netuid=${netuid}&blocks=4`,
    snippet: (network, netuid) =>
      `import { createSubtensorClient } from "@subtensor-studio/sdk";\n\nconst client = createSubtensorClient({ network: "${network}" });\nconst events = await client.getRecentEvents({ blocksBack: 4, netuid: ${netuid} });\nconsole.log(events);\nawait client.disconnect();`,
  },
];

export function SdkPlaygroundPanel({ network, netuid }: SdkPlaygroundPanelProps) {
  const [selectedId, setSelectedId] = useState<SdkMethodId>("health");
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const active = METHODS.find((m) => m.id === selectedId) ?? METHODS[0];
  const code = active.snippet(network, netuid);

  const runLive = async () => {
    setRunning(true);
    const start = performance.now();
    try {
      const res = await fetch(active.apiPath(network, netuid));
      const json = await res.json();
      setDurationMs(Math.round(performance.now() - start));
      setOutput(JSON.stringify(json, null, 2));
    } catch (err) {
      setOutput(JSON.stringify({ error: err instanceof Error ? err.message : "Request failed" }, null, 2));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Method selector & TypeScript snippet */}
      <section className="space-y-4 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 xl:col-span-5">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-emerald-400" />
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              <code className="font-mono text-emerald-300">@subtensor-studio/sdk</code> Playground
            </h2>
            <p className="text-xs text-zinc-400">
              Test typed SDK queries live and copy TypeScript code into your app
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedId(m.id);
                setOutput(null);
              }}
              className={`w-full rounded-lg border px-3 py-2 text-left transition ${
                selectedId === m.id
                  ? "border-emerald-500/45 bg-emerald-500/10"
                  : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
              }`}
            >
              <div className="font-mono text-xs font-semibold text-zinc-100">{m.label}</div>
              <div className="mt-0.5 text-[11px] text-zinc-400">{m.description}</div>
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950">
          <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
            <span className="font-mono text-[11px] text-zinc-400">TypeScript Example</span>
            <CopyButton text={code} label="Copy TS" />
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
            {code}
          </pre>
        </div>

        <button
          type="button"
          onClick={runLive}
          disabled={running}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {running ? "Running against live RPC…" : `Run ${active.label}`}
        </button>
      </section>

      {/* Right: Live JSON Output */}
      <section className="flex flex-col rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 xl:col-span-7">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-200">Live Typed JSON Response</span>
          <div className="flex items-center gap-2">
            {durationMs !== null && (
              <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                {durationMs} ms
              </span>
            )}
            {output && <CopyButton text={output} label="Copy JSON" />}
          </div>
        </div>

        <div className="max-h-[520px] flex-1 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3">
          {output ? (
            <pre className="font-mono text-[11px] leading-relaxed text-zinc-200">
              {output.length > 24000
                ? `${output.slice(0, 24000)}\n\n... [truncated ${output.length - 24000} chars for preview; copy full JSON above]`
                : output}
            </pre>
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-zinc-500">
              Click &ldquo;Run&rdquo; to execute the SDK method live against {network}.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
