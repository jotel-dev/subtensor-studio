import type { NetworkDefinition, NetworkPreset } from "./types.js";

export const NETWORK_PRESETS: Record<Exclude<NetworkPreset, "custom">, NetworkDefinition> = {
  testnet: {
    preset: "testnet",
    label: "Finney Testnet",
    endpoint: "wss://test.finney.opentensor.ai:443",
    description: "Official public Bittensor Testnet for staging subnets and testing with test TAO.",
    btcliFlag: "--subtensor.network test",
  },
  localnet: {
    preset: "localnet",
    label: "Subtensor Localnet",
    endpoint: "ws://127.0.0.1:9944",
    description: "Local Docker subtensor-localnet (0.25s blocks, sudo access, no faucet limits).",
    btcliFlag: "--subtensor.chain_endpoint ws://127.0.0.1:9944",
  },
  mainnet: {
    preset: "mainnet",
    label: "Finney Mainnet",
    endpoint: "wss://entrypoint-finney.opentensor.ai:443",
    description: "Live Bittensor Mainnet (read-only inspection recommended).",
    btcliFlag: "--subtensor.network finney",
  },
};

export const RAO_PER_TAO = 1_000_000_000;
export const U16_MAX = 65_535;

export function resolveEndpoint(input?: string): { preset: NetworkPreset; endpoint: string } {
  const trimmed = (input ?? "testnet").trim();
  if (trimmed === "testnet" || trimmed === "localnet" || trimmed === "mainnet") {
    return { preset: trimmed, endpoint: NETWORK_PRESETS[trimmed].endpoint };
  }
  if (!/^wss?:\/\/.+/i.test(trimmed)) {
    throw new Error(
      `Invalid Subtensor RPC endpoint "${trimmed}". Expected "testnet", "localnet", "mainnet", or a ws:// / wss:// URL.`
    );
  }
  const matched = Object.values(NETWORK_PRESETS).find(
    (def) => def.endpoint.toLowerCase() === trimmed.toLowerCase()
  );
  return {
    preset: matched ? matched.preset : "custom",
    endpoint: trimmed,
  };
}

export function getBtcliNetworkFlag(preset: NetworkPreset, endpoint: string): string {
  if (preset !== "custom") {
    return NETWORK_PRESETS[preset].btcliFlag;
  }
  return `--subtensor.chain_endpoint ${endpoint}`;
}

/**
 * Safely converts Substrate JSON values (numbers, decimal strings, hex strings, or bigint)
 * into a bigint without precision loss.
 */
export function toBigIntSafe(value: unknown): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    return BigInt(Math.trunc(value));
  }
  if (typeof value === "string") {
    const clean = value.replace(/,/g, "").trim();
    if (!clean) return 0n;
    if (/^0x[0-9a-f]+$/i.test(clean) || /^-?\d+$/.test(clean)) {
      return BigInt(clean);
    }
  }
  return 0n;
}

export function toNumberSafe(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string") {
    const clean = value.replace(/,/g, "").trim();
    if (/^0x[0-9a-f]+$/i.test(clean)) {
      return Number(BigInt(clean));
    }
    const parsed = Number(clean);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function raoToTao(rao: unknown): number {
  const bi = toBigIntSafe(rao);
  const whole = bi / BigInt(RAO_PER_TAO);
  const frac = bi % BigInt(RAO_PER_TAO);
  return Number(whole) + Number(frac) / RAO_PER_TAO;
}

export function u16ToNormalized(val: unknown): number {
  const num = toNumberSafe(val);
  if (num <= 0) return 0;
  return Math.min(1, num / U16_MAX);
}

export function formatShortAddress(address: string | null | undefined, head = 6, tail = 6): string {
  if (!address) return "—";
  if (address.length <= head + tail + 3) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function decodeSubstrateIp(ipRaw: unknown, ipType?: number): string | null {
  const bi = toBigIntSafe(ipRaw);
  if (bi === 0n) return null;
  if (ipType === 4 || bi <= 0xffffffffn) {
    const n = Number(bi);
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }
  return `0x${bi.toString(16)}`;
}

export function decodeBytesToString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^0x[0-9a-f]+$/i.test(trimmed)) {
      const hex = trimmed.slice(2);
      if (hex.length % 2 !== 0) return trimmed;
      const bytes = new Uint8Array(hex.length / 2);
      for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
      }
      const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/\0/g, "").trim();
      return decoded || null;
    }
    return trimmed;
  }
  return null;
}
