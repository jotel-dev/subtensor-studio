import type {
  DiagnosticAlert,
  NeuronInfo,
  SubnetHyperparams,
  ValidatorWeightRow,
  WeightAnalytics,
  WeightCopyPair,
} from "./types.js";

export function computeCosineSimilarity(
  a: Map<number, number>,
  b: Map<number, number>
): { similarity: number; shared: number } {
  if (a.size === 0 || b.size === 0) return { similarity: 0, shared: 0 };

  let dot = 0;
  let normA = 0;
  let normB = 0;
  let shared = 0;

  for (const [uid, valA] of a.entries()) {
    normA += valA * valA;
    const valB = b.get(uid);
    if (valB !== undefined) {
      dot += valA * valB;
      shared += 1;
    }
  }
  for (const valB of b.values()) {
    normB += valB * valB;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return { similarity: 0, shared };
  return { similarity: dot / denom, shared };
}

export function analyzeHyperparams(
  hyperparams: SubnetHyperparams,
  btcliFlag: string
): DiagnosticAlert[] {
  const alerts: DiagnosticAlert[] = [];
  const { netuid } = hyperparams;

  if (!hyperparams.registrationAllowed) {
    alerts.push({
      id: "registration-disabled",
      severity: "warning",
      category: "registration",
      title: "Subnet Registration Disabled",
      detail: `NetUID ${netuid} currently has registration_allowed = false; new miners/validators cannot join.`,
      recommendation: "Enable registration if you expect external miners or hackathon judges to register.",
      btcliCommand: `btcli sudo set --netuid ${netuid} --param registration_allowed --value true ${btcliFlag}`,
    });
  }

  if (hyperparams.immunityPeriod === 0) {
    alerts.push({
      id: "zero-immunity",
      severity: "warning",
      category: "hyperparams",
      title: "Zero Immunity Period Configured",
      detail: "immunityPeriod is 0 blocks—newly registered miners can be pruned immediately before earning scores.",
      recommendation: "Set immunityPeriod to at least 2–5x tempo (e.g., 500–4096 blocks) so new miners have time to warm up.",
      btcliCommand: `btcli sudo set --netuid ${netuid} --param immunity_period --value 4096 ${btcliFlag}`,
    });
  }

  if (hyperparams.weightsSetRateLimit > hyperparams.tempo && hyperparams.tempo > 0) {
    alerts.push({
      id: "rate-limit-exceeds-tempo",
      severity: "info",
      category: "hyperparams",
      title: "Weights Rate Limit Exceeds Tempo",
      detail: `weightsSetRateLimit (${hyperparams.weightsSetRateLimit}) > tempo (${hyperparams.tempo}). Validators cannot update weights every epoch.`,
      recommendation: "Ensure validator loop interval respects weightsSetRateLimit to avoid SettingWeightsTooFast errors.",
    });
  }

  if (hyperparams.commitRevealEnabled) {
    alerts.push({
      id: "commit-reveal-active",
      severity: "info",
      category: "consensus",
      title: `Commit-Reveal Weights Active (v${hyperparams.commitRevealVersion || 3})`,
      detail: "Plain set_weights calls will be rejected on this subnet; validators must commit & reveal weights.",
      recommendation: "Verify your validator SDK uses commit_weights / timelocked commit-reveal instead of direct set_weights.",
    });
  }

  if (hyperparams.maxAllowedUids > 0 && hyperparams.neuronCount >= hyperparams.maxAllowedUids) {
    alerts.push({
      id: "subnet-full",
      severity: "info",
      category: "registration",
      title: "Subnet At Full UID Capacity",
      detail: `${hyperparams.neuronCount}/${hyperparams.maxAllowedUids} UIDs occupied. New registrations will prune the lowest-performing non-immune UID.`,
      recommendation: "Monitor burn cost and immunity window closely before registering.",
      btcliCommand: `btcli subnet metagraph --netuid ${netuid} ${btcliFlag}`,
    });
  }

  return alerts;
}

export function analyzeWeightsAndMetagraph(params: {
  neurons: NeuronInfo[];
  weights: ValidatorWeightRow[];
  hyperparams: SubnetHyperparams;
  btcliFlag: string;
}): { analytics: WeightAnalytics; alerts: DiagnosticAlert[] } {
  const { neurons, weights, hyperparams, btcliFlag } = params;
  const alerts: DiagnosticAlert[] = [];

  const permittedValidators = neurons.filter((n) => n.validatorPermit);
  const nonEmptyWeightRows = weights.filter((w) => w.targets.length > 0);

  // Aggregate normalized weight mass per target UID (stake-weighted if stakes exist, else equal-weighted)
  const totalWeightingStake = nonEmptyWeightRows.reduce((sum, w) => sum + w.stakeAlpha, 0);
  const targetMass = new Map<number, number>();
  const selfWeightValidators: Array<{ uid: number; ratio: number }> = [];

  for (const row of nonEmptyWeightRows) {
    if (row.selfWeightRatio >= 0.5) {
      selfWeightValidators.push({ uid: row.validatorUid, ratio: row.selfWeightRatio });
    }
    const voterFactor =
      totalWeightingStake > 0 ? row.stakeAlpha / totalWeightingStake : 1 / nonEmptyWeightRows.length;

    for (const t of row.targets) {
      targetMass.set(t.targetUid, (targetMass.get(t.targetUid) ?? 0) + t.normalizedWeight * voterFactor);
    }
  }

  const totalMass = Array.from(targetMass.values()).reduce((a, b) => a + b, 0);
  let hhi = 0;
  let topTargetShare = 0;
  if (totalMass > 0) {
    for (const mass of targetMass.values()) {
      const share = mass / totalMass;
      hhi += share * share;
      if (share > topTargetShare) topTargetShare = share;
    }
  }

  const zeroWeightUids = neurons
    .filter((n) => (targetMass.get(n.uid) ?? 0) <= 0)
    .map((n) => n.uid);

  // Pairwise cosine similarity among validators with >= 2 targets (weight-copying heuristic)
  const potentialCopyPairs: WeightCopyPair[] = [];
  const rowsForSimilarity = nonEmptyWeightRows
    .filter((r) => r.targets.length >= 2)
    .slice(0, 40);

  const vectorMaps = rowsForSimilarity.map((r) => {
    const map = new Map<number, number>();
    for (const t of r.targets) {
      map.set(t.targetUid, t.normalizedWeight);
    }
    return { uid: r.validatorUid, map };
  });

  for (let i = 0; i < vectorMaps.length; i++) {
    for (let j = i + 1; j < vectorMaps.length; j++) {
      const { similarity, shared } = computeCosineSimilarity(
        vectorMaps[i].map,
        vectorMaps[j].map
      );
      if (similarity >= 0.985 && shared >= 2) {
        potentialCopyPairs.push({
          validatorA: vectorMaps[i].uid,
          validatorB: vectorMaps[j].uid,
          cosineSimilarity: Number(similarity.toFixed(4)),
          sharedTargets: shared,
        });
      }
    }
  }

  potentialCopyPairs.sort((a, b) => b.cosineSimilarity - a.cosineSimilarity);

  // Generate actionable alerts
  if (nonEmptyWeightRows.length === 0 && neurons.length > 0) {
    alerts.push({
      id: "no-weights-set",
      severity: "critical",
      category: "weights",
      title: "No On-Chain Weights Detected",
      detail: `0 validators currently have non-empty revealed weights on NetUID ${hyperparams.netuid}.`,
      recommendation: hyperparams.commitRevealEnabled
        ? "Commit-reveal is enabled—weights remain hidden until the reveal window opens, or no validator is running."
        : "Verify your validator holds a permit, has sufficient stake, and is calling set_weights without errors.",
      btcliCommand: `btcli subnet metagraph --netuid ${hyperparams.netuid} ${btcliFlag}`,
    });
  }

  if (selfWeightValidators.length > 0) {
    const sample = selfWeightValidators
      .slice(0, 4)
      .map((v) => `UID ${v.uid} (${Math.round(v.ratio * 100)}%)`)
      .join(", ");
    alerts.push({
      id: "high-self-weight",
      severity: "warning",
      category: "weights",
      title: `${selfWeightValidators.length} Validator(s) Self-Weighting >= 50%`,
      detail: `Detected heavy self-weighting: ${sample}.`,
      recommendation: "Check if this is intentional (burn/owner routing) or misconfigured miner scoring.",
    });
  }

  if (hhi >= 0.5 && nonEmptyWeightRows.length > 0) {
    alerts.push({
      id: "high-weight-concentration",
      severity: "warning",
      category: "consensus",
      title: `High Emission Concentration (HHI ${(hhi * 100).toFixed(1)}%)`,
      detail: `Top single UID captures ${(topTargetShare * 100).toFixed(1)}% of weighted validator votes.`,
      recommendation: "Review reward curve steepness or verify multiple miners are answering validator queries.",
    });
  }

  if (potentialCopyPairs.length > 0) {
    const top = potentialCopyPairs[0];
    alerts.push({
      id: "weight-copying-suspected",
      severity: "warning",
      category: "consensus",
      title: `${potentialCopyPairs.length} Near-Identical Validator Weight Pair(s)`,
      detail: `UID ${top.validatorA} and UID ${top.validatorB} have ${(top.cosineSimilarity * 100).toFixed(2)}% cosine similarity across ${top.sharedTargets} targets.`,
      recommendation: "Consider enabling Commit-Reveal weights or Liquid Alpha to mitigate weight-copying.",
    });
  }

  const staleValidators = permittedValidators.filter(
    (v) => hyperparams.tempo > 0 && v.blocksSinceUpdate > Math.max(hyperparams.tempo * 3, 500)
  );
  if (staleValidators.length > 0 && permittedValidators.length > 0) {
    const pct = Math.round((staleValidators.length / permittedValidators.length) * 100);
    if (pct >= 50) {
      alerts.push({
        id: "stale-validators",
        severity: "warning",
        category: "weights",
        title: `${staleValidators.length}/${permittedValidators.length} Permitted Validators Are Stale`,
        detail: `${pct}% of validators with permits haven't updated weights in >3 epochs.`,
        recommendation: "Check validator process health, RPC connectivity, and weightsVersionKey alignment.",
      });
    }
  }

  return {
    analytics: {
      validatorsSettingWeights: nonEmptyWeightRows.length,
      totalPermittedValidators: permittedValidators.length,
      minersReceivingWeights: targetMass.size,
      zeroWeightUids,
      selfWeightValidators,
      concentrationHhi: Number(hhi.toFixed(4)),
      topTargetShare: Number(topTargetShare.toFixed(4)),
      potentialCopyPairs: potentialCopyPairs.slice(0, 10),
    },
    alerts,
  };
}
