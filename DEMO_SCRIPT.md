# Subtensor Studio — 2.5-Minute Demo Walkthrough Script

Record this in Loom or OBS at `1920x1080` (browser zoom `100%`) using the live production URL: **https://subtensor-studio.vercel.app**.

Every segment maps directly to a weighted **Track 2 Judging Criterion** (`Practical Utility 25%`, `Technical Execution 25%`, `Developer Experience 15%`, `Interoperability 15%`, `Problem Relevance 10%`, `Originality 10%`).

---

### 0:00 – 0:20 | The Hook & Problem *(Problem Relevance 10%)*
* **On screen:** Open `https://subtensor-studio.vercel.app` (loaded on Finney Testnet `SN1`, live block pill pulsing green).
* **Say:**
  > "Building on Bittensor today is heavily Python-centric, and existing explorers focus on Mainnet investors—leaving subnet creators and validators without a visual debugger when testing on `subtensor-localnet` or Finney Testnet. Meet **Subtensor Studio**: a Localnet & Testnet developer workbench, CI-ready audit CLI, and strongly-typed TypeScript SDK."

### 0:20 – 0:50 | Universal RPC Switcher, Readiness Score & Audit Export *(Practical Utility 25%)*
* **On screen:** Hover the top Network Bar (**Testnet / Localnet / Mainnet / Custom RPC**, **Live 12s** toggle, **Share** deep link). Scroll through the **Diagnostics & Hyperparams** view on `SN1`. Click **Copy Audit MD** or **.md**.
* **Say:**
  > "Subtensor Studio connects to Finney Testnet, local Docker `subtensor-localnet`, Mainnet, or any custom WebSocket RPC in one click. Right on the dashboard, we compute a transparent **0–100 Subnet Readiness Score**, live tempo epoch progress, dTAO pool metrics, and automated hyperparameter & consensus guards—catching real issues on Testnet SN1 like zero immunity period, Commit-Reveal v4 requirements, and heavy self-weighting—with one-click copyable `btcli` fixes and exportable Markdown or JSON Audit Reports."

### 0:50 – 1:25 | Metagraph, Weight Matrix Heatmap, Epoch Diff & Commit-Reveal Queue *(Originality 10% + Technical Execution 25%)*
* **On screen:**
  1. Click **Metagraph Inspector**, click **Validators** filter pill, copy a hotkey.
  2. Click **Weight Matrix** tab. Hover a bright emerald cell and a cyan-outlined self-weight cell. Click **Capture Baseline**, point to the **Pending Commit-Reveal Queue** and **Weight-Copying Similarity Watchlist**.
* **Say:**
  > "In the Metagraph Inspector, you can filter validators, miners, and zero-emission UIDs with decoded Axon IPs. The Weight Matrix tab renders a live validator-to-miner heatmap, computes HHI emission concentration, flags cosine-similarity weight-copying pairs, and inspects live `timelockedWeightCommits` on Spec 508. Developers can capture a persistent baseline snapshot, wait for the next epoch, and diff exact weight changes right in the browser."

### 1:25 – 1:50 | Side-by-Side Subnet Comparator *(Utility 25% + DX 15%)*
* **On screen:** Click **Compare Subnets** (`SN1` vs `SN2`), toggle **Diffs only**.
* **Say:**
  > "Need to benchmark your newly deployed Testnet subnet against a healthy reference? The Side-by-Side Comparator diffs 18 hyperparameter, capacity, consensus, and pool metrics alongside itemized readiness scorecards."

### 1:50 – 2:15 | Live Events, Runtime Error Decoder & `btcli` Builder *(DX 15%)*
* **On screen:** Click **Events, Errors & btcli**. Select `SettingWeightsTooFast` or `CommitRevealEnabled` in the Runtime Error Decoder, then scroll briefly over the parameterized `btcli` Command Builder.
* **Say:**
  > "When an extrinsic fails, our live block scanner and Runtime Error Decoder translate cryptic `subtensorModule` pallet errors into plain-English root causes and pre-filled `btcli` commands matched to your active network and NetUID."

### 2:15 – 2:35 | `@subtensor-studio/sdk` Playground + CI-Ready CLI *(Interoperability 15%)*
* **On screen:** Click **TS SDK Playground**, click **Run `client.getChainHealth()`** to show live typed JSON + copyable TypeScript snippet. Quickly flash your terminal running:
  ```powershell
  node packages/sdk/dist/cli.js audit 1 --network testnet
  ```
* **Say:**
  > "Under the hood, everything is powered by our open-source `@subtensor-studio/sdk` TypeScript package—featuring batched `queryMulti` reads, TTL rate-limit caching, 13 Vitest unit tests, and the `subtensor-inspect` CLI so any Track 1 team can run automated `--strict` subnet audits in GitHub Actions. Try it live at `subtensor-studio.vercel.app`."
