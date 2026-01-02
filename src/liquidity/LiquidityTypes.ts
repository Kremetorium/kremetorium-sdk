import type { Finality } from '@solana/web3.js';

export type AccountLamportDelta = {
  account: string;
  preLamports: bigint;
  postLamports: bigint;
  deltaLamports: bigint;
};

export type TokenBalanceDelta = {
  accountIndex: number;
  mint: string;
  owner: string | null;
  programId: string | null;
  decimals: number;
  preAmount: bigint;
  postAmount: bigint;
  deltaAmount: bigint;
};

export type ProgramLiquidityFlow = {
  signature: string;
  slot: number;
  programId: string;
  netLamports: bigint;
  grossLamports: bigint;
  tokenNetByMint: Record<
    string,
    {
      decimals: number;
      netAmount: bigint;
    }
  >;
};

export type LiquidityReadConfig = {
  commitment?: Finality;
  maxSupportedTransactionVersion?: number;
};
