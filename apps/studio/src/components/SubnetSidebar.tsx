"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Layers, Lock, Search } from "lucide-react";
import type { ListSubnetsResult } from "@subtensor-studio/sdk";

interface SubnetSidebarProps {
  data: ListSubnetsResult | null;
  loading: boolean;
  selectedNetuid: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectNetuid: (netuid: number) => void;
  onPageChange: (offset: number) => void;
}

export function SubnetSidebar({
  data,
  loading,
  selectedNetuid,
  searchQuery,
  onSearchChange,
  onSelectNetuid,
  onPageChange,
}: SubnetSidebarProps) {
  const [jumpInput, setJumpInput] = useState(String(selectedNetuid));

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(jumpInput.trim());
    if (Number.isInteger(parsed) && parsed >= 0) {
      onSelectNetuid(parsed);
    }
  };

  const total = data?.total ?? 0;
  const offset = data?.offset ?? 0;
  const limit = data?.limit ?? 24;
  const hasPrev = offset > 0;
  const hasNext = offset + limit < total;

  return (
    <aside className="flex w-full flex-col rounded-xl border border-zinc-800/80 bg-zinc-900/40 lg:w-72 lg:shrink-0">
      <div className="border-b border-zinc-800/80 p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <Layers className="h-3.5 w-3.5 text-emerald-400" />
            Active Subnets
          </div>
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
            {total}
          </span>
        </div>

        {/* Direct Jump to any NetUID */}
        <form onSubmit={handleJump} className="mb-2 flex gap-1.5">
          <input
            type="number"
            min={0}
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value)}
            placeholder="NetUID..."
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="shrink-0 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
          >
            Inspect
          </button>
        </form>

        {/* Filter list */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter NetUID…"
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 py-1.5 pl-8 pr-2.5 text-xs text-zinc-200 placeholder-zinc-500 focus:border-zinc-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Subnet List */}
      <div className="max-h-[420px] flex-1 space-y-1 overflow-y-auto p-2 lg:max-h-[calc(100vh-260px)]">
        {loading && !data ? (
          <div className="space-y-1.5 p-1">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-zinc-800/50" />
            ))}
          </div>
        ) : data && data.subnets.length > 0 ? (
          data.subnets.map((sn) => {
            const active = sn.netuid === selectedNetuid;
            return (
              <button
                key={sn.netuid}
                type="button"
                onClick={() => {
                  setJumpInput(String(sn.netuid));
                  onSelectNetuid(sn.netuid);
                }}
                className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-emerald-500/50 bg-emerald-500/10"
                    : "border-transparent bg-zinc-950/40 hover:border-zinc-800 hover:bg-zinc-900/80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                        active
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      SN{sn.netuid}
                    </span>
                    <span className="truncate text-xs font-medium text-zinc-200">
                      {sn.name}
                    </span>
                  </div>
                  {sn.commitRevealEnabled && (
                    <span title="Commit-Reveal Weights Enabled">
                      <Lock className="h-3 w-3 shrink-0 text-cyan-400" />
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-400">
                  <span>
                    UIDs {sn.neuronCount}/{sn.maxAllowedUids}
                  </span>
                  <span>tempo {sn.tempo}</span>
                  <span>burn {sn.burnTao.toFixed(3)}τ</span>
                </div>
              </button>
            );
          })
        ) : (
          <div className="p-4 text-center text-xs text-zinc-500">
            No subnets match filter.
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between border-t border-zinc-800/80 px-3 py-2 text-xs text-zinc-400">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => onPageChange(Math.max(0, offset - limit))}
            className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-zinc-800 disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="font-mono text-[11px]">
            {offset + 1}–{Math.min(offset + limit, total)} / {total}
          </span>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => onPageChange(offset + limit)}
            className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-zinc-800 disabled:opacity-35"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </aside>
  );
}
