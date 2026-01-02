import { PublicKey } from '@solana/web3.js';
import type { Finality, VersionedTransactionResponse } from '@solana/web3.js';

import { KremetoriumError } from '../errors/KremetoriumError.js';
import { absBigInt } from '../utils/math.js';
import { assertSignatureBase58, parsePublicKey } from '../utils/validation.js';
import type { RpcProvider } from '../client/RpcProvider.js';

import type {
  AccountLamportDelta,
  LiquidityReadConfig,
  ProgramLiquidityFlow,
  TokenBalanceDelta
} from './LiquidityTypes.js';

type LiquidityReaderDefaults = {
  defaultCommitment?: Finality;
  maxSupportedTransactionVersion: number;
};

type TxWithMeta = VersionedTransactionResponse & {
  meta: NonNullable<VersionedTransactionResponse['meta']>;
};

type LoadedAddresses = TxWithMeta['meta']['loadedAddresses'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function flattenAccountKeysFromLookups(value: unknown): PublicKey[] {
  if (Array.isArray(value) && value.every((k) => k instanceof PublicKey)) {
    return value;
  }

  if (isRecord(value)) {
    const writable = value['writable'];
    const readonly = value['readonly'];

    const writableKeys =
      Array.isArray(writable) && writable.every((k) => k instanceof PublicKey) ? writable : [];
    const readonlyKeys =
      Array.isArray(readonly) && readonly.every((k) => k instanceof PublicKey) ? readonly : [];

    return writableKeys.concat(readonlyKeys);
  }

  return [];
}

export class LiquidityReader {
  private readonly rpc: RpcProvider;
  private readonly defaults: LiquidityReaderDefaults;

  constructor(rpc: RpcProvider, defaults: LiquidityReaderDefaults) {
    this.rpc = rpc;
    this.defaults = defaults;
  }

  async getAccountLamportDeltas(signature: string, config?: LiquidityReadConfig): Promise<AccountLamportDelta[]> {
    const tx = await this.getTransactionOrThrow(signature, config);
    const keys = this.getAccountKeys(tx);

    const pre = tx.meta.preBalances;
    const post = tx.meta.postBalances;

    if (pre.length !== post.length || pre.length !== keys.length) {
      throw KremetoriumError.invariant('Balance arrays length mismatch.', {
        pre: pre.length,
        post: post.length,
        keys: keys.length
      });
    }

    return keys.map((k, i) => {
      const preLamports = BigInt(pre[i]!);
      const postLamports = BigInt(post[i]!);
      return {
        account: k.toBase58(),
        preLamports,
        postLamports,
        deltaLamports: postLamports - preLamports
      };
    });
  }

  async getTokenBalanceDeltas(signature: string, config?: LiquidityReadConfig): Promise<TokenBalanceDelta[]> {
    const tx = await this.getTransactionOrThrow(signature, config);

    const pre = tx.meta.preTokenBalances ?? [];
    const post = tx.meta.postTokenBalances ?? [];

    const byIndexMint = new Map<string, { decimals: number; preAmount: bigint; postAmount: bigint; owner: string | null; programId: string | null }>();

    for (const b of pre) {
      const key = `${b.accountIndex}:${b.mint}`;
      byIndexMint.set(key, {
        decimals: b.uiTokenAmount.decimals,
        preAmount: BigInt(b.uiTokenAmount.amount),
        postAmount: 0n,
        owner: b.owner ?? null,
        programId: b.programId ?? null
      });
    }

    for (const b of post) {
      const key = `${b.accountIndex}:${b.mint}`;
      const existing = byIndexMint.get(key);
      if (existing) {
        existing.postAmount = BigInt(b.uiTokenAmount.amount);
        existing.decimals = b.uiTokenAmount.decimals;
        existing.owner = b.owner ?? existing.owner;
        existing.programId = b.programId ?? existing.programId;
      } else {
        byIndexMint.set(key, {
          decimals: b.uiTokenAmount.decimals,
          preAmount: 0n,
          postAmount: BigInt(b.uiTokenAmount.amount),
          owner: b.owner ?? null,
          programId: b.programId ?? null
        });
      }
    }

    return [...byIndexMint.entries()]
      .map(([k, v]) => {
        const [accountIndexStr, mint] = k.split(':');
        if (!mint) {
          throw KremetoriumError.invariant('Invalid token balance delta key.', { key: k });
        }
        const accountIndex = Number(accountIndexStr);
        return {
          accountIndex,
          mint,
          owner: v.owner,
          programId: v.programId,
          decimals: v.decimals,
          preAmount: v.preAmount,
          postAmount: v.postAmount,
          deltaAmount: v.postAmount - v.preAmount
        };
      })
      .sort((a, b) => a.accountIndex - b.accountIndex);
  }

  async getProgramLiquidityFlow(
    args: { signature: string; programId: string },
    config?: LiquidityReadConfig
  ): Promise<ProgramLiquidityFlow> {
    assertSignatureBase58(args.signature);
    const programPk = parsePublicKey(args.programId, 'programId');

    const tx = await this.getTransactionOrThrow(args.signature, config);
    const keys = this.getAccountKeys(tx);

    const lamportDeltas = await this.getAccountLamportDeltas(args.signature, config);
    const tokenDeltas = await this.getTokenBalanceDeltas(args.signature, config);

    const slot = tx.slot;

    const effectiveCommitment = config?.commitment ?? this.defaults.defaultCommitment;
    const ownedAccountIndexes = await this.getProgramOwnedAccountIndexes(programPk, keys, {
      ...(effectiveCommitment ? { commitment: effectiveCommitment } : {}),
      minContextSlot: slot
    });

    const ownedIndexSet = new Set(ownedAccountIndexes);

    const indexByAccount = new Map<string, number>();
    for (let i = 0; i < keys.length; i++) {
      indexByAccount.set(keys[i]!.toBase58(), i);
    }

    let netLamports = 0n;
    let grossLamports = 0n;

    for (const d of lamportDeltas) {
      const idx = indexByAccount.get(d.account) ?? -1;
      if (idx < 0) continue;
      if (!ownedIndexSet.has(idx)) continue;
      netLamports += d.deltaLamports;
      grossLamports += absBigInt(d.deltaLamports);
    }

    const tokenNetByMint: Record<string, { decimals: number; netAmount: bigint }> = {};

    for (const td of tokenDeltas) {
      if (!ownedIndexSet.has(td.accountIndex)) continue;
      const existing = tokenNetByMint[td.mint];
      if (!existing) {
        tokenNetByMint[td.mint] = { decimals: td.decimals, netAmount: td.deltaAmount };
      } else {
        if (existing.decimals !== td.decimals) {
          throw KremetoriumError.invariant('Token decimals mismatch for mint aggregation.', {
            mint: td.mint,
            existingDecimals: existing.decimals,
            newDecimals: td.decimals
          });
        }
        existing.netAmount += td.deltaAmount;
      }
    }

    return {
      signature: args.signature,
      slot,
      programId: programPk.toBase58(),
      netLamports,
      grossLamports,
      tokenNetByMint
    };
  }

  private async getProgramOwnedAccountIndexes(
    programId: PublicKey,
    keys: PublicKey[],
    config: { commitment?: Finality; minContextSlot: number }
  ): Promise<number[]> {
    const owned: number[] = [];

    // Chunk to reduce RPC payload size.
    const CHUNK = 100;
    for (let start = 0; start < keys.length; start += CHUNK) {
      const slice = keys.slice(start, start + CHUNK);
      const infos = await this.rpc.getMultipleAccountsInfo(slice, {
        ...(config.commitment ? { commitment: config.commitment } : {}),
        minContextSlot: config.minContextSlot
      });

      for (let i = 0; i < infos.length; i++) {
        const info = infos[i];
        if (!info) continue;
        if (info.owner.equals(programId)) {
          owned.push(start + i);
        }
      }
    }

    return owned;
  }

  private async getTransactionOrThrow(signature: string, config?: LiquidityReadConfig) {
    assertSignatureBase58(signature);

    const commitment = config?.commitment ?? this.defaults.defaultCommitment;
    const maxSupportedTransactionVersion =
      config?.maxSupportedTransactionVersion ?? this.defaults.maxSupportedTransactionVersion;

    const tx = await this.rpc.getTransaction(signature, {
      ...(commitment ? { commitment } : {}),
      maxSupportedTransactionVersion
    });

    if (!tx) {
      throw KremetoriumError.notFound('Transaction not found for signature.', { signature });
    }
    if (!tx.meta) {
      throw KremetoriumError.invariant('RPC returned transaction without meta.', { signature });
    }

    return tx as TxWithMeta;
  }

  private getAccountKeys(tx: TxWithMeta): PublicKey[] {
    const message = tx.transaction.message as unknown;
    const loaded: LoadedAddresses = tx.meta.loadedAddresses;

    if (loaded && isRecord(message)) {
      const fn = message['getAccountKeys'];
      if (typeof fn === 'function') {
        const keys = fn.call(message, { accountKeysFromLookups: loaded }) as unknown;
        if (isRecord(keys)) {
          const staticAccountKeys = keys['staticAccountKeys'];
          const accountKeysFromLookups = keys['accountKeysFromLookups'];

          if (
            Array.isArray(staticAccountKeys) &&
            staticAccountKeys.every((k) => k instanceof PublicKey)
          ) {
            const lookups = flattenAccountKeysFromLookups(accountKeysFromLookups);
            return staticAccountKeys.concat(lookups);
          }
        }
        throw KremetoriumError.invariant('Unexpected getAccountKeys() return shape.');
      }
    }

    if (isRecord(message)) {
      const accountKeys = message['accountKeys'];
      if (Array.isArray(accountKeys) && accountKeys.every((k) => k instanceof PublicKey)) {
        return accountKeys;
      }
    }

    throw KremetoriumError.invariant('Unable to resolve account keys for transaction message.');
  }
}
