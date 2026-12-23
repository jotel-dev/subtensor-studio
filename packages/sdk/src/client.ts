import { ApiPromise, WsProvider } from "@polkadot/api";

interface CodecLike {
  toJSON(): unknown;
  toString(): string;
  toHuman?(): unknown;
}
import { TtlCache } from "./cache.js";
import { computeReadinessScore } from "./compare.js";
import { analyzeHyperparams, analyzeWeightsAndMetagraph } from "./diagnostics.js";
import { decodeSubtensorError, TESTNET_FAUCET_URL } from "./errors.js";
import {
  decodeBytesToString,
  decodeSubstrateIp,
  getBtcliNetworkFlag,
  raoToTao,
  resolveEndpoint,
  toNumberSafe,
  u16ToNormalized,
} from "./networks.js";
import type {
  ChainHealth,
  CommitRevealEntry,
  DecodedChainEvent,
  ListSubnetsResult,
  MetagraphSnapshot,
  NetworkPreset,
  NeuronInfo,
  SubnetHyperparams,
  SubnetIdentity,
  SubnetOverview,
  SubnetPoolMetrics,
  SubnetSummary,
  ValidatorWeightRow,
  WalletReadinessInfo,
} from "./types.js";

export interface SubtensorClientOptions {
  /** Network preset ("testnet" | "localnet" | "mainnet") or ws:// / wss:// URL */
  network?: string;
  /** Connection timeout in ms (default: 12000) */
  connectTimeoutMs?: number;
  /** Cache TTL for read queries in ms (default: 8000) */
  cacheTtlMs?: number;
}

type StorageEntryTuple = [{ args: CodecLike[] }, CodecLike];

// Helper to access dynamic subtensorModule storage safely across runtime spec versions
type DynamicStorage = Record<
  string,
  ((...args: unknown[]) => Promise<CodecLike>) & {
    entries: (...args: unknown[]) => Promise<StorageEntryTuple[]>;
  }
>;

function parseIdentity(raw: unknown): SubnetIdentity {
  if (!raw || typeof raw !== "object") {
    return { name: null, githubRepo: null, contact: null, url: null, description: null };
  }
  const obj = raw as Record<string, unknown>;
  return {
    name: decodeBytesToString(obj.subnetName ?? obj.subnet_name),
    githubRepo: decodeBytesToString(obj.githubRepo ?? obj.github_repo),
    contact: decodeBytesToString(obj.subnetContact ?? obj.subnet_contact),
    url: decodeBytesToString(obj.subnetUrl ?? obj.subnet_url),
    description: decodeBytesToString(obj.description),
  };
}

export class SubtensorClient {
  public readonly preset: NetworkPreset;
  public readonly endpoint: string;
  public readonly btcliFlag: string;

  private readonly connectTimeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly cache = new TtlCache();

  private apiPromise: Promise<ApiPromise> | null = null;
  private provider: WsProvider | null = null;

  constructor(options: SubtensorClientOptions = {}) {
    const resolved = resolveEndpoint(options.network ?? "testnet");
    this.preset = resolved.preset;
    this.endpoint = resolved.endpoint;
    this.btcliFlag = getBtcliNetworkFlag(this.preset, this.endpoint);
    this.connectTimeoutMs = options.connectTimeoutMs ?? 12_000;
    this.cacheTtlMs = options.cacheTtlMs ?? 8_000;
  }

  private async getApi(): Promise<ApiPromise> {
    if (this.apiPromise) {
      try {
        const existing = await this.apiPromise;
        if (existing.isConnected) return existing;
      } catch {
        this.apiPromise = null;
      }
    }

    const connect = async (): Promise<ApiPromise> => {
      const provider = new WsProvider(this.endpoint, 2500);
      this.provider = provider;

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          void provider.disconnect().catch(() => undefined);
          reject(
            new Error(
              `Timed out after ${this.connectTimeoutMs}ms connecting to ${this.endpoint}.` +
                (this.preset === "localnet"
                  ? " Is subtensor-localnet Docker container running on port 9944?"
                  : "")
            )
          );
        }, this.connectTimeoutMs);
      });

      const api = await Promise.race([
        ApiPromise.create({ provider, noInitWarn: true }),
        timeoutPromise,
      ]);
      await Promise.race([api.isReady, timeoutPromise]);
      return api;
    };

    this.apiPromise = connect().catch((err) => {
      this.apiPromise = null;
      throw err;
    });

    return this.apiPromise;
  }

  /**
   * Executes a Subtensor RPC operation with 1 transparent reconnect + retry
   * when serverless containers wake up with a closed upstream WebSocket (1000 Normal Closure).
   */
  private async withApi<T>(fn: (api: ApiPromise, sub: DynamicStorage) => Promise<T>): Promise<T> {
    try {
      const api = await this.getApi();
      return await fn(api, this.getSubtensorQuery(api));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/disconnected|not connected|1000|websocket|closed/i.test(msg)) {
        await this.disconnect();
        const api = await this.getApi();
        return await fn(api, this.getSubtensorQuery(api));
      }
      throw err;
    }
  }

  private getSubtensorQuery(api: ApiPromise): DynamicStorage {
    const mod = (api.query as unknown as Record<string, DynamicStorage>).subtensorModule;
    if (!mod) {
      throw new Error("Connected chain does not expose the subtensorModule pallet.");
    }
    return mod;
  }

  async getChainHealth(): Promise<ChainHealth> {
    return this.cache.getOrSet("health", Math.min(this.cacheTtlMs, 4000), async () => {
      const start = Date.now();
      return this.withApi(async (api, sub) => {
        const [chain, header, totalNetworks] = await Promise.all([
          api.rpc.system.chain(),
          api.rpc.chain.getHeader(),
          sub.totalNetworks ? sub.totalNetworks() : Promise.resolve(null),
        ]);

        return {
          endpoint: this.endpoint,
          preset: this.preset,
          chain: chain.toString(),
          specName: api.runtimeVersion.specName.toString(),
          specVersion: api.runtimeVersion.specVersion.toNumber(),
          blockNumber: header.number.toNumber(),
          blockHash: header.hash.toHex(),
          latencyMs: Date.now() - start,
          totalSubnets: totalNetworks ? toNumberSafe(totalNetworks.toJSON()) : 0,
          timestamp: new Date().toISOString(),
        };
      });
    });
  }

  async getActiveNetuids(): Promise<number[]> {
    return this.cache.getOrSet("active-netuids", 20_000, async () => {
      return this.withApi(async (_api, sub) => {
        if (!sub.networksAdded) return [];

        const entries = await sub.networksAdded.entries();
        return entries
          .filter(([, val]) => val.toJSON() === true)
          .map(([key]) => Number(key.args[0].toString()))
          .filter((n) => Number.isFinite(n))
          .sort((a, b) => a - b);
      });
    });
  }

  async listSubnets(options: {
    offset?: number;
    limit?: number;
    query?: string;
  } = {}): Promise<ListSubnetsResult> {
    const offset = Math.max(0, options.offset ?? 0);
    const limit = Math.min(50, Math.max(1, options.limit ?? 24));
    const query = (options.query ?? "").trim();

    return this.cache.getOrSet(`subnets:${offset}:${limit}:${query}`, this.cacheTtlMs, async () => {
      return this.withApi(async (api, sub) => {
        const [allNetuids, header] = await Promise.all([
          this.getActiveNetuids(),
          api.rpc.chain.getHeader(),
        ]);

      let filtered = allNetuids;
      if (query) {
        filtered = allNetuids.filter((n) => String(n).includes(query));
      }

      const pageNetuids = filtered.slice(offset, offset + limit);
      if (pageNetuids.length === 0) {
        return {
          total: filtered.length,
          offset,
          limit,
          blockNumber: header.number.toNumber(),
          subnets: [],
        };
      }

      // Batch all per-subnet queries in a single queryMulti RPC call
      const fields = [
        "subnetworkN",
        "maxAllowedUids",
        "tempo",
        "burn",
        "commitRevealWeightsEnabled",
        "networkRegistrationAllowed",
        "subnetTAO",
        "subnetOwner",
        "subnetIdentitiesV3",
      ] as const;

      const multiArgs: Array<[unknown, number]> = [];
      const availableFields = fields.filter((f) => typeof sub[f] === "function");

      for (const netuid of pageNetuids) {
        for (const f of availableFields) {
          multiArgs.push([sub[f], netuid]);
        }
      }

      const rawResults = (await api.queryMulti(
        multiArgs as Parameters<ApiPromise["queryMulti"]>[0]
      )) as unknown as CodecLike[];

      const subnets: SubnetSummary[] = pageNetuids.map((netuid, idx) => {
        const base = idx * availableFields.length;
        const map: Record<string, CodecLike> = {};
        availableFields.forEach((f, fIdx) => {
          map[f] = rawResults[base + fIdx];
        });

        const identity = map.subnetIdentitiesV3
          ? parseIdentity(map.subnetIdentitiesV3.toJSON())
          : { name: null, githubRepo: null, contact: null, url: null, description: null };

        return {
          netuid,
          name: identity.name || (netuid === 0 ? "Root Network" : `Subnet ${netuid}`),
          owner: map.subnetOwner ? map.subnetOwner.toString() : null,
          neuronCount: map.subnetworkN ? toNumberSafe(map.subnetworkN.toJSON()) : 0,
          maxAllowedUids: map.maxAllowedUids ? toNumberSafe(map.maxAllowedUids.toJSON()) : 0,
          tempo: map.tempo ? toNumberSafe(map.tempo.toJSON()) : 0,
          burnTao: map.burn ? raoToTao(map.burn.toJSON()) : 0,
          commitRevealEnabled: map.commitRevealWeightsEnabled
            ? Boolean(map.commitRevealWeightsEnabled.toJSON())
            : false,
          registrationAllowed: map.networkRegistrationAllowed
            ? Boolean(map.networkRegistrationAllowed.toJSON())
            : true,
          taoInPool: map.subnetTAO ? raoToTao(map.subnetTAO.toJSON()) : 0,
        };
      });

      return {
        total: filtered.length,
        offset,
        limit,
        blockNumber: header.number.toNumber(),
        subnets,
      };
      });
    });
  }

  async getSubnetOverview(netuid: number): Promise<SubnetOverview> {
    return this.cache.getOrSet(`overview:${netuid}`, this.cacheTtlMs, async () => {
      return this.withApi(async (api, sub) => {
      const header = await api.rpc.chain.getHeader();
      const blockNumber = header.number.toNumber();

      const queryIfExists = async (name: string, withNetuid = true): Promise<CodecLike | null> => {
        const fn = sub[name];
        if (typeof fn !== "function") return null;
        try {
          return withNetuid ? await fn(netuid) : await fn();
        } catch {
          return null;
        }
      };

      const [
        neuronCount,
        maxAllowedUids,
        maxAllowedValidators,
        tempo,
        blocksSinceLastStep,
        lastStep,
        burn,
        immunityPeriod,
        minAllowedWeights,
        maxWeightsLimit,
        weightsSetRateLimit,
        weightsVersionKey,
        commitRevealEnabled,
        commitRevealVersion,
        liquidAlphaOn,
        registrationAllowed,
        powRegistrationAllowed,
        owner,
        identityRaw,
        subnetTao,
        subnetAlphaIn,
        subnetAlphaOut,
      ] = await Promise.all([
        queryIfExists("subnetworkN"),
        queryIfExists("maxAllowedUids"),
        queryIfExists("maxAllowedValidators"),
        queryIfExists("tempo"),
        queryIfExists("blocksSinceLastStep"),
        sub.lastMechansimStepBlock
          ? sub.lastMechansimStepBlock(netuid)
          : queryIfExists("lastMechanismStepBlock"),
        queryIfExists("burn"),
        queryIfExists("immunityPeriod"),
        queryIfExists("minAllowedWeights"),
        queryIfExists("maxWeightsLimit"),
        queryIfExists("weightsSetRateLimit"),
        queryIfExists("weightsVersionKey"),
        queryIfExists("commitRevealWeightsEnabled"),
        queryIfExists("commitRevealWeightsVersion", false),
        queryIfExists("liquidAlphaOn"),
        queryIfExists("networkRegistrationAllowed"),
        queryIfExists("networkPowRegistrationAllowed"),
        queryIfExists("subnetOwner"),
        queryIfExists("subnetIdentitiesV3"),
        queryIfExists("subnetTAO"),
        queryIfExists("subnetAlphaIn"),
        queryIfExists("subnetAlphaOut"),
      ]);

      const tempoVal = tempo ? toNumberSafe(tempo.toJSON()) : 0;
      const lastStepVal = lastStep ? toNumberSafe(lastStep.toJSON()) : 0;
      const blocksSince =
        blocksSinceLastStep !== null
          ? toNumberSafe(blocksSinceLastStep.toJSON())
          : Math.max(0, blockNumber - lastStepVal);

      const effectiveTempo = tempoVal > 0 ? tempoVal + 1 : 0;
      const blocksUntilNextEpoch =
        effectiveTempo > 0 ? Math.max(0, effectiveTempo - blocksSince) : 0;
      const epochProgressPct =
        effectiveTempo > 0
          ? Math.min(100, Math.round((blocksSince / effectiveTempo) * 100))
          : 0;

      const hyperparams: SubnetHyperparams = {
        netuid,
        neuronCount: neuronCount ? toNumberSafe(neuronCount.toJSON()) : 0,
        maxAllowedUids: maxAllowedUids ? toNumberSafe(maxAllowedUids.toJSON()) : 0,
        maxAllowedValidators: maxAllowedValidators
          ? toNumberSafe(maxAllowedValidators.toJSON())
          : 0,
        tempo: tempoVal,
        blocksSinceLastStep: blocksSince,
        lastStepBlock: lastStepVal,
        blocksUntilNextEpoch,
        epochProgressPct,
        burnTao: burn ? raoToTao(burn.toJSON()) : 0,
        immunityPeriod: immunityPeriod ? toNumberSafe(immunityPeriod.toJSON()) : 0,
        minAllowedWeights: minAllowedWeights ? toNumberSafe(minAllowedWeights.toJSON()) : 0,
        maxWeightsLimit: maxWeightsLimit ? toNumberSafe(maxWeightsLimit.toJSON()) : 65535,
        weightsSetRateLimit: weightsSetRateLimit
          ? toNumberSafe(weightsSetRateLimit.toJSON())
          : 0,
        weightsVersionKey: weightsVersionKey ? toNumberSafe(weightsVersionKey.toJSON()) : 0,
        commitRevealEnabled: commitRevealEnabled ? Boolean(commitRevealEnabled.toJSON()) : false,
        commitRevealVersion: commitRevealVersion
          ? toNumberSafe(commitRevealVersion.toJSON())
          : 0,
        liquidAlphaEnabled: liquidAlphaOn ? Boolean(liquidAlphaOn.toJSON()) : false,
        registrationAllowed: registrationAllowed
          ? Boolean(registrationAllowed.toJSON())
          : true,
        powRegistrationAllowed: powRegistrationAllowed
          ? Boolean(powRegistrationAllowed.toJSON())
          : false,
        owner: owner ? owner.toString() : null,
      };

      const taoInPool = subnetTao ? raoToTao(subnetTao.toJSON()) : 0;
      const alphaInPool = subnetAlphaIn ? raoToTao(subnetAlphaIn.toJSON()) : 0;
      const alphaOut = subnetAlphaOut ? raoToTao(subnetAlphaOut.toJSON()) : 0;
      const pool: SubnetPoolMetrics = {
        taoInPool,
        alphaInPool,
        alphaOut,
        alphaPriceTao: alphaInPool > 0 ? taoInPool / alphaInPool : null,
      };

      const identity = identityRaw ? parseIdentity(identityRaw.toJSON()) : parseIdentity(null);
      const alerts = analyzeHyperparams(hyperparams, this.btcliFlag);

      return {
        netuid,
        blockNumber,
        identity,
        hyperparams,
        pool,
        alerts,
      };
      });
    });
  }

  async getMetagraph(
    netuid: number,
    options: { includeColdkeysAndAxons?: boolean } = {}
  ): Promise<MetagraphSnapshot> {
    const includeDetails = options.includeColdkeysAndAxons ?? true;

    return this.cache.getOrSet(
      `metagraph:${netuid}:${includeDetails}`,
      this.cacheTtlMs,
      async () => {
        return this.withApi(async (api, sub) => {

        const [
          overview,
          activeRaw,
          consensusRaw,
          incentiveRaw,
          dividendsRaw,
          emissionRaw,
          vtrustRaw,
          vpermitRaw,
          lastUpdateRaw,
          keysEntries,
          weightEntries,
          timelockedEntries,
          legacyCommitEntries,
        ] = await Promise.all([
          this.getSubnetOverview(netuid),
          sub.active?.(netuid) ?? Promise.resolve(null),
          sub.consensus?.(netuid) ?? Promise.resolve(null),
          sub.incentive?.(netuid) ?? Promise.resolve(null),
          sub.dividends?.(netuid) ?? Promise.resolve(null),
          sub.emission?.(netuid) ?? Promise.resolve(null),
          sub.validatorTrust?.(netuid) ?? Promise.resolve(null),
          sub.validatorPermit?.(netuid) ?? Promise.resolve(null),
          sub.lastUpdate?.(netuid) ?? Promise.resolve(null),
          sub.keys ? sub.keys.entries(netuid) : Promise.resolve([] as StorageEntryTuple[]),
          sub.weights ? sub.weights.entries(netuid) : Promise.resolve([] as StorageEntryTuple[]),
          sub.timelockedWeightCommits
            ? sub.timelockedWeightCommits
                .entries(netuid)
                .catch(() => [] as StorageEntryTuple[])
            : Promise.resolve([] as StorageEntryTuple[]),
          sub.weightCommits
            ? sub.weightCommits.entries(netuid).catch(() => [] as StorageEntryTuple[])
            : Promise.resolve([] as StorageEntryTuple[]),
        ]);

        const blockNumber = overview.blockNumber;
        const activeArr = (activeRaw?.toJSON() as boolean[] | undefined) ?? [];
        const consensusArr = (consensusRaw?.toJSON() as unknown[] | undefined) ?? [];
        const incentiveArr = (incentiveRaw?.toJSON() as unknown[] | undefined) ?? [];
        const dividendsArr = (dividendsRaw?.toJSON() as unknown[] | undefined) ?? [];
        const emissionArr = (emissionRaw?.toJSON() as unknown[] | undefined) ?? [];
        const vtrustArr = (vtrustRaw?.toJSON() as unknown[] | undefined) ?? [];
        const vpermitArr = (vpermitRaw?.toJSON() as boolean[] | undefined) ?? [];
        const lastUpdateArr = (lastUpdateRaw?.toJSON() as unknown[] | undefined) ?? [];

        // Map UID -> hotkey
        const uidToHotkey = new Map<number, string>();
        for (const [storageKey, val] of keysEntries) {
          const uid = Number(storageKey.args[1]?.toString() ?? storageKey.args[0]?.toString());
          if (Number.isFinite(uid)) {
            uidToHotkey.set(uid, val.toString());
          }
        }

        const count = Math.max(overview.hyperparams.neuronCount, uidToHotkey.size, activeArr.length);
        const uids = Array.from({ length: count }, (_, i) => i);

        // Batch totalHotkeyAlpha (+ optionally owner coldkey & axon) via queryMulti
        const stakeByUid = new Map<number, number>();
        const coldkeyByUid = new Map<number, string | null>();
        const axonByUid = new Map<number, { ip: string | null; port: number | null }>();

        const validPairs = uids
          .map((uid) => ({ uid, hotkey: uidToHotkey.get(uid) }))
          .filter((p): p is { uid: number; hotkey: string } => Boolean(p.hotkey));

        // Chunk queryMulti in batches of 128 to keep WebSocket payload sizes lean
        const CHUNK = 128;
        for (let i = 0; i < validPairs.length; i += CHUNK) {
          const slice = validPairs.slice(i, i + CHUNK);
          const calls: Array<[unknown, unknown]> = [];
          const hasAlpha = typeof sub.totalHotkeyAlpha === "function";
          const hasOwner = includeDetails && typeof sub.owner === "function";
          const hasAxons = includeDetails && typeof sub.axons === "function";

          for (const item of slice) {
            if (hasAlpha) calls.push([sub.totalHotkeyAlpha, [item.hotkey, netuid]]);
            if (hasOwner) calls.push([sub.owner, item.hotkey]);
            if (hasAxons) calls.push([sub.axons, [netuid, item.hotkey]]);
          }

          if (calls.length === 0) continue;
          const stride = (hasAlpha ? 1 : 0) + (hasOwner ? 1 : 0) + (hasAxons ? 1 : 0);
          const res = (await api.queryMulti(
            calls as Parameters<ApiPromise["queryMulti"]>[0]
          )) as unknown as CodecLike[];

          slice.forEach((item, idx) => {
            let offset = idx * stride;
            if (hasAlpha) {
              stakeByUid.set(item.uid, raoToTao(res[offset].toJSON()));
              offset += 1;
            }
            if (hasOwner) {
              coldkeyByUid.set(item.uid, res[offset].toString() || null);
              offset += 1;
            }
            if (hasAxons) {
              const axonJson = res[offset].toJSON() as Record<string, unknown> | null;
              if (axonJson && typeof axonJson === "object") {
                const port = toNumberSafe(axonJson.port);
                const ip = decodeSubstrateIp(axonJson.ip, toNumberSafe(axonJson.ipType));
                axonByUid.set(item.uid, { ip, port: port > 0 ? port : null });
              }
            }
          });
        }

        const neurons: NeuronInfo[] = uids.map((uid) => {
          const validatorPermit = Boolean(vpermitArr[uid]);
          const lastUpdate = toNumberSafe(lastUpdateArr[uid]);
          const axon = axonByUid.get(uid);
          return {
            uid,
            hotkey: uidToHotkey.get(uid) ?? "",
            coldkey: coldkeyByUid.get(uid) ?? null,
            role: validatorPermit ? "validator" : "miner",
            active: Boolean(activeArr[uid]),
            validatorPermit,
            stakeAlpha: stakeByUid.get(uid) ?? 0,
            consensus: u16ToNormalized(consensusArr[uid]),
            incentive: u16ToNormalized(incentiveArr[uid]),
            dividends: u16ToNormalized(dividendsArr[uid]),
            validatorTrust: u16ToNormalized(vtrustArr[uid]),
            emissionTao: raoToTao(emissionArr[uid]),
            lastUpdate,
            blocksSinceUpdate: lastUpdate > 0 ? Math.max(0, blockNumber - lastUpdate) : blockNumber,
            axonIp: axon?.ip ?? null,
            axonPort: axon?.port ?? null,
          };
        });

        const weights: ValidatorWeightRow[] = weightEntries
          .map(([storageKey, val]: StorageEntryTuple): ValidatorWeightRow => {
            const validatorUid = Number(
              storageKey.args[1]?.toString() ?? storageKey.args[0]?.toString()
            );
            const rawPairs = (val.toJSON() as Array<[number, number]> | null) ?? [];
            const totalRawWeight = rawPairs.reduce((sum, [, w]) => sum + toNumberSafe(w), 0);

            const targets = rawPairs
              .map(([targetUid, rawWeight]) => {
                const w = toNumberSafe(rawWeight);
                return {
                  targetUid: toNumberSafe(targetUid),
                  rawWeight: w,
                  normalizedWeight: totalRawWeight > 0 ? w / totalRawWeight : 0,
                };
              })
              .sort((a, b) => b.normalizedWeight - a.normalizedWeight);

            const selfEntry = targets.find((t) => t.targetUid === validatorUid);

            return {
              validatorUid,
              validatorHotkey: uidToHotkey.get(validatorUid) ?? null,
              stakeAlpha: stakeByUid.get(validatorUid) ?? 0,
              totalRawWeight,
              targetCount: targets.length,
              selfWeightRatio: selfEntry?.normalizedWeight ?? 0,
              targets,
            };
          })
          .filter((row: ValidatorWeightRow) => Number.isFinite(row.validatorUid) && row.targets.length > 0)
          .sort((a: ValidatorWeightRow, b: ValidatorWeightRow) => b.stakeAlpha - a.stakeAlpha);

        const commitRevealQueue: CommitRevealEntry[] = [];
        for (const [storageKey, val] of timelockedEntries) {
          const epochStr = storageKey.args[1]?.toString() ?? "?";
          const items = val.toJSON();
          if (Array.isArray(items)) {
            for (const entry of items) {
              if (Array.isArray(entry)) {
                const hotkey = String(entry[0] ?? "");
                const commitBlock = toNumberSafe(entry[1]) || null;
                const payload = String(entry[2] ?? "");
                commitRevealQueue.push({
                  scheme: "timelocked",
                  hotkey,
                  epochOrWindow: `Epoch ${epochStr}`,
                  commitBlock,
                  payloadPreview: payload.length > 26 ? `${payload.slice(0, 26)}…` : payload,
                });
              }
            }
          }
        }
        for (const [storageKey, val] of legacyCommitEntries) {
          const hotkey = storageKey.args[1]?.toString() ?? "";
          const items = val.toJSON();
          if (Array.isArray(items)) {
            for (const entry of items) {
              if (Array.isArray(entry)) {
                const hash = String(entry[0] ?? "");
                const firstBlk = toNumberSafe(entry[1]);
                const lastBlk = toNumberSafe(entry[2]);
                commitRevealQueue.push({
                  scheme: "legacy-commit",
                  hotkey,
                  epochOrWindow: `Blocks ${firstBlk}–${lastBlk}`,
                  commitBlock: firstBlk || null,
                  payloadPreview: hash.length > 26 ? `${hash.slice(0, 26)}…` : hash,
                });
              }
            }
          }
        }

        const { analytics, alerts: weightAlerts } = analyzeWeightsAndMetagraph({
          neurons,
          weights,
          hyperparams: overview.hyperparams,
          btcliFlag: this.btcliFlag,
        });

        const allAlerts = [...overview.alerts, ...weightAlerts];
        const readiness = computeReadinessScore({
          hyperparams: overview.hyperparams,
          analytics,
          alerts: allAlerts,
          commitRevealQueueCount: commitRevealQueue.length,
        });

        return {
          netuid,
          blockNumber,
          fetchedAt: new Date().toISOString(),
          overview,
          neurons,
          weights,
          weightAnalytics: analytics,
          commitRevealQueue,
          readiness,
          alerts: allAlerts,
        };
        });
      }
    );
  }

  async getRecentEvents(options: {
    blocksBack?: number;
    netuid?: number;
  } = {}): Promise<DecodedChainEvent[]> {
    const blocksBack = Math.min(8, Math.max(1, options.blocksBack ?? 4));
    const netuid = options.netuid ?? 1;

    return this.cache.getOrSet(`events:${blocksBack}:${netuid}`, 4000, async () => {
      return this.withApi(async (api) => {
      const latestHeader = await api.rpc.chain.getHeader();
      const latestNum = latestHeader.number.toNumber();

      const blockNums = Array.from(
        { length: blocksBack },
        (_, i) => Math.max(0, latestNum - i)
      );

      const hashes = await Promise.all(
        blockNums.map((num) => api.rpc.chain.getBlockHash(num))
      );

      const decodedEvents: DecodedChainEvent[] = [];

      await Promise.all(
        hashes.map(async (hash, idx) => {
          const blockNumber = blockNums[idx];
          const blockHash = hash.toHex();
          const apiAt = await api.at(hash);
          const records = (await apiAt.query.system.events()) as unknown as Array<{
            event: { section: string; method: string; data: CodecLike[] & { toJSON: () => unknown } };
          }>;

          records.forEach((record, eventIdx) => {
            const { section, method, data } = record.event;
            const isSubtensor = section.toLowerCase() === "subtensormodule";
            const isFailure = section === "system" && method === "ExtrinsicFailed";

            if (!isSubtensor && !isFailure) return;

            let status: "success" | "failed" | "info" = isSubtensor ? "success" : "failed";
            let decodedError = undefined;
            let summary = `${section}.${method}`;

            if (isFailure) {
              const dispatchError = data[0] as unknown as {
                isModule?: boolean;
                asModule?: Parameters<typeof api.registry.findMetaError>[0];
                toString: () => string;
              };
              if (dispatchError?.isModule && dispatchError.asModule) {
                const meta = api.registry.findMetaError(dispatchError.asModule);
                decodedError = decodeSubtensorError(meta.name, meta.section, {
                  netuid,
                  btcliFlag: this.btcliFlag,
                });
                summary = `${meta.section}.${meta.name}: ${decodedError.summary}`;
              } else {
                summary = `ExtrinsicFailed: ${dispatchError?.toString() ?? "Unknown error"}`;
              }
            } else {
              status = "info";
              const jsonData = data.toJSON();
              const preview = Array.isArray(jsonData)
                ? jsonData.slice(0, 3).map((v) => String(v)).join(", ")
                : "";
              summary = preview ? `${method}(${preview})` : method;
            }

            decodedEvents.push({
              blockNumber,
              blockHash,
              index: eventIdx,
              section,
              method,
              status,
              summary,
              data: data.toJSON(),
              decodedError,
            });
          });
        })
      );

      return decodedEvents.sort((a, b) =>
        b.blockNumber !== a.blockNumber ? b.blockNumber - a.blockNumber : b.index - a.index
      );
      });
    });
  }

  async getWalletReadiness(address: string, netuid = 1): Promise<WalletReadinessInfo> {
    const cleanAddress = address.trim();
    if (!cleanAddress || cleanAddress.length < 32) {
      throw new Error("Please enter a valid Bittensor SS58 coldkey or hotkey address.");
    }

    return this.cache.getOrSet(`wallet:${cleanAddress}:${netuid}`, 4000, async () => {
      return this.withApi(async (api, sub) => {
        const [header, accountRaw, burnRaw, lockCostRaw] = await Promise.all([
          api.rpc.chain.getHeader(),
          api.query.system.account(cleanAddress),
          typeof sub.burn === "function" ? sub.burn(netuid).catch(() => null) : Promise.resolve(null),
          typeof sub.networkLastLockCost === "function"
            ? sub.networkLastLockCost().catch(() => null)
            : Promise.resolve(null),
        ]);

        const acctJson = (accountRaw.toJSON() as {
          data?: { free?: unknown; reserved?: unknown };
        }) ?? {};
        const freeTao = raoToTao(acctJson.data?.free ?? 0);
        const reservedTao = raoToTao(acctJson.data?.reserved ?? 0);
        const totalTao = freeTao + reservedTao;
        const subnetBurnTao = burnRaw ? raoToTao(burnRaw.toJSON()) : 0;
        const subnetLockCostTao = lockCostRaw ? raoToTao(lockCostRaw.toJSON()) : null;

        return {
          address: cleanAddress,
          blockNumber: header.number.toNumber(),
          freeTao,
          reservedTao,
          totalTao,
          subnetBurnTao,
          subnetLockCostTao,
          canRegisterOnSubnet: freeTao >= subnetBurnTao,
          canCreateSubnet: subnetLockCostTao !== null ? freeTao >= subnetLockCostTao : null,
          faucetUrl: this.preset === "testnet" ? TESTNET_FAUCET_URL : null,
        };
      });
    });
  }

  clearCache(): void {
    this.cache.clear();
  }

  async disconnect(): Promise<void> {
    if (this.apiPromise) {
      try {
        const api = await this.apiPromise;
        await api.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.apiPromise = null;
    }
    if (this.provider) {
      await this.provider.disconnect().catch(() => undefined);
      this.provider = null;
    }
  }
}

export function createSubtensorClient(options?: SubtensorClientOptions): SubtensorClient {
  return new SubtensorClient(options);
}

// Global singleton pool for server-side frameworks (Next.js API routes / RSC)
const globalClients = new Map<string, SubtensorClient>();

export function getSharedSubtensorClient(network?: string): SubtensorClient {
  const { endpoint } = resolveEndpoint(network ?? "testnet");
  let client = globalClients.get(endpoint);
  if (!client) {
    client = new SubtensorClient({ network: endpoint });
    globalClients.set(endpoint, client);
  }
  return client;
}
