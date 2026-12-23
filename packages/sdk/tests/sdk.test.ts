import { describe, expect, it, vi } from "vitest";
import {
  TtlCache,
  analyzeHyperparams,
  analyzeWeightsAndMetagraph,
  buildBtcliCommands,
  compareSubnets,
  computeCosineSimilarity,
  computeReadinessScore,
  computeWeightDiff,
  decodeBytesToString,
  decodeSubstrateIp,
  decodeSubtensorError,
  generateAuditMarkdown,
  raoToTao,
  resolveEndpoint,
  toBigIntSafe,
  u16ToNormalized,
  type MetagraphSnapshot,
  type NeuronInfo,
  type SubnetHyperparams,
  type ValidatorWeightRow,
} from "../src/index.js";

describe("networks & parsing utilities", () => {
  it("resolves presets and validates custom WebSocket URLs", () => {
    expect(resolveEndpoint("testnet")).toEqual({
      preset: "testnet",
      endpoint: "wss://test.finney.opentensor.ai:443",
    });
    expect(resolveEndpoint("localnet")).toEqual({
      preset: "localnet",
      endpoint: "ws://127.0.0.1:9944",
    });
    expect(resolveEndpoint("ws://192.168.1.50:9944")).toEqual({
      preset: "custom",
      endpoint: "ws://192.168.1.50:9944",
    });
    expect(() => resolveEndpoint("http://invalid.example")).toThrow(/Invalid Subtensor RPC/);
  });

  it("safely parses large hex strings and converts RAO to TAO", () => {
    expect(toBigIntSafe("0x010dc7bb5807b48d")).toBe(75_936_376_184_878_221n);
    expect(raoToTao(1_500_000_000)).toBeCloseTo(1.5, 6);
    expect(raoToTao("112287680529")).toBeCloseTo(112.287680529, 6);
    expect(u16ToNormalized(65535)).toBe(1);
    expect(u16ToNormalized(32767.5)).toBeCloseTo(0.5, 3);
  });

  it("decodes Substrate IPv4 integers and hex byte strings", () => {
    // 127.0.0.1 -> (127<<24) + 1 = 2130706433
    expect(decodeSubstrateIp(2130706433, 4)).toBe("127.0.0.1");
    expect(decodeSubstrateIp(0, 4)).toBeNull();
    expect(decodeBytesToString("0x436875746573")).toBe("Chutes");
  });
});

describe("error decoder and btcli command builder", () => {
  it("decodes known subtensorModule errors with actionable btcli remediation", () => {
    const decoded = decodeSubtensorError("SettingWeightsTooFast", "subtensorModule", {
      netuid: 42,
      btcliFlag: "--subtensor.network test",
    });
    expect(decoded.severity).toBe("warning");
    expect(decoded.btcliCommand).toContain("--netuid 42");
    expect(decoded.btcliCommand).toContain("--subtensor.network test");

    const lowBal = decodeSubtensorError("NotEnoughBalanceToStake");
    expect(lowBal.remediation).toContain("https://taoswap.org/testnet-faucet");
  });

  it("provides a clean fallback for unknown errors", () => {
    const decoded = decodeSubtensorError("FutureRuntimeErrorV99");
    expect(decoded.name).toBe("FutureRuntimeErrorV99");
    expect(decoded.summary).toContain("FutureRuntimeErrorV99");
  });

  it("builds parameterized btcli commands", () => {
    const cmds = buildBtcliCommands({
      netuid: 7,
      btcliFlag: "--subtensor.chain_endpoint ws://127.0.0.1:9944",
      walletName: "dev",
      hotkeyName: "miner1",
    });
    expect(cmds.length).toBeGreaterThanOrEqual(6);
    expect(cmds.find((c) => c.id === "neuron-register")?.command).toContain("--netuid 7");
    expect(cmds.find((c) => c.id === "neuron-register")?.command).toContain("--wallet.name dev");
  });
});

describe("diagnostics & weight-copying anomaly detection", () => {
  const baseHyperparams: SubnetHyperparams = {
    netuid: 1,
    neuronCount: 4,
    maxAllowedUids: 4,
    maxAllowedValidators: 2,
    tempo: 99,
    blocksSinceLastStep: 20,
    lastStepBlock: 1000,
    blocksUntilNextEpoch: 80,
    epochProgressPct: 20,
    burnTao: 0.5,
    immunityPeriod: 0,
    minAllowedWeights: 1,
    maxWeightsLimit: 65535,
    weightsSetRateLimit: 120,
    weightsVersionKey: 1,
    commitRevealEnabled: true,
    commitRevealVersion: 4,
    liquidAlphaEnabled: false,
    registrationAllowed: false,
    powRegistrationAllowed: false,
    owner: "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
  };

  it("flags hyperparameter guard warnings", () => {
    const alerts = analyzeHyperparams(baseHyperparams, "--subtensor.network test");
    const ids = alerts.map((a) => a.id);
    expect(ids).toContain("registration-disabled");
    expect(ids).toContain("zero-immunity");
    expect(ids).toContain("rate-limit-exceeds-tempo");
    expect(ids).toContain("commit-reveal-active");
    expect(ids).toContain("subnet-full");
  });

  it("detects near-identical weight-copying validators and self-weighting", () => {
    const neurons: NeuronInfo[] = [0, 1, 2, 3].map((uid) => ({
      uid,
      hotkey: `5Hotkey${uid}`,
      coldkey: `5Coldkey${uid}`,
      role: uid < 2 ? "validator" : "miner",
      active: true,
      validatorPermit: uid < 2,
      stakeAlpha: uid < 2 ? 100 : 0,
      consensus: 0.5,
      incentive: uid >= 2 ? 0.5 : 0,
      dividends: uid < 2 ? 0.5 : 0,
      validatorTrust: 0.8,
      emissionTao: 1.2,
      lastUpdate: 990,
      blocksSinceUpdate: 30,
      axonIp: "1.2.3.4",
      axonPort: 8091,
    }));

    const weights: ValidatorWeightRow[] = [
      {
        validatorUid: 0,
        validatorHotkey: "5Hotkey0",
        stakeAlpha: 100,
        totalRawWeight: 65535,
        targetCount: 2,
        selfWeightRatio: 0,
        targets: [
          { targetUid: 2, rawWeight: 50000, normalizedWeight: 50000 / 65535 },
          { targetUid: 3, rawWeight: 15535, normalizedWeight: 15535 / 65535 },
        ],
      },
      {
        validatorUid: 1,
        validatorHotkey: "5Hotkey1",
        stakeAlpha: 100,
        totalRawWeight: 65535,
        targetCount: 2,
        selfWeightRatio: 0,
        targets: [
          { targetUid: 2, rawWeight: 49900, normalizedWeight: 49900 / 65535 },
          { targetUid: 3, rawWeight: 15635, normalizedWeight: 15635 / 65535 },
        ],
      },
    ];

    const { analytics, alerts } = analyzeWeightsAndMetagraph({
      neurons,
      weights,
      hyperparams: baseHyperparams,
      btcliFlag: "--subtensor.network test",
    });

    expect(analytics.potentialCopyPairs.length).toBe(1);
    expect(analytics.potentialCopyPairs[0].cosineSimilarity).toBeGreaterThan(0.999);
    expect(alerts.map((a) => a.id)).toContain("weight-copying-suspected");
    expect(analytics.concentrationHhi).toBeGreaterThan(0.5);
  });

  it("computes cosine similarity accurately", () => {
    const a = new Map([[1, 0.8], [2, 0.2]]);
    const b = new Map([[1, 0.8], [2, 0.2]]);
    const c = new Map([[3, 1.0]]);
    expect(computeCosineSimilarity(a, b).similarity).toBeCloseTo(1, 6);
    expect(computeCosineSimilarity(a, c).similarity).toBe(0);
  });
});

describe("TtlCache deduplication", () => {
  it("deduplicates concurrent in-flight requests and caches result", async () => {
    const cache = new TtlCache();
    const loader = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return "live-data";
    });

    const [a, b] = await Promise.all([
      cache.getOrSet("key", 5000, loader),
      cache.getOrSet("key", 5000, loader),
    ]);
    const c = await cache.getOrSet("key", 5000, loader);

    expect(a).toBe("live-data");
    expect(b).toBe("live-data");
    expect(c).toBe("live-data");
    expect(loader).toHaveBeenCalledTimes(1);
  });
});

describe("weight diff & markdown audit report", () => {
  const makeSnapshot = (
    blockNumber: number,
    weights: ValidatorWeightRow[]
  ): MetagraphSnapshot => ({
    netuid: 1,
    blockNumber,
    fetchedAt: "2026-12-17T18:00:00.000Z",
    overview: {
      netuid: 1,
      blockNumber,
      identity: { name: "Apex", githubRepo: null, contact: null, url: null, description: null },
      hyperparams: {
        netuid: 1,
        neuronCount: 3,
        maxAllowedUids: 256,
        maxAllowedValidators: 64,
        tempo: 99,
        blocksSinceLastStep: 10,
        lastStepBlock: blockNumber - 10,
        blocksUntilNextEpoch: 90,
        epochProgressPct: 10,
        burnTao: 0.1,
        immunityPeriod: 4096,
        minAllowedWeights: 1,
        maxWeightsLimit: 65535,
        weightsSetRateLimit: 100,
        weightsVersionKey: 1,
        commitRevealEnabled: true,
        commitRevealVersion: 4,
        liquidAlphaEnabled: false,
        registrationAllowed: true,
        powRegistrationAllowed: false,
        owner: "5Owner",
      },
      pool: { taoInPool: 100, alphaInPool: 200, alphaOut: 50, alphaPriceTao: 0.5 },
      alerts: [],
    },
    neurons: [],
    weights,
    weightAnalytics: {
      validatorsSettingWeights: weights.length,
      totalPermittedValidators: 1,
      minersReceivingWeights: 2,
      zeroWeightUids: [],
      selfWeightValidators: [],
      concentrationHhi: 0.5,
      topTargetShare: 0.6,
      potentialCopyPairs: [],
    },
    commitRevealQueue: [
      {
        scheme: "timelocked",
        hotkey: "5Val0",
        epochOrWindow: "Epoch 24054",
        commitBlock: blockNumber - 2,
        payloadPreview: "0xb3466c37…",
      },
    ],
    readiness: { score: 82, grade: "B", checks: [] },
    alerts: [],
  });

  it("computes added, removed, and shifted weight deltas across blocks", () => {
    const base = makeSnapshot(1000, [
      {
        validatorUid: 0,
        validatorHotkey: "5Val0",
        stakeAlpha: 50,
        totalRawWeight: 65535,
        targetCount: 2,
        selfWeightRatio: 0,
        targets: [
          { targetUid: 1, rawWeight: 40000, normalizedWeight: 0.6 },
          { targetUid: 2, rawWeight: 25535, normalizedWeight: 0.4 },
        ],
      },
    ]);
    const curr = makeSnapshot(1100, [
      {
        validatorUid: 0,
        validatorHotkey: "5Val0",
        stakeAlpha: 50,
        totalRawWeight: 65535,
        targetCount: 2,
        selfWeightRatio: 0,
        targets: [
          { targetUid: 1, rawWeight: 20000, normalizedWeight: 0.3 },
          { targetUid: 3, rawWeight: 45535, normalizedWeight: 0.7 },
        ],
      },
    ]);

    const diff = computeWeightDiff(base, curr);
    expect(diff.blockDelta).toBe(100);
    expect(diff.addedCount).toBe(1);
    expect(diff.removedCount).toBe(1);
    expect(diff.changedCount).toBe(1);
    expect(diff.changes[0].targetUid).toBe(3);
    expect(diff.changes[0].status).toBe("added");
  });

  it("renders a complete Markdown audit report", () => {
    const snap = makeSnapshot(8682148, []);
    const md = generateAuditMarkdown(snap, {
      endpoint: "wss://test.finney.opentensor.ai:443",
      specVersion: 508,
    });
    expect(md).toContain("# Subnet Audit Report — SN1 (Apex)");
    expect(md).toContain("Spec v508");
    expect(md).toContain("82/100 (Grade B)");
    expect(md).toContain("1 pending commits");
  });

  it("scores subnet readiness and compares two subnets side-by-side", () => {
    const snapA = makeSnapshot(1000, []);
    const readiness = computeReadinessScore({
      hyperparams: snapA.overview.hyperparams,
      analytics: {
        ...snapA.weightAnalytics,
        validatorsSettingWeights: 12,
        concentrationHhi: 0.18,
      },
      alerts: [],
      commitRevealQueueCount: 1,
    });
    expect(readiness.score).toBe(100);
    expect(readiness.grade).toBe("A");

    const snapB = makeSnapshot(1000, []);
    snapB.netuid = 2;
    snapB.overview.hyperparams = { ...snapB.overview.hyperparams, netuid: 2, tempo: 360 };
    snapB.readiness = { score: 65, grade: "C", checks: [] };

    const cmp = compareSubnets({ ...snapA, readiness }, snapB);
    expect(cmp.netuidA).toBe(1);
    expect(cmp.netuidB).toBe(2);
    expect(cmp.rows.find((r) => r.metric === "Tempo (blocks)")?.differs).toBe(true);
  });
});
