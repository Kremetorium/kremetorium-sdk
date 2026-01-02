import type { Finality } from '@solana/web3.js';

export type ComputeBudgetSignals = {
  computeUnitLimit?: number;
  computeUnitPriceMicroLamports?: bigint;
};

export type ExecutionMetrics = {
  signature: string;
  slot: number;
  blockTime: number | null;
  feeLamports: number;
  computeUnitsConsumed: number | null;
  numSignatures: number;
  err: unknown;
  computeBudget: ComputeBudgetSignals;
};

export type ExecutionReadConfig = {
  commitment?: Finality;
  maxSupportedTransactionVersion?: number;
};
