import type { Finality } from '@solana/web3.js';

import { ExecutionReader } from '../execution/ExecutionReader.js';
import { LiquidityReader } from '../liquidity/LiquidityReader.js';
import { UtilityCalculator } from '../economics/UtilityCalculator.js';
import { RpcProvider } from './RpcProvider.js';

export type KremetoriumClientConfig = {
  rpcUrl: string;
  commitment?: Finality;
  maxSupportedTransactionVersion?: number;
  confirmTransactionInitialTimeoutMs?: number;
  httpHeaders?: Record<string, string>;
};

export class KremetoriumClient {
  public readonly rpc: RpcProvider;
  public readonly execution: ExecutionReader;
  public readonly liquidity: LiquidityReader;
  public readonly economics: typeof UtilityCalculator;

  public readonly commitment: Finality | undefined;
  public readonly maxSupportedTransactionVersion: number;

  constructor(config: KremetoriumClientConfig) {
    this.commitment = config.commitment;
    this.maxSupportedTransactionVersion = config.maxSupportedTransactionVersion ?? 0;

    this.rpc = new RpcProvider({
      endpoint: config.rpcUrl,
      ...(config.commitment ? { commitment: config.commitment } : {}),
      ...(config.confirmTransactionInitialTimeoutMs !== undefined
        ? { confirmTransactionInitialTimeoutMs: config.confirmTransactionInitialTimeoutMs }
        : {}),
      ...(config.httpHeaders ? { httpHeaders: config.httpHeaders } : {})
    });

    this.execution = new ExecutionReader(this.rpc, {
      ...(this.commitment ? { defaultCommitment: this.commitment } : {}),
      maxSupportedTransactionVersion: this.maxSupportedTransactionVersion
    });

    this.liquidity = new LiquidityReader(this.rpc, {
      ...(this.commitment ? { defaultCommitment: this.commitment } : {}),
      maxSupportedTransactionVersion: this.maxSupportedTransactionVersion
    });

    this.economics = UtilityCalculator;
  }
}
