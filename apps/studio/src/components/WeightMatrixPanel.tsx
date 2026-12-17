"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Camera,
  GitCompareArrows,
  Grid3X3,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  computeWeightDiff,
  formatShortAddress,
  type MetagraphSnapshot,
} from "@subtensor-studio/sdk";
import { CopyButton } from "./CopyButton";

interface WeightMatrixPanelProps {
  network: string;
  snapshot: MetagraphSnapshot;
  onRefresh: () => void;
}

export function WeightMatrixPanel({ network, snapshot, onRefresh }: WeightMatrixPanelProps) {
  const { weights, weightAnalytics: analytics, commitRevealQueue } = snapshot;
  const commitRevealEnabled = snapshot.overview.hyperparams.commitRevealEnabled;

  // Persistent baseline snapshot in localStorage keyed by network:netuid
  const storageKey = `subtensor-studio:baseline:${network}:${snapshot.netuid}`;
  const [baseline, setBaseline] = useState<MetagraphSnapshot | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      setBaseline(raw ? (JSON.parse(raw) as MetagraphSnapshot) : null);
    } catch {
      setBaseline(null);
    }
  }, [storageKey]);

  const captureBaseline = () => {
    setBaseline(snapshot);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(snapshot));
    } catch {
      // storage quota exceeded; keep in-memory baseline
    }
  };

  const clearBaseline = () => {
    setBaseline(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const weightDiff = useMemo(() => {
    if (!baseline) return null;
    return computeWeightDiff(baseline, snapshot);
  }, [baseline, snapshot]);

  // Choose top 24 most-weighted target UIDs for the heatmap columns
  const { visibleRows, topTargets } = useMemo(() => {
    const targetScores = new Map<number, number>();
    for (const row of weights) {
      for (const t of row.targets) {
        targetScores.set(t.targetUid, (targetScores.get(t.targetUid) ?? 0) + t.normalizedWeight);
      }
    }
    const topTargets = Array.from(targetScores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 24)
      .map(([uid]) => uid);

    return {
      visibleRows: weights.slice(0, 25),
      topTargets,
    };
  }, [weights]);

  return (
    <div className="space-y-4">
      {/* Weight Analytics KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
          <div className="text-xs text-zinc-400">Active Weight Setters</div>
          <div className="mt-1 font-mono text-xl font-semibold text-zinc-100">
            {analytics.validatorsSettingWeights}
            <span className="ml-1 text-xs font-normal text-zinc-500">
              / {analytics.totalPermittedValidators} permits
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
          <div className="text-xs text-zinc-400">Miners Receiving Weights</div>
          <div className="mt-1 font-mono text-xl font-semibold text-emerald-300">
            {analytics.minersReceivingWeights}
            <span className="ml-1 text-xs font-normal text-zinc-500">
              ({analytics.zeroWeightUids.length} zero)
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
          <div className="text-xs text-zinc-400">Concentration (HHI)</div>
          <div className="mt-1 font-mono text-xl font-semibold text-amber-300">
            {(analytics.concentrationHhi * 100).toFixed(1)}%
            <span className="ml-1 text-xs font-normal text-zinc-500">
              top {(analytics.topTargetShare * 100).toFixed(1)}%
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
          <div className="text-xs text-zinc-400">Pending Commit-Reveal</div>
          <div className="mt-1 font-mono text-xl font-semibold text-cyan-300">
            {commitRevealQueue.length}
            <span className="ml-1 text-xs font-normal text-zinc-500">
              ({analytics.potentialCopyPairs.length} copy pairs)
            </span>
          </div>
        </div>
      </div>

      {/* Epoch Weight-Diff Tracker */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-cyan-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Epoch Weight-Diff Tracker
              </h2>
              <p className="text-xs text-zinc-400">
                Capture a baseline snapshot, wait for new blocks or validator weight updates, then refresh to inspect exact weight deltas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={captureBaseline}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Camera className="h-3.5 w-3.5" />
              {baseline
                ? `Re-capture Baseline (#${snapshot.blockNumber})`
                : `Capture Baseline (#${snapshot.blockNumber})`}
            </button>

            {baseline && (
              <>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Compare Latest
                </button>
                <button
                  type="button"
                  onClick={clearBaseline}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {weightDiff && (
          <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-400">
              <span>
                Baseline #{weightDiff.baselineBlock.toLocaleString()} &rarr; Current #
                {weightDiff.currentBlock.toLocaleString()} (+{weightDiff.blockDelta} blks)
              </span>
              <div className="flex items-center gap-3">
                <span className="text-emerald-300">+{weightDiff.addedCount} added</span>
                <span className="text-rose-300">-{weightDiff.removedCount} removed</span>
                <span className="text-amber-300">~{weightDiff.changedCount} shifted</span>
              </div>
            </div>

            {weightDiff.changes.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500">
                No revealed weight changes yet between these blocks. Click &ldquo;Compare Latest&rdquo; after a validator submits weights or a reveal window opens.
              </p>
            ) : (
              <div className="mt-2.5 max-h-48 overflow-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-500">
                      <th className="py-1 pr-3">Validator</th>
                      <th className="py-1 pr-3">Target</th>
                      <th className="py-1 pr-3">Previous</th>
                      <th className="py-1 pr-3">Current</th>
                      <th className="py-1 pr-3">Delta</th>
                      <th className="py-1">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {weightDiff.changes.slice(0, 30).map((ch) => (
                      <tr key={`${ch.validatorUid}-${ch.targetUid}`}>
                        <td className="py-1.5 pr-3 text-zinc-200">UID {ch.validatorUid}</td>
                        <td className="py-1.5 pr-3 text-zinc-300">UID {ch.targetUid}</td>
                        <td className="py-1.5 pr-3 text-zinc-400">
                          {(ch.previousWeight * 100).toFixed(2)}%
                        </td>
                        <td className="py-1.5 pr-3 text-zinc-200">
                          {(ch.currentWeight * 100).toFixed(2)}%
                        </td>
                        <td
                          className={`py-1.5 pr-3 ${
                            ch.delta > 0 ? "text-emerald-300" : "text-rose-300"
                          }`}
                        >
                          {ch.delta > 0 ? "+" : ""}
                          {(ch.delta * 100).toFixed(2)}%
                        </td>
                        <td className="py-1.5 uppercase text-zinc-400">{ch.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Heatmap Matrix */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Grid3X3 className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Validator &rarr; Miner Weight Matrix Heatmap
              </h2>
              <p className="text-xs text-zinc-400">
                Normalized on-chain weights (top {visibleRows.length} validators &times; top {topTargets.length} weighted targets). Cyan outline = self-weight.
              </p>
            </div>
          </div>
          {commitRevealEnabled && (
            <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 font-mono text-[11px] text-cyan-300">
              Commit-Reveal Active (latest revealed weights)
            </span>
          )}
        </div>

        {visibleRows.length === 0 || topTargets.length === 0 ? (
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400">
            No revealed validator weights found on-chain for this subnet yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="border-collapse font-mono text-[10px]">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-zinc-950 px-2.5 py-2 text-left text-zinc-400">
                    Val UID
                  </th>
                  <th className="px-2 py-2 text-right text-zinc-500">Targets</th>
                  {topTargets.map((targetUid) => (
                    <th
                      key={targetUid}
                      className="min-w-[38px] px-1 py-2 text-center font-medium text-zinc-400"
                    >
                      {targetUid}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {visibleRows.map((row) => {
                  const targetMap = new Map(row.targets.map((t) => [t.targetUid, t]));
                  return (
                    <tr key={row.validatorUid} className="hover:bg-zinc-900/60">
                      <td className="sticky left-0 z-10 bg-zinc-950 px-2.5 py-1.5 font-semibold text-zinc-200">
                        UID {row.validatorUid}
                      </td>
                      <td className="px-2 py-1.5 text-right text-zinc-500">
                        {row.targetCount}
                      </td>
                      {topTargets.map((targetUid) => {
                        const hit = targetMap.get(targetUid);
                        const ratio = hit?.normalizedWeight ?? 0;
                        const isSelf = row.validatorUid === targetUid;
                        const alpha = ratio > 0 ? Math.max(0.15, Math.min(0.95, ratio)) : 0;
                        return (
                          <td
                            key={targetUid}
                            title={
                              hit
                                ? `Validator ${row.validatorUid} -> Target ${targetUid}: ${(ratio * 100).toFixed(2)}% (raw u16: ${hit.rawWeight})`
                                : `Validator ${row.validatorUid} -> Target ${targetUid}: 0%`
                            }
                            className="p-0.5 text-center"
                          >
                            <div
                              className={`flex h-7 items-center justify-center rounded ${
                                isSelf && ratio > 0 ? "ring-1 ring-cyan-400" : ""
                              }`}
                              style={{
                                backgroundColor:
                                  ratio > 0
                                    ? `rgba(16, 185, 129, ${alpha})`
                                    : "rgba(39, 39, 42, 0.35)",
                              }}
                            >
                              <span
                                className={
                                  ratio >= 0.45
                                    ? "font-semibold text-zinc-950"
                                    : ratio > 0
                                      ? "text-emerald-100"
                                      : "text-zinc-700"
                                }
                              >
                                {ratio > 0 ? `${Math.round(ratio * 100)}` : "·"}
                              </span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Grid: Commit-Reveal Queue + Copy-Weight Watchlist */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-zinc-100">
                Pending Commit-Reveal Queue
              </h3>
            </div>
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
              {commitRevealQueue.length} pending
            </span>
          </div>

          {commitRevealQueue.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No pending timelocked or legacy weight commits currently queued on SN{snapshot.netuid}.
            </p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {commitRevealQueue.slice(0, 20).map((entry, idx) => (
                <div
                  key={`${entry.hotkey}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 font-mono text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] uppercase text-cyan-300">
                        {entry.scheme}
                      </span>
                      <span className="text-zinc-200">
                        {formatShortAddress(entry.hotkey, 6, 6)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[10px] text-zinc-500">
                      {entry.epochOrWindow} · {entry.payloadPreview}
                    </div>
                  </div>
                  {entry.hotkey && <CopyButton text={entry.hotkey} className="shrink-0" />}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
          <h3 className="mb-2.5 text-sm font-semibold text-zinc-100">
            Weight-Copying Similarity Watchlist
          </h3>
          {analytics.potentialCopyPairs.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              No validator pairs with &ge;98.5% cosine similarity across shared targets detected.
            </div>
          ) : (
            <div className="space-y-2">
              {analytics.potentialCopyPairs.map((pair) => (
                <div
                  key={`${pair.validatorA}-${pair.validatorB}`}
                  className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/8 px-3 py-2 font-mono text-xs"
                >
                  <div className="flex items-center gap-2 text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    <span>
                      UID {pair.validatorA} &harr; UID {pair.validatorB}
                    </span>
                  </div>
                  <span className="text-amber-300">
                    {(pair.cosineSimilarity * 100).toFixed(2)}% ({pair.sharedTargets} shared)
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
