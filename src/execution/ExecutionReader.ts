import bs58 from 'bs58';

import { PublicKey } from '@solana/web3.js';
import type { Finality, VersionedTransactionResponse } from '@solana/web3.js';

import { IdlRegistry } from '../programs/IdlRegistry.js';
import { KremetoriumError } from '../errors/KremetoriumError.js';
import { assertSignatureBase58 } from '../utils/validation.js';
import type { RpcProvider } from '../client/RpcProvider.js';

import type { ComputeBudgetSignals, ExecutionMetrics, ExecutionReadConfig } from './ExecutionTypes.js';

type ExecutionReaderDefaults = {
  defaultCommitment?: Finality;
  maxSupportedTransactionVersion: number;
};

type CompiledInstructionLike = {
  programIdIndex: number;
  data: string;
};

type LoadedAddresses = NonNullable<VersionedTransactionResponse['meta']>['loadedAddresses'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseCompiledInstructions(value: unknown): CompiledInstructionLike[] {
  if (!Array.isArray(value)) return [];

  const out: CompiledInstructionLike[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const programIdIndex = item['programIdIndex'];
    const data = item['data'];
    if (typeof programIdIndex === 'number' && Number.isInteger(programIdIndex) && typeof data === 'string') {
      out.push({ programIdIndex, data });
    }
  }
  return out;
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

export class ExecutionReader {
  private readonly rpc: RpcProvider;
  private readonly defaults: ExecutionReaderDefaults;

  constructor(rpc: RpcProvider, defaults: ExecutionReaderDefaults) {
    this.rpc = rpc;
    this.defaults = defaults;
  }

  async getExecutionMetrics(signature: string, config?: ExecutionReadConfig): Promise<ExecutionMetrics> {
    assertSignatureBase58(signature);

    const maxSupportedTransactionVersion =
      config?.maxSupportedTransactionVersion ?? this.defaults.maxSupportedTransactionVersion;

    const commitment = config?.commitment ?? this.defaults.defaultCommitment;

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

    const computeBudget = this.decodeComputeBudgetSignals(tx);

    return {
      signature,
      slot: tx.slot,
      blockTime: tx.blockTime ?? null,
      feeLamports: tx.meta.fee,
      computeUnitsConsumed: tx.meta.computeUnitsConsumed ?? null,
      numSignatures: tx.transaction.signatures.length,
      err: tx.meta.err ?? null,
      computeBudget
    };
  }

  private decodeComputeBudgetSignals(tx: VersionedTransactionResponse): ComputeBudgetSignals {
    const computeBudgetProgramId = IdlRegistry.PROGRAM_IDS.COMPUTE_BUDGET;

    const message = tx.transaction.message as unknown;

    const accountKeys = this.getAccountKeys(tx);

    const instructions = isRecord(message)
      ? parseCompiledInstructions(message['compiledInstructions']).concat(
          parseCompiledInstructions(message['instructions'])
        )
      : [];

    let computeUnitLimit: number | undefined;
    let computeUnitPriceMicroLamports: bigint | undefined;

    for (const ix of instructions) {
      const programId = accountKeys[ix.programIdIndex];
      if (!programId) {
        throw KremetoriumError.invariant('Invalid programIdIndex in compiled instruction.', {
          programIdIndex: ix.programIdIndex
        });
      }

      if (!programId.equals(computeBudgetProgramId)) continue;

      const data = bs58.decode(ix.data);
      if (data.length < 1) continue;

      const tag = data[0];

      // ComputeBudgetProgram instruction tags:
      // 2: SetComputeUnitLimit(u32)
      // 3: SetComputeUnitPrice(u64)
      if (tag === 2) {
        if (data.length !== 1 + 4) {
          throw KremetoriumError.invariant('Invalid SetComputeUnitLimit instruction size.', {
            length: data.length
          });
        }
        computeUnitLimit = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(1, true);
      } else if (tag === 3) {
        if (data.length !== 1 + 8) {
          throw KremetoriumError.invariant('Invalid SetComputeUnitPrice instruction size.', {
            length: data.length
          });
        }
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const low = BigInt(view.getUint32(1, true));
        const high = BigInt(view.getUint32(1 + 4, true));
        computeUnitPriceMicroLamports = (high << 32n) + low;
      }
    }

    const out: ComputeBudgetSignals = {};
    if (computeUnitLimit !== undefined) out.computeUnitLimit = computeUnitLimit;
    if (computeUnitPriceMicroLamports !== undefined)
      out.computeUnitPriceMicroLamports = computeUnitPriceMicroLamports;
    return out;
  }

  private getAccountKeys(tx: VersionedTransactionResponse): PublicKey[] {
    if (!tx.meta) {
      throw KremetoriumError.invariant('Transaction meta is required to resolve account keys.');
    }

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
