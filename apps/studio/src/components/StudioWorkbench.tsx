"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Code2,
  Grid3X3,
  LayoutDashboard,
  Scale,
  ShieldAlert,
  Users,
} from "lucide-react";
import type {
  ChainHealth,
  DecodedChainEvent,
  ListSubnetsResult,
  MetagraphSnapshot,
} from "@subtensor-studio/sdk";
import { NetworkBar } from "./NetworkBar";
import { SubnetSidebar } from "./SubnetSidebar";
import { OverviewPanel } from "./OverviewPanel";
import { MetagraphTable } from "./MetagraphTable";
import { WeightMatrixPanel } from "./WeightMatrixPanel";
import { ComparePanel } from "./ComparePanel";
import { EventsToolsPanel } from "./EventsToolsPanel";
import { SdkPlaygroundPanel } from "./SdkPlaygroundPanel";

type ActiveTab = "overview" | "metagraph" | "weights" | "compare" | "events" | "sdk";
const VALID_TABS: ActiveTab[] = ["overview", "metagraph", "weights", "compare", "events", "sdk"];

export function StudioWorkbench() {
  const [network, setNetwork] = useState<string>("testnet");
  const [selectedNetuid, setSelectedNetuid] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [autoPoll, setAutoPoll] = useState<boolean>(false);
  const [shareUrl, setShareUrl] = useState<string>("");
  const [urlHydrated, setUrlHydrated] = useState<boolean>(false);

  // Hydrate initial network, netuid, and tab from URL query params (shareable deep links)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qNet = params.get("network");
    const qNetuid = params.get("netuid");
    const qTab = params.get("tab") as ActiveTab | null;

    if (qNet) setNetwork(qNet);
    if (qNetuid !== null) {
      const parsed = Number(qNetuid);
      if (Number.isInteger(parsed) && parsed >= 0) setSelectedNetuid(parsed);
    }
    if (qTab && VALID_TABS.includes(qTab)) setActiveTab(qTab);
    setUrlHydrated(true);
  }, []);

  // Keep URL query params & share link in sync
  useEffect(() => {
    if (!urlHydrated) return;
    const url = new URL(window.location.href);
    url.searchParams.set("network", network);
    url.searchParams.set("netuid", String(selectedNetuid));
    url.searchParams.set("tab", activeTab);
    window.history.replaceState({}, "", url.toString());
    setShareUrl(url.toString());
  }, [network, selectedNetuid, activeTab, urlHydrated]);

  // Health
  const [health, setHealth] = useState<ChainHealth | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  // Subnets sidebar
  const [subnetsData, setSubnetsData] = useState<ListSubnetsResult | null>(null);
  const [subnetsLoading, setSubnetsLoading] = useState(false);
  const [subnetOffset, setSubnetOffset] = useState(0);
  const [subnetQuery, setSubnetQuery] = useState("");

  // Active Subnet Metagraph
  const [snapshot, setSnapshot] = useState<MetagraphSnapshot | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  // Recent Events
  const [events, setEvents] = useState<DecodedChainEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  const loadHealth = useCallback(async (net: string, force = false) => {
    try {
      setHealthError(null);
      const res = await fetch(
        `/api/subtensor/health?network=${encodeURIComponent(net)}${force ? "&refresh=1" : ""}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Health check failed");
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : "Unable to connect to RPC");
    }
  }, []);

  const loadSubnets = useCallback(
    async (net: string, offset: number, query: string, force = false) => {
      setSubnetsLoading(true);
      try {
        const params = new URLSearchParams({
          network: net,
          offset: String(offset),
          limit: "24",
          query,
        });
        if (force) params.set("refresh", "1");
        const res = await fetch(`/api/subtensor/subnets?${params.toString()}`);
        const data = await res.json();
        if (res.ok) setSubnetsData(data);
      } finally {
        setSubnetsLoading(false);
      }
    },
    []
  );

  const loadMetagraph = useCallback(async (net: string, netuid: number, force = false) => {
    setSnapshotLoading(true);
    setSnapshotError(null);
    try {
      const params = new URLSearchParams({
        network: net,
        netuid: String(netuid),
      });
      if (force) params.set("refresh", "1");
      const res = await fetch(`/api/subtensor/metagraph?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load metagraph");
      setSnapshot(data);
    } catch (err) {
      setSnapshot(null);
      setSnapshotError(err instanceof Error ? err.message : "Failed to load subnet");
    } finally {
      setSnapshotLoading(false);
    }
  }, []);

  const loadEvents = useCallback(async (net: string, netuid: number, force = false) => {
    setEventsLoading(true);
    try {
      const params = new URLSearchParams({
        network: net,
        netuid: String(netuid),
        blocks: "4",
      });
      if (force) params.set("refresh", "1");
      const res = await fetch(`/api/subtensor/events?${params.toString()}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.events)) {
        setEvents(data.events);
      }
    } finally {
      setEventsLoading(false);
    }
  }, []);

  // Load health when network changes
  useEffect(() => {
    void loadHealth(network);
  }, [network, loadHealth]);

  // Load subnets list when network/offset/query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSubnets(network, subnetOffset, subnetQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [network, subnetOffset, subnetQuery, loadSubnets]);

  // Load metagraph when network or netuid changes
  useEffect(() => {
    void loadMetagraph(network, selectedNetuid);
  }, [network, selectedNetuid, loadMetagraph]);

  // Load events lazily when Events tab is opened
  useEffect(() => {
    if (activeTab === "events") {
      void loadEvents(network, selectedNetuid);
    }
  }, [activeTab, network, selectedNetuid, loadEvents]);

  // Optional 12s live auto-poll (matches Bittensor 12s block cadence)
  useEffect(() => {
    if (!autoPoll) return;
    const id = setInterval(() => {
      void loadHealth(network, true);
      void loadMetagraph(network, selectedNetuid, true);
      if (activeTab === "events") {
        void loadEvents(network, selectedNetuid, true);
      }
    }, 12_000);
    return () => clearInterval(id);
  }, [autoPoll, network, selectedNetuid, activeTab, loadHealth, loadMetagraph, loadEvents]);

  const handleSelectNetwork = (nextNet: string) => {
    setNetwork(nextNet);
    setSubnetOffset(0);
    setSubnetQuery("");
    setSelectedNetuid(1);
    setEvents([]);
  };

  const handleRefreshAll = () => {
    void loadHealth(network, true);
    void loadSubnets(network, subnetOffset, subnetQuery, true);
    void loadMetagraph(network, selectedNetuid, true);
    if (activeTab === "events") {
      void loadEvents(network, selectedNetuid, true);
    }
  };

  const tabs: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    {
      id: "overview",
      label: "Diagnostics & Hyperparams",
      icon: LayoutDashboard,
      badge: snapshot?.alerts.length,
    },
    {
      id: "metagraph",
      label: "Metagraph Inspector",
      icon: Users,
      badge: snapshot?.neurons.length,
    },
    {
      id: "weights",
      label: "Weight Matrix",
      icon: Grid3X3,
      badge: snapshot?.weights.length,
    },
    {
      id: "compare",
      label: "Compare Subnets",
      icon: Scale,
    },
    {
      id: "events",
      label: "Events, Errors & btcli",
      icon: Activity,
    },
    {
      id: "sdk",
      label: "TS SDK Playground",
      icon: Code2,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <NetworkBar
        network={network}
        health={health}
        healthError={healthError}
        loading={snapshotLoading || subnetsLoading}
        autoPoll={autoPoll}
        shareUrl={shareUrl}
        onSelectNetwork={handleSelectNetwork}
        onToggleAutoPoll={() => setAutoPoll((prev) => !prev)}
        onRefresh={handleRefreshAll}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 lg:flex-row">
        <SubnetSidebar
          data={subnetsData}
          loading={subnetsLoading}
          selectedNetuid={selectedNetuid}
          searchQuery={subnetQuery}
          onSearchChange={(q) => {
            setSubnetQuery(q);
            setSubnetOffset(0);
          }}
          onSelectNetuid={setSelectedNetuid}
          onPageChange={setSubnetOffset}
        />

        <div className="min-w-0 flex-1 space-y-4">
          {/* Localnet / RPC error banner */}
          {(healthError || snapshotError) && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div className="space-y-1">
                <p className="font-semibold text-rose-100">
                  Unable to reach Subtensor RPC ({network})
                </p>
                <p className="font-mono text-[11px] text-rose-300">
                  {healthError || snapshotError}
                </p>
                {network === "localnet" && (
                  <p className="pt-1 text-zinc-300">
                    Start localnet with:{" "}
                    <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-emerald-300">
                      docker run --rm -p 9944:9944 ghcr.io/raofoundation/subtensor-localnet:devnet
                    </code>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Header & Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-sm font-bold text-emerald-300">
                SN{selectedNetuid}
              </span>
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  {snapshot?.overview.identity.name ||
                    (selectedNetuid === 0 ? "Root Network" : `Subnet ${selectedNetuid}`)}
                </h2>
                <p className="font-mono text-[11px] text-zinc-400">
                  {snapshot
                    ? `Block #${snapshot.blockNumber.toLocaleString()} · ${snapshot.neurons.length} UIDs · ${snapshot.weights.length} active weight rows`
                    : snapshotLoading
                      ? "Loading live metagraph state…"
                      : "Select a subnet to inspect"}
                </p>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-zinc-800 text-zinc-100 ring-1 ring-zinc-700"
                        : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Tab Body */}
          {activeTab === "compare" ? (
            <ComparePanel network={network} defaultNetuidA={selectedNetuid} />
          ) : activeTab === "events" ? (
            <EventsToolsPanel
              network={network}
              netuid={selectedNetuid}
              events={events}
              eventsLoading={eventsLoading}
              onRefreshEvents={() => void loadEvents(network, selectedNetuid, true)}
            />
          ) : activeTab === "sdk" ? (
            <SdkPlaygroundPanel network={network} netuid={selectedNetuid} />
          ) : snapshotLoading && !snapshot ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-zinc-900/70" />
              ))}
            </div>
          ) : snapshot ? (
            <>
              {activeTab === "overview" && (
                <OverviewPanel snapshot={snapshot} health={health} />
              )}
              {activeTab === "metagraph" && <MetagraphTable neurons={snapshot.neurons} />}
              {activeTab === "weights" && (
                <WeightMatrixPanel
                  network={network}
                  snapshot={snapshot}
                  onRefresh={() => void loadMetagraph(network, selectedNetuid, true)}
                />
              )}
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
