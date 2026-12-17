"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  FileJson,
  Info,
  ShieldAlert,
  Sliders,
  Users,
} from "lucide-react";
import {
  generateAuditMarkdown,
  type ChainHealth,
  type DiagnosticAlert,
  type MetagraphSnapshot,
} from "@subtensor-studio/sdk";
import { CopyButton } from "./CopyButton";

interface OverviewPanelProps {
  snapshot: MetagraphSnapshot;
  health: ChainHealth | null;
}

function severityStyle(severity: DiagnosticAlert["severity"]) {
  switch (severity) {
    case "critical":
      return {
        border: "border-rose-500/35 bg-rose-500/8",
        badge: "bg-rose-500/20 text-rose-300",
        icon: ShieldAlert,
        iconColor: "text-rose-400",
      };
    case "warning":
      return {
        border: "border-amber-500/35 bg-amber-500/8",
        badge: "bg-amber-500/20 text-amber-300",
        icon: AlertTriangle,
        iconColor: "text-amber-400",
      };
    default:
      return {
        border: "border-cyan-500/30 bg-cyan-500/8",
        badge: "bg-cyan-500/20 text-cyan-300",
        icon: Info,
        iconColor: "text-cyan-400",
      };
  }
}

export function OverviewPanel({ snapshot, health }: OverviewPanelProps) {
  const { overview, weightAnalytics, alerts } = snapshot;
  const { hyperparams: hp, pool, identity } = overview;

  const criticalCount = alerts.filter((a) => a.severity === "critical").length;
  const warningCount = alerts.filter((a) => a.severity === "warning").length;

  const auditMarkdown = generateAuditMarkdown(snapshot, health ?? undefined);

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Capacity & Roles */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Neurons &amp; Validators</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono">
            <span className="text-2xl font-semibold text-zinc-100">
              {hp.neuronCount}
            </span>
            <span className="text-xs text-zinc-500">/ {hp.maxAllowedUids} max</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
              {weightAnalytics.totalPermittedValidators} permits
            </span>
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">
              {weightAnalytics.validatorsSettingWeights} setting weights
            </span>
          </div>
        </div>

        {/* Tempo / Epoch Progress */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Tempo &amp; Epoch Progress</span>
            <Clock className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono">
            <span className="text-2xl font-semibold text-zinc-100">
              {hp.epochProgressPct}%
            </span>
            <span className="text-xs text-zinc-400">
              {hp.blocksUntilNextEpoch} blks left
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all"
              style={{ width: `${hp.epochProgressPct}%` }}
            />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-zinc-500">
            tempo {hp.tempo} · last step #{hp.lastStepBlock.toLocaleString()}
          </p>
        </div>

        {/* Burn & dTAO Pool */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Registration Burn &amp; Pool</span>
            <Coins className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono">
            <span className="text-2xl font-semibold text-zinc-100">
              {hp.burnTao.toFixed(4)} τ
            </span>
            <span className="text-xs text-zinc-500">burn</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] text-zinc-400">
            <span>Pool: {pool.taoInPool.toFixed(2)} τ</span>
            {pool.alphaPriceTao !== null && (
              <span className="text-amber-300">
                α ≈ {pool.alphaPriceTao.toFixed(5)} τ
              </span>
            )}
          </div>
        </div>

        {/* Readiness & Diagnostics Health */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Subnet Readiness Score</span>
            {criticalCount > 0 ? (
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            ) : warningCount > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono">
            <span className="text-2xl font-semibold text-zinc-100">
              {snapshot.readiness.score}
            </span>
            <span className="text-xs text-zinc-500">/ 100</span>
            <span
              className={`ml-auto rounded px-1.5 py-0.5 text-xs font-bold ${
                snapshot.readiness.grade === "A"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : snapshot.readiness.grade === "B"
                    ? "bg-cyan-500/20 text-cyan-300"
                    : snapshot.readiness.grade === "C"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-rose-500/20 text-rose-300"
              }`}
            >
              Grade {snapshot.readiness.grade}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 font-mono text-[11px]">
            <span className="text-rose-300">{criticalCount} critical</span>
            <span className="text-zinc-600">·</span>
            <span className="text-amber-300">{warningCount} warnings</span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-400">{alerts.length} total</span>
          </div>
        </div>
      </div>

      {/* Diagnostic Alerts + Hyperparameters Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Automated Diagnostics */}
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 xl:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Automated Subnet Diagnostics
              </h2>
              <p className="text-xs text-zinc-400">
                Real-time hyperparameter, weight-matrix, and consensus anomaly checks for SN{hp.netuid}
                {identity.name ? ` (${identity.name})` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton text={auditMarkdown} label="Copy Audit MD" />
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    auditMarkdown,
                    `subnet-${hp.netuid}-audit-${snapshot.blockNumber}.md`,
                    "text/markdown;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/90 px-2 py-1 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                <span>.md</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    JSON.stringify(snapshot, null, 2),
                    `subnet-${hp.netuid}-snapshot-${snapshot.blockNumber}.json`,
                    "application/json;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/90 px-2 py-1 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <FileJson className="h-3.5 w-3.5 text-cyan-400" />
                <span>.json</span>
              </button>
            </div>
          </div>

          {alerts.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="font-medium">All checks passed</p>
                <p className="text-emerald-300/80">
                  No critical hyperparameter or weight anomalies detected on SN{hp.netuid}.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {alerts.map((alert) => {
                const st = severityStyle(alert.severity);
                const Icon = st.icon;
                return (
                  <div
                    key={alert.id}
                    className={`rounded-lg border p-3 ${st.border}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${st.iconColor}`} />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-zinc-100">
                              {alert.title}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${st.badge}`}
                            >
                              {alert.category}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-300">{alert.detail}</p>
                          <p className="mt-1 text-xs text-zinc-400">
                            <span className="font-medium text-zinc-300">Fix: </span>
                            {alert.recommendation}
                          </p>
                        </div>
                      </div>
                    </div>
                    {alert.btcliCommand && (
                      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-950/90 px-2.5 py-1.5">
                        <code className="truncate font-mono text-[11px] text-emerald-300">
                          {alert.btcliCommand}
                        </code>
                        <CopyButton text={alert.btcliCommand} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* On-Chain Hyperparameters Table */}
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 xl:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                On-Chain Hyperparameters
              </h2>
            </div>
            <span className="font-mono text-[11px] text-zinc-500">
              SN{hp.netuid}
            </span>
          </div>

          <dl className="divide-y divide-zinc-800/70 text-xs">
            {[
              ["Commit-Reveal Weights", hp.commitRevealEnabled ? `Enabled (v${hp.commitRevealVersion})` : "Disabled"],
              ["Weights Set Rate Limit", `${hp.weightsSetRateLimit} blocks`],
              ["Weights Version Key", String(hp.weightsVersionKey)],
              ["Min Allowed Weights", String(hp.minAllowedWeights)],
              ["Max Weights Limit (u16)", String(hp.maxWeightsLimit)],
              ["Immunity Period", `${hp.immunityPeriod} blocks`],
              ["Max Allowed Validators", String(hp.maxAllowedValidators)],
              ["Liquid Alpha", hp.liquidAlphaEnabled ? "Enabled" : "Disabled"],
              ["Registration Allowed", hp.registrationAllowed ? "Open" : "Closed"],
              ["PoW Registration", hp.powRegistrationAllowed ? "Allowed" : "Disabled"],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between py-2">
                <dt className="text-zinc-400">{label}</dt>
                <dd className="font-mono font-medium text-zinc-100">{val}</dd>
              </div>
            ))}
          </dl>

          {hp.owner && (
            <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5">
              <div className="mb-1 text-[10px] uppercase tracking-wider text-zinc-500">
                Subnet Owner Coldkey
              </div>
              <div className="flex items-center justify-between gap-2">
                <code className="truncate font-mono text-[11px] text-zinc-300">
                  {hp.owner}
                </code>
                <CopyButton text={hp.owner} />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
