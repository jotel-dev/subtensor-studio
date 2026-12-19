import Link from "next/link";
import { ArrowLeft, Download, ExternalLink, Github, Terminal } from "lucide-react";

export const metadata = {
  title: "Demo Walkthrough — Subtensor Studio",
  description:
    "2m43s narrated product demo of Subtensor Studio & @subtensor-studio/sdk for the 2026 Bittensor Global Hackathon (Track 2).",
};

const DEMO_VIDEO_URL =
  "https://github.com/jotel-dev/subtensor-studio/releases/download/v0.1.0-demo/subtensor-studio-demo.mp4";

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-400">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-zinc-100">Subtensor Studio — Demo Walkthrough</h1>
              <p className="text-xs text-zinc-400">2026 Bittensor Global Hackathon · Track 2 (Developer Tools &amp; Infrastructure)</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Open Live App
            </Link>
            <a
              href="https://github.com/jotel-dev/subtensor-studio"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl shadow-emerald-950/20">
          <video
            src={DEMO_VIDEO_URL}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full bg-black"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <div className="font-mono text-xs font-semibold text-emerald-400">00:00 – 00:52</div>
            <h2 className="mt-1 text-sm font-semibold text-zinc-100">Overview, Readiness &amp; Audit Export</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Universal RPC switcher (Testnet / Localnet / Mainnet), 0–100 Subnet Readiness Score, automated diagnostics, and 1-click Markdown/JSON exports.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <div className="font-mono text-xs font-semibold text-cyan-400">00:52 – 01:48</div>
            <h2 className="mt-1 text-sm font-semibold text-zinc-100">Metagraph, Weight Matrix &amp; Comparator</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Live UID inspector, validator-to-miner weight heatmap, persistent epoch weight-diffing, Commit-Reveal queue, and 18-metric SN1 vs SN2 comparison.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <div className="font-mono text-xs font-semibold text-amber-400">01:48 – 02:43</div>
            <h2 className="mt-1 text-sm font-semibold text-zinc-100">Error Decoder, TS SDK &amp; CI CLI</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Live subtensorModule event scanning, 20+ pallet error decoders with btcli fixes, interactive SDK Playground, and subtensor-inspect --strict CLI.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-4 py-3 text-xs text-zinc-400">
          <span>1080p MP4 · Narrated Walkthrough · Built with @subtensor-studio/sdk</span>
          <div className="flex items-center gap-3">
            <a
              href={DEMO_VIDEO_URL}
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              Direct MP4 Download
            </a>
            <Link href="/" className="inline-flex items-center gap-1.5 text-cyan-300 hover:underline">
              <ExternalLink className="h-3.5 w-3.5" />
              Launch Interactive Workbench
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
