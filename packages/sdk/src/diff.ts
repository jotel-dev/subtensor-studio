import type { MetagraphSnapshot, WeightDiffEntry, WeightDiffSummary } from "./types.js";

/**
 * Compares validator -> miner normalized weights between two metagraph snapshots.
 * Useful for verifying whether set_weights or commit-reveal landed across epochs.
 */
export function computeWeightDiff(
  baseline: MetagraphSnapshot,
  current: MetagraphSnapshot,
  minDelta = 0.001
): WeightDiffSummary {
  const prevMap = new Map<string, number>();
  for (const row of baseline.weights) {
    for (const target of row.targets) {
      prevMap.set(`${row.validatorUid}:${target.targetUid}`, target.normalizedWeight);
    }
  }

  const currMap = new Map<string, number>();
  for (const row of current.weights) {
    for (const target of row.targets) {
      currMap.set(`${row.validatorUid}:${target.targetUid}`, target.normalizedWeight);
    }
  }

  const allKeys = new Set<string>([...prevMap.keys(), ...currMap.keys()]);
  const changes: WeightDiffEntry[] = [];
  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;

  for (const key of allKeys) {
    const [valStr, targetStr] = key.split(":");
    const validatorUid = Number(valStr);
    const targetUid = Number(targetStr);
    const prev = prevMap.get(key) ?? 0;
    const curr = currMap.get(key) ?? 0;
    const delta = curr - prev;

    if (Math.abs(delta) < minDelta) continue;

    let status: WeightDiffEntry["status"];
    if (prev === 0 && curr > 0) {
      status = "added";
      addedCount += 1;
    } else if (prev > 0 && curr === 0) {
      status = "removed";
      removedCount += 1;
    } else if (delta > 0) {
      status = "increased";
      changedCount += 1;
    } else {
      status = "decreased";
      changedCount += 1;
    }

    changes.push({
      validatorUid,
      targetUid,
      previousWeight: Number(prev.toFixed(4)),
      currentWeight: Number(curr.toFixed(4)),
      delta: Number(delta.toFixed(4)),
      status,
    });
  }

  changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    netuid: current.netuid,
    baselineBlock: baseline.blockNumber,
    currentBlock: current.blockNumber,
    blockDelta: current.blockNumber - baseline.blockNumber,
    addedCount,
    removedCount,
    changedCount,
    changes,
  };
}
