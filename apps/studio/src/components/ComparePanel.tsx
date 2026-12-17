"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, CheckCircle2, Scale, XCircle } from "lucide-react";
import type { SubnetComparisonResult } from "@subtensor-studio/sdk";

interface ComparePanelProps {
  network: string;
  defaultNetuidA: number;
}

interface CompareApiPayload {
  comparison: SubnetComparisonResult;
  blockNumber: number;
}

function gradeTone(grade: string) {
  if (grade === "A") return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  if (grade === "B") return "border-cyan-500/40 bg-cyan-500/15 text-cyan-300";
  if (grade === "C") return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  return "border-rose-500/40 bg-rose-500/15 text-rose-300";
}

export function ComparePanel({ network, defaultNetuidA }: ComparePanelProps) {
  const [netuidA, setNetuidA] = useState(String(defaultNetuidA));
  const [netuidB, setNetuidB] = useState(String(defaultNetuidA === 1 ? 2 : 1));
  const [onlyDiffs, setOnlyDiffs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CompareApiPayload | null>(null);

  const runCompare = async (aVal: string, bVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        network,
        netuidA: aVal,
        netuidB: bVal,
      });
      const res = await fetch(`/api/subtensor/compare?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Comparison failed");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compare subnets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runCompare(netuidA, netuidB);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runCompare(netuidA, netuidB);
  };

  const rows = data?.comparison.rows.filter((r) => (onlyDiffs ? r.differs : true)) ?? [];

  return (
    <div className="space-y-4">
      {/* Controls */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Side-by-Side Subnet Comparator
              </h2>
              <p className="text-xs text-zinc-400">
                Benchmark your subnet&apos;s hyperparameters, consensus health, and readiness score against any reference NetUID.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-zinc-400">
              SN A
              <input
                type="number"
                min={0}
                value={netuidA}
                onChange={(e) => setNetuidA(e.target.value)}
                className="w-20 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 font-mono text-xs text-zinc-100"
              />
            </label>
            <ArrowLeftRight className="h-3.5 w-3.5 text-zinc-500" />
            <label className="flex items-center gap-1.5 text-xs text-zinc-400">
              SN B
              <input
                type="number"
                min={0}
                value={netuidB}
                onChange={(e) => setNetuidB(e.target.value)}
                className="w-20 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 font-mono text-xs text-zinc-100"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Comparing…" : "Compare"}
            </button>
            <label className="ml-2 inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={onlyDiffs}
                onChange={(e) => setOnlyDiffs(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
              />
              Diffs only
            </label>
          </form>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}
      </section>

      {loading && !data ? (
        <div className="h-64 animate-pulse rounded-xl bg-zinc-900/60" />
      ) : data ? (
        <>
          {/* Readiness Scorecards Side by Side */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[
              { label: `SN${data.comparison.netuidA}`, readiness: data.comparison.readinessA },
              { label: `SN${data.comparison.netuidB}`, readiness: data.comparison.readinessB },
            ].map((side) => (
              <div
                key={side.label}
                className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-xs font-bold text-zinc-100">
                      {side.label}
                    </span>
                    <span className="text-xs font-medium text-zinc-400">
                      Subnet Readiness Score
                    </span>
                  </div>
                  <div
                    className={`rounded-lg border px-2.5 py-1 font-mono text-sm font-bold ${gradeTone(
                      side.readiness.grade
                    )}`}
                  >
                    {side.readiness.score}/100 ({side.readiness.grade})
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  {side.readiness.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-zinc-800/70 bg-zinc-950/60 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {chk.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        )}
                        <span className="truncate text-zinc-200">{chk.label}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                        {chk.points}/{chk.maxPoints}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Diff Table */}
          <section className="overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-900/40">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 bg-zinc-950/70 font-mono text-[11px] text-zinc-400">
                    <th className="px-4 py-2.5">Metric</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-emerald-300">
                      SN{data.comparison.netuidA}
                    </th>
                    <th className="px-4 py-2.5 text-cyan-300">
                      SN{data.comparison.netuidB}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50 font-mono text-[11px]">
                  {rows.map((r) => (
                    <tr
                      key={r.metric}
                      className={r.differs ? "bg-amber-500/[0.04] hover:bg-amber-500/[0.08]" : "hover:bg-zinc-900/60"}
                    >
                      <td className="px-4 py-2.5 font-sans font-medium text-zinc-200">
                        {r.metric}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-zinc-500">{r.category}</td>
                      <td className="px-4 py-2.5 text-zinc-100">{r.valueA}</td>
                      <td className="px-4 py-2.5 text-zinc-100">{r.valueB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
