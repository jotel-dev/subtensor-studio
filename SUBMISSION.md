# 2026 Bittensor Global Hackathon — Submission Draft

Use this ready-to-paste copy for **Checkpoint #2 (Due Dec 22, 2026 16:59)** at `https://xsxo494365r.typeform.com/to/tUCKuQgw` and refine it for **Final Submission (Due Jan 19, 2027 16:59)**.

---

## Project Name
**Subtensor Studio & TypeScript SDK**

## Live Production URL
**https://subtensor-studio.vercel.app**

## Public GitHub Repository
**https://github.com/jotel-dev/subtensor-studio**

## Selected Track
**Track 2 — Developer Tools & Infrastructure**

## One-Line Summary
A Localnet & Testnet visual debugger, CI-ready audit CLI (`subtensor-inspect`), and strongly-typed TypeScript SDK (`@subtensor-studio/sdk`) that turns raw Subtensor RPC state into actionable hyperparameter, weight-matrix, Commit-Reveal, and runtime-error diagnostics.

---

## Problem Statement
Bittensor's core development ecosystem (`bittensor`, `btcli`, `bittensor-subnet-template`) is overwhelmingly Python-centric, while existing explorers such as Taostats focus primarily on Mainnet investor analytics. Builders creating new subnets on `subtensor-localnet` (`ws://127.0.0.1:9944`) or staging on **Finney Testnet** (`wss://test.finney.opentensor.ai:443`) face high friction:
* No visual debugger for localnet/testnet metagraphs, tempo progress, or pending Commit-Reveal queues.
* No fast way to verify whether validator weight updates landed across epochs or detect anomalies (self-weighting, HHI emission concentration, pairwise cosine-similarity weight copying).
* Cryptic Substrate `subtensorModule` runtime errors without clear remediation steps.
* Lack of a clean, rate-limit-safe TypeScript SDK for web and Next.js developers building on Bittensor.

---

## Proposed Solution & Technical Architecture
**Subtensor Studio** is architected as a modular TypeScript pnpm monorepo:

1. **`@subtensor-studio/sdk` (`packages/sdk`):**
   * Typed `@polkadot/api` wrapper supporting **Finney Testnet**, **Subtensor Localnet**, **Finney Mainnet**, and custom `ws://` / `wss://` RPC endpoints (verified live on Finney Testnet Spec v508).
   * Batched `queryMulti` storage reads + TTL cache with in-flight request deduplication to stay safely within public RPC rate limits.
   * Pure, unit-tested diagnostic engines: Hyperparameter Config Guard, Weight-Matrix Analytics (HHI concentration, self-weighting, pairwise cosine-similarity weight-copying detector), Commit-Reveal Queue parser (`timelockedWeightCommits` & `weightCommits`), Epoch Weight-Diff calculator, Markdown Audit Report generator, and 20+ `subtensorModule` runtime error decoders with parameterized `btcli` fixes.
   * Built-in **`subtensor-inspect` CLI** (`health`, `audit <netuid> --format text|markdown|json --strict`, `decode <ErrorName>`) for terminal debugging and CI/CD pipelines.

2. **Subtensor Studio Web Workbench (`apps/studio` — Next.js 15 + TypeScript + Tailwind CSS):**
   * Server-side singleton RPC pooling via 5 Next.js API routes (`/api/subtensor/health`, `subnets`, `metagraph`, `events`, `tools`).
   * **5 Developer Views:** Diagnostics & Hyperparameters (with 1-click `.md` / `.json` Audit Report export), Metagraph Inspector, Validator→Miner Weight Matrix Heatmap + Epoch Weight-Diff Tracker + Pending Commit-Reveal Queue, Live Events / Runtime Error Decoder / `btcli` Command Builder, and an interactive **TS SDK Playground**.

---

## Proof of Progress (Checkpoint #2 + Phase 4 Complete)
* **Live Production Deployment:** [https://subtensor-studio.vercel.app](https://subtensor-studio.vercel.app) verified against live **Finney Testnet** (`wss://test.finney.opentensor.ai:443`, Spec v508, 738 active subnets).
* **6 Complete Workbench Views:** Diagnostics & Readiness Scorecard (0–100 + `.md`/`.json` Audit Export), Metagraph Inspector, Weight Matrix Heatmap + Persistent Epoch Weight-Diff + Commit-Reveal Queue, Side-by-Side Subnet Comparator, Live Events / Runtime Error Decoder / `btcli` Builder, and Interactive TS SDK Playground — plus 12s Live Auto-Poll and shareable deep links.
* `13/13` Vitest unit tests passing covering SCALE/hex/RAO parsing, endpoint validation, TTL deduplication, error decoding, cosine similarity, weight-diff computation, readiness scoring, subnet comparison, and Markdown audit generation.
* Full production `next build`, strict `tsc --noEmit`, GitHub Actions CI workflow (`.github/workflows/ci.yml`), reusable Subnet Audit GitHub Action (`examples/github-action-subnet-audit.yml`), and live `subtensor-inspect` CLI verified.

---

## Go-to-Market & Ecosystem Adoption Plan
* **Target Users:** Track 1 subnet creators (testing on `subtensor-localnet` and Testnet), validator operators monitoring weight/commit-reveal health, and TypeScript/Next.js teams (Track 3 builders) integrating Bittensor data into web apps.
* **Distribution Channels:** Open-source GitHub repo, free hosted Vercel Studio instance (zero setup—just paste a Testnet NetUID or connect localnet), npm publication of `@subtensor-studio/sdk`, and Bittensor Discord / HackQuest builder communities.
* **Phase 4 Roadmap (Jan 3–18, 2027):** Public live Vercel URL, SSE live block event streaming, side-by-side subnet comparison, GitHub Actions sample workflow using `subtensor-inspect audit --strict`, and a 3-minute walkthrough demo video.
