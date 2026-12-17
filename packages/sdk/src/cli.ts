#!/usr/bin/env node
import { createSubtensorClient } from "./client.js";
import { decodeSubtensorError } from "./errors.js";
import { generateAuditMarkdown } from "./report.js";

function parseArgs(argv: string[]): {
  command: string;
  positional: string[];
  flags: Record<string, string | boolean>;
} {
  const [command = "help", ...rest] = argv;
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(token);
    }
  }
  return { command, positional, flags };
}

function printUsage(): void {
  console.log(`
subtensor-inspect — Bittensor CLI diagnostics powered by @subtensor-studio/sdk

Usage:
  subtensor-inspect health [--network testnet|localnet|mainnet|ws://...]
  subtensor-inspect audit <netuid> [--network testnet] [--format text|markdown|json] [--strict]
  subtensor-inspect decode <ErrorName> [--netuid 1] [--network testnet]

Options:
  --network   Target RPC preset or ws:// / wss:// URL (default: testnet)
  --format    Output format for audit: text, markdown, or json (default: text)
  --strict    Exit with status code 2 if any CRITICAL alert is found (for CI/CD)
`);
}

async function main(): Promise<void> {
  const { command, positional, flags } = parseArgs(process.argv.slice(2));
  const network = typeof flags.network === "string" ? flags.network : "testnet";

  if (command === "help" || command === "--help" || command === "-h") {
    printUsage();
    return;
  }

  if (command === "decode") {
    const errorName = positional[0];
    if (!errorName) {
      console.error("Error: Missing <ErrorName>. Example: subtensor-inspect decode SettingWeightsTooFast");
      process.exit(1);
    }
    const netuid = typeof flags.netuid === "string" ? Number(flags.netuid) : 1;
    const client = createSubtensorClient({ network });
    const decoded = decodeSubtensorError(errorName, "subtensorModule", {
      netuid,
      btcliFlag: client.btcliFlag,
    });
    console.log(JSON.stringify(decoded, null, 2));
    return;
  }

  const client = createSubtensorClient({ network });
  try {
    if (command === "health") {
      const health = await client.getChainHealth();
      console.log(JSON.stringify(health, null, 2));
      return;
    }

    if (command === "audit") {
      const netuid = Number(positional[0] ?? "1");
      if (!Number.isInteger(netuid) || netuid < 0) {
        console.error("Error: Invalid <netuid>. Provide a non-negative integer.");
        process.exit(1);
      }

      const [health, snapshot] = await Promise.all([
        client.getChainHealth(),
        client.getMetagraph(netuid, { includeColdkeysAndAxons: false }),
      ]);

      const format = typeof flags.format === "string" ? flags.format : "text";
      if (format === "json") {
        console.log(JSON.stringify({ health, snapshot }, null, 2));
      } else if (format === "markdown") {
        console.log(generateAuditMarkdown(snapshot, health));
      } else {
        const critical = snapshot.alerts.filter((a) => a.severity === "critical");
        const warnings = snapshot.alerts.filter((a) => a.severity === "warning");
        console.log(
          `[SN${netuid}] ${health.chain} #${health.blockNumber} (spec v${health.specVersion}) | Readiness: ${snapshot.readiness.score}/100 (${snapshot.readiness.grade}) | UIDs: ${snapshot.neurons.length}/${snapshot.overview.hyperparams.maxAllowedUids} | Weights: ${snapshot.weights.length} | Pending Commits: ${snapshot.commitRevealQueue.length}`
        );
        console.log(
          `Findings: ${critical.length} critical, ${warnings.length} warnings, ${snapshot.alerts.length} total\n`
        );
        for (const alert of snapshot.alerts) {
          console.log(`- [${alert.severity.toUpperCase()}] ${alert.title}`);
          console.log(`  ${alert.detail}`);
          console.log(`  Fix: ${alert.recommendation}`);
          if (alert.btcliCommand) console.log(`  Cmd: ${alert.btcliCommand}`);
        }
      }

      if (flags.strict && snapshot.alerts.some((a) => a.severity === "critical")) {
        process.exitCode = 2;
      }
      return;
    }

    console.error(`Unknown command: ${command}`);
    printUsage();
    process.exit(1);
  } finally {
    await client.disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
