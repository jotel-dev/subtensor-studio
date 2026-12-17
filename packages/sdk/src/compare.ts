import type {
  DiagnosticAlert,
  MetagraphSnapshot,
  ReadinessCheckItem,
  SubnetComparisonResult,
  SubnetComparisonRow,
  SubnetHyperparams,
  SubnetReadinessScore,
  WeightAnalytics,
} from "./types.js";

/**
 * Computes a deterministic 0–100 Subnet Readiness Score from on-chain hyperparameters,
 * weight-matrix decentralization, validator liveness, and diagnostic alerts.
 */
export function computeReadinessScore(params: {
  hyperparams: SubnetHyperparams;
  analytics: WeightAnalytics;
  alerts: DiagnosticAlert[];
  commitRevealQueueCount?: number;
}): SubnetReadinessScore {
  const { hyperparams: hp, analytics: wa, alerts, commitRevealQueueCount = 0 } = params;
  const criticalCount = alerts.filter((a) => a.severity === "critical").length;

  const checks: ReadinessCheckItem[] = [
    {
      id: "zero-critical",
      label: "No Critical Runtime/Config Alerts",
      passed: criticalCount === 0,
      points: criticalCount === 0 ? 20 : 0,
      maxPoints: 20,
      detail:
        criticalCount === 0
          ? "Zero critical diagnostic alerts."
          : `${criticalCount} critical issue(s) need immediate attention.`,
    },
    {
      id: "active-weights",
      label: "Active On-Chain Weight Setting",
      passed: wa.validatorsSettingWeights > 0 || commitRevealQueueCount > 0,
      points: wa.validatorsSettingWeights > 0 ? 20 : commitRevealQueueCount > 0 ? 15 : 0,
      maxPoints: 20,
      detail: `${wa.validatorsSettingWeights} revealed weight setters, ${commitRevealQueueCount} pending commits.`,
    },
    {
      id: "immunity-safety",
      label: "Miner Immunity Period Configured",
      passed: hp.immunityPeriod >= Math.max(hp.tempo, 100),
      points:
        hp.immunityPeriod >= Math.max(hp.tempo * 2, 500)
          ? 15
          : hp.immunityPeriod > 0
            ? 8
            : 0,
      maxPoints: 15,
      detail: `immunityPeriod = ${hp.immunityPeriod} blocks (tempo = ${hp.tempo}).`,
    },
    {
      id: "weight-decentralization",
      label: "Healthy Emission Distribution (HHI < 40%)",
      passed: wa.validatorsSettingWeights > 0 && wa.concentrationHhi < 0.4,
      points:
        wa.validatorsSettingWeights === 0
          ? 0
          : wa.concentrationHhi < 0.25
            ? 15
            : wa.concentrationHhi < 0.4
              ? 12
              : wa.concentrationHhi < 0.6
                ? 6
                : 2,
      maxPoints: 15,
      detail: `Concentration HHI = ${(wa.concentrationHhi * 100).toFixed(1)}% (top target ${(wa.topTargetShare * 100).toFixed(1)}%).`,
    },
    {
      id: "anti-copy-resilience",
      label: "Low Weight-Copying & Self-Weight Risk",
      passed: wa.potentialCopyPairs.length === 0 && wa.selfWeightValidators.length === 0,
      points:
        wa.potentialCopyPairs.length === 0 && wa.selfWeightValidators.length === 0
          ? 15
          : wa.potentialCopyPairs.length === 0 || wa.selfWeightValidators.length === 0
            ? 8
            : 2,
      maxPoints: 15,
      detail: `${wa.potentialCopyPairs.length} copy-weight pairs, ${wa.selfWeightValidators.length} heavy self-weighters.`,
    },
    {
      id: "open-onboarding",
      label: "Onboarding & Registration Ready",
      passed: hp.registrationAllowed && hp.neuronCount > 0,
      points: hp.registrationAllowed ? (hp.neuronCount > 0 ? 15 : 10) : 5,
      maxPoints: 15,
      detail: `registrationAllowed = ${hp.registrationAllowed}, UIDs = ${hp.neuronCount}/${hp.maxAllowedUids}.`,
    },
  ];

  const score = Math.min(
    100,
    Math.max(
      0,
      checks.reduce((sum, c) => sum + c.points, 0)
    )
  );

  const grade: SubnetReadinessScore["grade"] =
    score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";

  return { score, grade, checks };
}

/**
 * Produces a structured side-by-side comparison of two live MetagraphSnapshots.
 */
export function compareSubnets(
  snapA: MetagraphSnapshot,
  snapB: MetagraphSnapshot
): SubnetComparisonResult {
  const hpA = snapA.overview.hyperparams;
  const hpB = snapB.overview.hyperparams;
  const waA = snapA.weightAnalytics;
  const waB = snapB.weightAnalytics;

  const row = (
    metric: string,
    category: SubnetComparisonRow["category"],
    valueA: string,
    valueB: string
  ): SubnetComparisonRow => ({
    metric,
    category,
    valueA,
    valueB,
    differs: valueA !== valueB,
  });

  const rows: SubnetComparisonRow[] = [
    row(
      "Readiness Score",
      "consensus",
      `${snapA.readiness.score}/100 (${snapA.readiness.grade})`,
      `${snapB.readiness.score}/100 (${snapB.readiness.grade})`
    ),
    row(
      "Neurons / Max UIDs",
      "capacity",
      `${hpA.neuronCount} / ${hpA.maxAllowedUids}`,
      `${hpB.neuronCount} / ${hpB.maxAllowedUids}`
    ),
    row(
      "Permitted Validators",
      "capacity",
      `${waA.totalPermittedValidators} (max ${hpA.maxAllowedValidators})`,
      `${waB.totalPermittedValidators} (max ${hpB.maxAllowedValidators})`
    ),
    row(
      "Active Weight Setters",
      "consensus",
      String(waA.validatorsSettingWeights),
      String(waB.validatorsSettingWeights)
    ),
    row(
      "Miners Receiving Weights",
      "consensus",
      `${waA.minersReceivingWeights} (${waA.zeroWeightUids.length} zero)`,
      `${waB.minersReceivingWeights} (${waB.zeroWeightUids.length} zero)`
    ),
    row(
      "Concentration (HHI)",
      "consensus",
      `${(waA.concentrationHhi * 100).toFixed(1)}%`,
      `${(waB.concentrationHhi * 100).toFixed(1)}%`
    ),
    row(
      "Copy-Weight Pairs",
      "consensus",
      String(waA.potentialCopyPairs.length),
      String(waB.potentialCopyPairs.length)
    ),
    row(
      "Pending Commit-Reveal",
      "consensus",
      String(snapA.commitRevealQueue.length),
      String(snapB.commitRevealQueue.length)
    ),
    row("Tempo (blocks)", "hyperparams", String(hpA.tempo), String(hpB.tempo)),
    row(
      "Immunity Period",
      "hyperparams",
      `${hpA.immunityPeriod} blks`,
      `${hpB.immunityPeriod} blks`
    ),
    row(
      "Weights Rate Limit",
      "hyperparams",
      `${hpA.weightsSetRateLimit} blks`,
      `${hpB.weightsSetRateLimit} blks`
    ),
    row(
      "Min Allowed Weights",
      "hyperparams",
      String(hpA.minAllowedWeights),
      String(hpB.minAllowedWeights)
    ),
    row(
      "Commit-Reveal Weights",
      "hyperparams",
      hpA.commitRevealEnabled ? `Enabled (v${hpA.commitRevealVersion})` : "Disabled",
      hpB.commitRevealEnabled ? `Enabled (v${hpB.commitRevealVersion})` : "Disabled"
    ),
    row(
      "Liquid Alpha",
      "hyperparams",
      hpA.liquidAlphaEnabled ? "Enabled" : "Disabled",
      hpB.liquidAlphaEnabled ? "Enabled" : "Disabled"
    ),
    row(
      "Registration Allowed",
      "hyperparams",
      hpA.registrationAllowed ? "Open" : "Closed",
      hpB.registrationAllowed ? "Open" : "Closed"
    ),
    row(
      "Registration Burn",
      "economics",
      `${hpA.burnTao.toFixed(4)} τ`,
      `${hpB.burnTao.toFixed(4)} τ`
    ),
    row(
      "Pool TAO Liquidity",
      "economics",
      `${snapA.overview.pool.taoInPool.toFixed(2)} τ`,
      `${snapB.overview.pool.taoInPool.toFixed(2)} τ`
    ),
    row(
      "Alpha Spot Price",
      "economics",
      snapA.overview.pool.alphaPriceTao !== null
        ? `${snapA.overview.pool.alphaPriceTao.toFixed(5)} τ`
        : "—",
      snapB.overview.pool.alphaPriceTao !== null
        ? `${snapB.overview.pool.alphaPriceTao.toFixed(5)} τ`
        : "—"
    ),
  ];

  return {
    netuidA: snapA.netuid,
    netuidB: snapB.netuid,
    readinessA: snapA.readiness,
    readinessB: snapB.readiness,
    rows,
  };
}
