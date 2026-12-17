# Subtensor Studio & TypeScript SDK

**A Localnet & Testnet developer workbench, CLI auditor, and strongly-typed TypeScript SDK for Bittensor.**

- **Live Production App:** [https://subtensor-studio.vercel.app](https://subtensor-studio.vercel.app)
- **GitHub Repository:** [https://github.com/jotel-dev/subtensor-studio](https://github.com/jotel-dev/subtensor-studio)
- **Track:** Track 2 — Developer Tools & Infrastructure (2026 Bittensor Global Hackathon)
- **License:** MIT

---

## Why Subtensor Studio?

Bittensor's core developer workflow (`bittensor`, `btcli`, `bittensor-subnet-template`) is Python-centric, while existing explorers like Taostats focus on Mainnet investor analytics. When subnet creators, validators, or web developers spin up `subtensor-localnet` (`ws://127.0.0.1:9944`) or deploy a subnet to **Finney Testnet**, they lack:

1. **A visual Localnet/Testnet debugger** for live metagraphs, tempo progress, pending Commit-Reveal queues, and validator→miner weight matrices.
2. **Epoch-over-epoch weight diffing** to confirm whether `set_weights` or Commit-Reveal updates actually landed on-chain.
3. **Automated consensus & hyperparameter diagnostics** (catching zero immunity periods, disabled registration, commit-reveal v4 requirements, self-weighting, HHI concentration, and pairwise cosine-similarity weight-copying clusters) with **1-click Markdown/JSON Audit Reports**.
4. **Human-readable Substrate runtime error decoding** with context-aware `btcli` remediation commands.
5. **A clean, typed TypeScript SDK + CI-ready CLI (`subtensor-inspect`)** with built-in WebSocket connection reuse and TTL request deduplication to handle public RPC rate limits safely.

---

## Monorepo Architecture

```mermaid
flowchart LR
  User["Subnet Creator / Validator / Web Dev"]
  Browser["Subtensor Studio UI (Next.js 15)"]
  API["Next.js Node.js API Routes (Singleton WS Pool + TTL Cache)"]
  CLI["subtensor-inspect CLI (CI/CD Strict Gate)"]
  SDK["@subtensor-studio/sdk (TypeScript + Diagnostics + Diff + Error Decoder)"]
  RPC["Subtensor WebSocket RPC (Localnet 127.0.0.1:9944 / Finney Testnet / Mainnet)"]

  User --> Browser
  User --> CLI
  Browser --> API
  API --> SDK
  CLI --> SDK
  SDK --> RPC
```

```text
subtensor-studio/
├── packages/
│   └── sdk/            # @subtensor-studio/sdk — Typed TS client over @polkadot/api, diagnostics,
│                       # weight-diff engine, readiness scorer, audit report generator, CLI & Vitest tests
├── apps/
│   └── studio/         # Next.js 15 + Tailwind CSS workbench powered directly by @subtensor-studio/sdk
├── examples/           # Reusable GitHub Actions CI audit gate for Track 1 subnet repos
└── .github/workflows/  # Automated CI (tests, build, strict typecheck)
```

### Key Features

* **Universal RPC Switcher & Live Mode:** Connect in 1 click to **Finney Testnet** (`wss://test.finney.opentensor.ai:443`), **Subtensor Localnet** (`ws://127.0.0.1:9944`), **Finney Mainnet**, or any custom `ws://` / `wss://` endpoint, with optional **12s Live Auto-Poll** and **shareable deep links** (`?network=testnet&netuid=1&tab=weights`).
* **Subnet Readiness Score (0–100) & Exportable Audit Reports:** Transparent 6-check readiness scorecard (Grade A–F), automated hyperparameter/consensus guards, and 1-click `.md` / `.json` audit report exports.
* **Side-by-Side Subnet Comparator:** Benchmark any two NetUIDs side by side across readiness scores, hyperparameters, consensus decentralization, and dTAO pool metrics with a **Diffs only** filter.
* **Metagraph Inspector:** Sortable, filterable UID table (Validators / Miners / Active / Zero-Emission) with hotkey/coldkey copy, stake (α), incentive, dividends, emission, staleness, and decoded Axon IP:Port.
* **Validator → Miner Weight Matrix Heatmap, Persistent Epoch Diff & Commit-Reveal Queue:** Visualizes normalized on-chain weights, persists baseline snapshots in `localStorage` to compute exact weight deltas across blocks, and inspects live `timelockedWeightCommits` / `weightCommits`.
* **Live Events, Runtime Error Decoder & `btcli` Builder:** Scans recent blocks for `subtensorModule` events and failed extrinsics, translates runtime errors into plain-English fixes, and generates pre-filled `btcli` commands.
* **Interactive TS SDK Playground & CI/CD CLI (`subtensor-inspect`):** Execute `@subtensor-studio/sdk` methods live, copy TypeScript snippets, or drop `examples/github-action-subnet-audit.yml` into any subnet repo for automated `--strict` CI health gating.

---

## Quick Start

### Prerequisites
* Node.js 20+ (tested on Node 24)
* `pnpm` (`npm install -g pnpm`)

### Install, Build & Run Web Workbench

```bash
pnpm install
pnpm build
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). By default, Subtensor Studio connects to **Finney Testnet** (`wss://test.finney.opentensor.ai:443`).

### Using with `subtensor-localnet`

```bash
docker run --rm --name local_chain \
  -p 9944:9944 -p 9945:9945 \
  ghcr.io/raofoundation/subtensor-localnet:devnet
```

Then click **Localnet** in the top bar of Subtensor Studio.

### Run the `subtensor-inspect` CLI

```bash
# Check live RPC health
node packages/sdk/dist/cli.js health --network testnet

# Audit a subnet (text, markdown, or json; add --strict for CI gating)
node packages/sdk/dist/cli.js audit 1 --network testnet
node packages/sdk/dist/cli.js audit 1 --network testnet --format markdown

# Decode a Subtensor runtime error with btcli remediation
node packages/sdk/dist/cli.js decode SettingWeightsTooFast --netuid 1 --network testnet
```

### Run SDK Unit Tests & Typechecks

```bash
pnpm test
pnpm typecheck
```

---

## Using `@subtensor-studio/sdk` Programmatically

```ts
import {
  createSubtensorClient,
  computeWeightDiff,
  decodeSubtensorError,
  generateAuditMarkdown,
} from "@subtensor-studio/sdk";

const client = createSubtensorClient({ network: "testnet" });

const health = await client.getChainHealth();
const snapshot = await client.getMetagraph(1);

console.log(generateAuditMarkdown(snapshot, health));

const fix = decodeSubtensorError("SettingWeightsTooFast", "subtensorModule", {
  netuid: 1,
  btcliFlag: client.btcliFlag,
});
console.log(fix.remediation, fix.btcliCommand);

await client.disconnect();
```

---

## Hackathon Roadmap

* **Checkpoint #2 (Dec 22, 2026):** Working `@subtensor-studio/sdk`, `subtensor-inspect` CLI, and Next.js Studio workbench verified live against Finney Testnet (Spec v508) & Localnet, 12 Vitest unit tests, and full documentation.
* **Phase 4 (Jan 3–18, 2027):** Public Vercel deployment, multi-block event streaming over SSE/WebSockets, side-by-side subnet comparison, npm publish readiness for `@subtensor-studio/sdk`, and polished 3-minute demo video.
