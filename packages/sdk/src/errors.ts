import type { BtcliCommandTemplate, DecodedSubtensorError } from "./types.js";

export const TESTNET_FAUCET_URL = "https://taoswap.org/testnet-faucet";

interface ErrorCatalogEntry {
  severity: "info" | "warning" | "critical";
  summary: string;
  likelyCause: string;
  remediation: string;
  btcliTemplate?: (ctx: { netuid: number; flag: string }) => string;
}

const SUBTENSOR_ERROR_CATALOG: Record<string, ErrorCatalogEntry> = {
  SettingWeightsTooFast: {
    severity: "warning",
    summary: "Validator attempted to set weights before the rate limit window elapsed.",
    likelyCause: "Blocks elapsed since your hotkey's last weight update are fewer than weightsSetRateLimit.",
    remediation: "Wait until current_block - last_update >= weightsSetRateLimit, or check the subnet's rate limit.",
    btcliTemplate: ({ netuid, flag }) => `btcli subnet hyperparameters --netuid ${netuid} ${flag}`,
  },
  NeuronNoValidatorPermit: {
    severity: "critical",
    summary: "Hotkey does not hold a validator permit on this subnet.",
    likelyCause: "Validator stake is below the top maxAllowedValidators cutoff on this subnet.",
    remediation: "Stake more TAO/alpha to this hotkey or verify maxAllowedValidators and stake rankings.",
    btcliTemplate: ({ netuid, flag }) => `btcli subnet metagraph --netuid ${netuid} ${flag}`,
  },
  NotEnoughStakeToSetWeights: {
    severity: "critical",
    summary: "Hotkey stake is below the minimum stake threshold required to set weights.",
    likelyCause: "Insufficient stake delegated to your validator hotkey on this subnet.",
    remediation: "Add stake to your validator hotkey before calling set_weights or commit_weights.",
    btcliTemplate: ({ netuid, flag }) =>
      `btcli stake add --netuid ${netuid} --wallet.name validator --wallet.hotkey default ${flag}`,
  },
  WeightVecLengthIsLow: {
    severity: "warning",
    summary: "Submitted weight vector has fewer entries than minAllowedWeights.",
    likelyCause: "Your validator scored fewer UIDs than the subnet hyperparameter minAllowedWeights requires.",
    remediation: "Score at least minAllowedWeights distinct valid UIDs (or lower minAllowedWeights if you own the subnet).",
    btcliTemplate: ({ netuid, flag }) => `btcli subnet hyperparameters --netuid ${netuid} ${flag}`,
  },
  WeightVecNotEqualSize: {
    severity: "warning",
    summary: "The uids[] and weights[] arrays have mismatched lengths.",
    likelyCause: "Bug in validator weight serialization before calling subtensor.set_weights().",
    remediation: "Assert len(uids) == len(weights) and verify non-empty vectors before submitting extrinsics.",
  },
  MaxWeightExceeded: {
    severity: "warning",
    summary: "One or more normalized u16 weights exceed maxWeightsLimit.",
    likelyCause: "Weight vector was not normalized/clipped against maxWeightsLimit (e.g., single UID assigned 65535 when limit is lower).",
    remediation: "Use bittensor.utils.weight_utils.process_weights_for_netuid() to clip and normalize u16 weights.",
  },
  IncorrectWeightVersionKey: {
    severity: "warning",
    summary: "Submitted version_key does not match the subnet's required weightsVersionKey.",
    likelyCause: "Your validator is running an outdated version_key compared to on-chain weightsVersionKey.",
    remediation: "Update your validator spec_version / version_key to >= on-chain weightsVersionKey.",
    btcliTemplate: ({ netuid, flag }) => `btcli subnet hyperparameters --netuid ${netuid} ${flag}`,
  },
  DuplicateUids: {
    severity: "warning",
    summary: "The weight submission contains duplicate UIDs.",
    likelyCause: "UID deduplication failed in validator scoring aggregation.",
    remediation: "Deduplicate UIDs and sum or average their scores prior to calling set_weights.",
  },
  UidVecContainInvalidOne: {
    severity: "warning",
    summary: "Weight vector references a UID >= subnetworkN.",
    likelyCause: "Local metagraph cache is stale after subnet pruning or deregistration.",
    remediation: "Call metagraph.sync() before computing weights and filter UIDs to [0, subnetworkN - 1].",
  },
  HotKeyNotRegisteredInSubNet: {
    severity: "critical",
    summary: "The hotkey is not registered on the target subnet.",
    likelyCause: "Hotkey was never registered or was deregistered/pruned after its immunity period expired.",
    remediation: "Re-register the hotkey on the target netuid via burn or PoW registration.",
    btcliTemplate: ({ netuid, flag }) =>
      `btcli subnet register --netuid ${netuid} --wallet.name miner --wallet.hotkey default ${flag}`,
  },
  HotKeyAlreadyRegisteredInSubNet: {
    severity: "info",
    summary: "This hotkey is already registered on the subnet.",
    likelyCause: "Duplicate registration attempt.",
    remediation: "Skip registration and inspect your assigned UID in the Metagraph Inspector.",
    btcliTemplate: ({ netuid, flag }) => `btcli subnet metagraph --netuid ${netuid} ${flag}`,
  },
  SubNetRegistrationDisabled: {
    severity: "critical",
    summary: "Registrations are currently disabled on this subnet.",
    likelyCause: "Subnet owner set networkRegistrationAllowed = false.",
    remediation: "Contact the subnet owner or enable registration if you own the subnet on localnet/testnet.",
    btcliTemplate: ({ netuid, flag }) =>
      `btcli sudo set --netuid ${netuid} --param registration_allowed --value true ${flag}`,
  },
  TooManyRegistrationsThisBlock: {
    severity: "warning",
    summary: "Subnet hit maxRegistrationsPerBlock for the current block.",
    likelyCause: "High registration contention in the current block.",
    remediation: "Retry registration on the next block with exponential backoff.",
  },
  TooManyRegistrationsThisInterval: {
    severity: "warning",
    summary: "Subnet reached its registration cap for the current difficulty adjustment interval.",
    likelyCause: "Burst of recent registrations exceeded targetRegistrationsPerInterval * 3.",
    remediation: "Wait for the next adjustment interval or test on localnet.",
  },
  NotEnoughBalanceToStake: {
    severity: "critical",
    summary: "Coldkey balance is too low to cover the requested stake + transaction fees.",
    likelyCause: "Wallet lacks sufficient TAO/test TAO.",
    remediation:
      "Check wallet balance and request 1 tTAO every 5 minutes from the official TaoSwap Testnet Faucet (https://taoswap.org/testnet-faucet) or via btcli.",
    btcliTemplate: ({ flag }) => `btcli wallet faucet --wallet.name owner ${flag}`,
  },
  NonAssociatedColdKey: {
    severity: "critical",
    summary: "The signing coldkey does not own the specified hotkey.",
    likelyCause: "Wrong --wallet.name / --wallet.hotkey pair selected.",
    remediation: "Verify wallet ownership with btcli wallet list.",
    btcliTemplate: () => `btcli wallet list`,
  },
  InvalidIpAddress: {
    severity: "warning",
    summary: "Axon IP address rejected by Subtensor.",
    likelyCause: "Private/loopback IP (127.0.0.1) or malformed address submitted to public network.",
    remediation: "Pass a routable public IP via --axon.external_ip when serving on Testnet/Mainnet.",
  },
  InvalidPort: {
    severity: "warning",
    summary: "Axon port is invalid (must be 1–65535).",
    likelyCause: "Port 0 or out-of-range port passed to serve_axon.",
    remediation: "Set a valid TCP port (e.g., --axon.port 8091) and ensure firewall ingress is open.",
  },
  ServingRateLimitExceeded: {
    severity: "warning",
    summary: "Axon serve metadata updated too frequently.",
    likelyCause: "Miner restarted repeatedly and called serve_axon within the serving rate limit.",
    remediation: "Wait a few blocks before restarting the miner or skip serve_axon if IP/port did not change.",
  },
  CommittingWeightsTooFast: {
    severity: "warning",
    summary: "Commit-reveal weight commit submitted too quickly.",
    likelyCause: "Commit submitted within weightsSetRateLimit blocks of previous commit.",
    remediation: "Pace validator commit loop to match the subnet tempo and weightsSetRateLimit.",
  },
  CommitRevealDisabled: {
    severity: "info",
    summary: "Commit-reveal weights are disabled on this subnet.",
    likelyCause: "Validator called commit_weights on a subnet expecting plain set_weights.",
    remediation: "Use standard set_weights or enable commit_reveal_weights_enabled as the subnet owner.",
  },
  CommitRevealEnabled: {
    severity: "warning",
    summary: "Plain set_weights rejected because Commit-Reveal is enabled on this subnet.",
    likelyCause: "Validator attempted direct set_weights while commitRevealWeightsEnabled = true.",
    remediation: "Switch validator to commit_weights / reveal_weights (CRv3/timelocked) or disable commit-reveal on localnet.",
  },
};

export function decodeSubtensorError(
  errorName: string,
  pallet = "subtensorModule",
  context: { netuid?: number; btcliFlag?: string } = {}
): DecodedSubtensorError {
  const netuid = context.netuid ?? 1;
  const flag = context.btcliFlag ?? "--subtensor.network test";
  const match = SUBTENSOR_ERROR_CATALOG[errorName];

  if (match) {
    return {
      name: errorName,
      pallet,
      severity: match.severity,
      summary: match.summary,
      likelyCause: match.likelyCause,
      remediation: match.remediation,
      btcliCommand: match.btcliTemplate?.({ netuid, flag }),
    };
  }

  return {
    name: errorName,
    pallet,
    severity: "warning",
    summary: `Runtime error ${pallet}.${errorName} occurred during extrinsic execution.`,
    likelyCause: "Constraint or state validation failed on-chain.",
    remediation: `Inspect pallet documentation for ${pallet}.${errorName} and verify wallet permissions, stake, and subnet hyperparameters.`,
    btcliCommand: `btcli subnet hyperparameters --netuid ${netuid} ${flag}`,
  };
}

export function listKnownSubtensorErrors(): string[] {
  return Object.keys(SUBTENSOR_ERROR_CATALOG);
}

export function buildBtcliCommands(params: {
  netuid: number;
  btcliFlag: string;
  walletName?: string;
  hotkeyName?: string;
}): BtcliCommandTemplate[] {
  const wallet = params.walletName || "owner";
  const hotkey = params.hotkeyName || "default";
  const { netuid, btcliFlag } = params;

  return [
    {
      id: "localnet-docker",
      category: "debug",
      title: "Start Localnet (0.25s blocks)",
      description: "Launch an isolated Subtensor local chain with Docker for rapid testing.",
      command:
        "docker run --rm --name local_chain -p 9944:9944 -p 9945:9945 ghcr.io/raofoundation/subtensor-localnet:devnet",
    },
    {
      id: "wallet-faucet",
      category: "wallet",
      title: "Request Testnet TAO Faucet (CLI / TaoSwap)",
      description:
        "Fund your wallet via CLI or drip 1 tTAO every 5 min at https://taoswap.org/testnet-faucet.",
      command: `btcli wallet faucet --wallet.name ${wallet} ${btcliFlag}`,
    },
    {
      id: "wallet-balance",
      category: "wallet",
      title: "Check Wallet Balance",
      description: "Inspect free, staked, and total TAO balance for your coldkey.",
      command: `btcli wallet balance --wallet.name ${wallet} ${btcliFlag}`,
    },
    {
      id: "subnet-create",
      category: "subnet",
      title: "Create New Subnet",
      description: "Register a brand new subnet and obtain your assigned NetUID.",
      command: `btcli subnet create --wallet.name ${wallet} ${btcliFlag}`,
    },
    {
      id: "subnet-hyperparams",
      category: "subnet",
      title: "Inspect Subnet Hyperparameters",
      description: "Print all on-chain hyperparameters for the selected NetUID.",
      command: `btcli subnet hyperparameters --netuid ${netuid} ${btcliFlag}`,
    },
    {
      id: "neuron-register",
      category: "neuron",
      title: "Register Miner / Validator",
      description: "Register your hotkey on this subnet via burn registration.",
      command: `btcli subnet register --netuid ${netuid} --wallet.name ${wallet} --wallet.hotkey ${hotkey} ${btcliFlag}`,
    },
    {
      id: "stake-add",
      category: "neuron",
      title: "Stake to Validator Hotkey",
      description: "Delegate TAO to gain validator permit and weight-setting power.",
      command: `btcli stake add --netuid ${netuid} --wallet.name ${wallet} --wallet.hotkey ${hotkey} ${btcliFlag}`,
    },
    {
      id: "subnet-metagraph",
      category: "debug",
      title: "Inspect CLI Metagraph",
      description: "Cross-check Studio metrics against btcli metagraph output.",
      command: `btcli subnet metagraph --netuid ${netuid} ${btcliFlag}`,
    },
  ];
}
