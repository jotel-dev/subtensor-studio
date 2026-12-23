export type NetworkPreset = "testnet" | "localnet" | "mainnet" | "custom";

export interface NetworkDefinition {
  preset: NetworkPreset;
  label: string;
  endpoint: string;
  description: string;
  btcliFlag: string;
}

export interface ChainHealth {
  endpoint: string;
  preset: NetworkPreset;
  chain: string;
  specName: string;
  specVersion: number;
  blockNumber: number;
  blockHash: string;
  latencyMs: number;
  totalSubnets: number;
  timestamp: string;
}

export interface SubnetPoolMetrics {
  taoInPool: number;
  alphaInPool: number;
  alphaOut: number;
  alphaPriceTao: number | null;
}

export interface SubnetIdentity {
  name: string | null;
  githubRepo: string | null;
  contact: string | null;
  url: string | null;
  description: string | null;
}

export interface SubnetSummary {
  netuid: number;
  name: string;
  owner: string | null;
  neuronCount: number;
  maxAllowedUids: number;
  tempo: number;
  burnTao: number;
  commitRevealEnabled: boolean;
  registrationAllowed: boolean;
  taoInPool: number;
}

export interface SubnetHyperparams {
  netuid: number;
  neuronCount: number;
  maxAllowedUids: number;
  maxAllowedValidators: number;
  tempo: number;
  blocksSinceLastStep: number;
  lastStepBlock: number;
  blocksUntilNextEpoch: number;
  epochProgressPct: number;
  burnTao: number;
  immunityPeriod: number;
  minAllowedWeights: number;
  maxWeightsLimit: number;
  weightsSetRateLimit: number;
  weightsVersionKey: number;
  commitRevealEnabled: boolean;
  commitRevealVersion: number;
  liquidAlphaEnabled: boolean;
  registrationAllowed: boolean;
  powRegistrationAllowed: boolean;
  owner: string | null;
}

export interface NeuronInfo {
  uid: number;
  hotkey: string;
  coldkey: string | null;
  role: "validator" | "miner";
  active: boolean;
  validatorPermit: boolean;
  stakeAlpha: number;
  consensus: number;
  incentive: number;
  dividends: number;
  validatorTrust: number;
  emissionTao: number;
  lastUpdate: number;
  blocksSinceUpdate: number;
  axonIp: string | null;
  axonPort: number | null;
}

export interface WeightTarget {
  targetUid: number;
  rawWeight: number;
  normalizedWeight: number;
}

export interface ValidatorWeightRow {
  validatorUid: number;
  validatorHotkey: string | null;
  stakeAlpha: number;
  totalRawWeight: number;
  targetCount: number;
  selfWeightRatio: number;
  targets: WeightTarget[];
}

export interface WeightCopyPair {
  validatorA: number;
  validatorB: number;
  cosineSimilarity: number;
  sharedTargets: number;
}

export interface WeightAnalytics {
  validatorsSettingWeights: number;
  totalPermittedValidators: number;
  minersReceivingWeights: number;
  zeroWeightUids: number[];
  selfWeightValidators: Array<{ uid: number; ratio: number }>;
  concentrationHhi: number;
  topTargetShare: number;
  potentialCopyPairs: WeightCopyPair[];
}

export type DiagnosticSeverity = "info" | "warning" | "critical";

export interface DiagnosticAlert {
  id: string;
  severity: DiagnosticSeverity;
  category: "hyperparams" | "weights" | "consensus" | "registration";
  title: string;
  detail: string;
  recommendation: string;
  btcliCommand?: string;
}

export interface SubnetOverview {
  netuid: number;
  blockNumber: number;
  identity: SubnetIdentity;
  hyperparams: SubnetHyperparams;
  pool: SubnetPoolMetrics;
  alerts: DiagnosticAlert[];
}

export interface CommitRevealEntry {
  scheme: "timelocked" | "legacy-commit";
  hotkey: string;
  epochOrWindow: string;
  commitBlock: number | null;
  payloadPreview: string;
}

export interface WeightDiffEntry {
  validatorUid: number;
  targetUid: number;
  previousWeight: number;
  currentWeight: number;
  delta: number;
  status: "added" | "removed" | "increased" | "decreased";
}

export interface WeightDiffSummary {
  netuid: number;
  baselineBlock: number;
  currentBlock: number;
  blockDelta: number;
  addedCount: number;
  removedCount: number;
  changedCount: number;
  changes: WeightDiffEntry[];
}

export interface ReadinessCheckItem {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface SubnetReadinessScore {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  checks: ReadinessCheckItem[];
}

export interface SubnetComparisonRow {
  metric: string;
  category: "capacity" | "hyperparams" | "consensus" | "economics";
  valueA: string;
  valueB: string;
  differs: boolean;
}

export interface SubnetComparisonResult {
  netuidA: number;
  netuidB: number;
  readinessA: SubnetReadinessScore;
  readinessB: SubnetReadinessScore;
  rows: SubnetComparisonRow[];
}

export interface MetagraphSnapshot {
  netuid: number;
  blockNumber: number;
  fetchedAt: string;
  overview: SubnetOverview;
  neurons: NeuronInfo[];
  weights: ValidatorWeightRow[];
  weightAnalytics: WeightAnalytics;
  commitRevealQueue: CommitRevealEntry[];
  readiness: SubnetReadinessScore;
  alerts: DiagnosticAlert[];
}

export interface DecodedSubtensorError {
  name: string;
  pallet: string;
  severity: DiagnosticSeverity;
  summary: string;
  likelyCause: string;
  remediation: string;
  btcliCommand?: string;
}

export interface DecodedChainEvent {
  blockNumber: number;
  blockHash: string;
  index: number;
  section: string;
  method: string;
  status: "success" | "failed" | "info";
  summary: string;
  data: unknown;
  decodedError?: DecodedSubtensorError;
}

export interface BtcliCommandTemplate {
  id: string;
  category: "wallet" | "subnet" | "neuron" | "debug";
  title: string;
  description: string;
  command: string;
}

export interface WalletReadinessInfo {
  address: string;
  blockNumber: number;
  freeTao: number;
  reservedTao: number;
  totalTao: number;
  subnetBurnTao: number;
  subnetLockCostTao: number | null;
  canRegisterOnSubnet: boolean;
  canCreateSubnet: boolean | null;
  faucetUrl: string | null;
}

export interface ListSubnetsResult {
  total: number;
  offset: number;
  limit: number;
  blockNumber: number;
  subnets: SubnetSummary[];
}
