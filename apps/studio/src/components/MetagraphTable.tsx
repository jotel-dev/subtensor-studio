"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Search } from "lucide-react";
import { formatShortAddress, type NeuronInfo } from "@subtensor-studio/sdk";
import { CopyButton } from "./CopyButton";

interface MetagraphTableProps {
  neurons: NeuronInfo[];
}

type RoleFilter = "all" | "validator" | "miner" | "active" | "zero-emission";
type SortKey = "uid" | "stakeAlpha" | "incentive" | "dividends" | "emissionTao" | "blocksSinceUpdate";

export function MetagraphTable({ neurons }: MetagraphTableProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("stakeAlpha");
  const [sortDesc, setSortDesc] = useState(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(key !== "uid");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return neurons
      .filter((n) => {
        if (roleFilter === "validator" && !n.validatorPermit) return false;
        if (roleFilter === "miner" && n.validatorPermit) return false;
        if (roleFilter === "active" && !n.active) return false;
        if (roleFilter === "zero-emission" && n.emissionTao > 0) return false;
        if (q) {
          return (
            String(n.uid) === q ||
            n.hotkey.toLowerCase().includes(q) ||
            (n.coldkey?.toLowerCase().includes(q) ?? false) ||
            (n.axonIp?.includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const diff = a[sortKey] - b[sortKey];
        return sortDesc ? -diff : diff;
      });
  }, [neurons, roleFilter, search, sortDesc, sortKey]);

  return (
    <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", `All (${neurons.length})`],
              ["validator", `Validators (${neurons.filter((n) => n.validatorPermit).length})`],
              ["miner", `Miners (${neurons.filter((n) => !n.validatorPermit).length})`],
              ["active", `Active (${neurons.filter((n) => n.active).length})`],
              ["zero-emission", "Zero Emission"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRoleFilter(id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                roleFilter === id
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                  : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search UID, hotkey, coldkey, IP…"
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-800/80 bg-zinc-950/60 font-mono text-[11px] text-zinc-400">
              {(
                [
                  ["uid", "UID"],
                  [null, "Role"],
                  [null, "Hotkey / Coldkey"],
                  ["stakeAlpha", "Stake (α)"],
                  ["incentive", "Incentive"],
                  ["dividends", "Dividends"],
                  ["emissionTao", "Emission"],
                  ["blocksSinceUpdate", "Staleness"],
                  [null, "Axon"],
                ] as const
              ).map(([key, label]) => (
                <th key={label} className="px-3 py-2.5 font-medium">
                  {key ? (
                    <button
                      type="button"
                      onClick={() => handleSort(key)}
                      className="inline-flex items-center gap-1 hover:text-zinc-100"
                    >
                      {label}
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  ) : (
                    label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50 font-mono text-[11px]">
            {filtered.slice(0, 150).map((n) => (
              <tr key={n.uid} className="hover:bg-zinc-900/70">
                <td className="px-3 py-2.5 font-semibold text-zinc-100">{n.uid}</td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      n.validatorPermit
                        ? "bg-cyan-500/15 text-cyan-300"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {n.validatorPermit ? "Val" : "Miner"}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-zinc-200">{formatShortAddress(n.hotkey, 5, 5)}</span>
                    {n.hotkey && <CopyButton text={n.hotkey} className="px-1 py-0.5" />}
                  </div>
                  {n.coldkey && (
                    <div className="mt-0.5 text-[10px] text-zinc-500">
                      ck: {formatShortAddress(n.coldkey, 5, 5)}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5 text-zinc-200">
                  {n.stakeAlpha.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </td>
                <td className="px-3 py-2.5 text-emerald-300">
                  {(n.incentive * 100).toFixed(2)}%
                </td>
                <td className="px-3 py-2.5 text-cyan-300">
                  {(n.dividends * 100).toFixed(2)}%
                </td>
                <td className="px-3 py-2.5 text-amber-300">
                  {n.emissionTao.toFixed(4)}
                </td>
                <td className="px-3 py-2.5 text-zinc-400">
                  {n.lastUpdate > 0 ? `${n.blocksSinceUpdate.toLocaleString()} blks` : "Never"}
                </td>
                <td className="px-3 py-2.5 text-zinc-400">
                  {n.axonIp && n.axonPort ? `${n.axonIp}:${n.axonPort}` : "—"}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center font-sans text-xs text-zinc-500">
                  No neurons match your current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > 150 && (
        <div className="border-t border-zinc-800/80 px-4 py-2 text-xs text-zinc-500">
          Showing top 150 of {filtered.length} matching neurons. Use search to narrow down.
        </div>
      )}
    </section>
  );
}
