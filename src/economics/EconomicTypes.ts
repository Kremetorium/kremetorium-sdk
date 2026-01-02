export type ExecutionUtilitySignals = {
  feeLamports: bigint;
  computeUnitsConsumed: bigint | null;
  computeUnitLimit: bigint | null;
  computeUnitPriceMicroLamports: bigint | null;

  // feePerComputeUnitMicroLamports = feeLamports * 1_000_000 / computeUnitsConsumed
  // (floor division)
  feePerComputeUnitMicroLamports: bigint | null;

  // Utilization in basis points: (computeUnitsConsumed / computeUnitLimit) * 10_000
  computeUtilizationBps: number | null;

  // priorityFeeLamportsEstimate = ceil(computeUnitsConsumed * computeUnitPriceMicroLamports / 1_000_000)
  priorityFeeLamportsEstimate: bigint | null;

  // priorityFeeShareBps = (priorityFeeLamportsEstimate / feeLamports) * 10_000
  priorityFeeShareBps: number | null;
};

export type LiquidityUtilitySignals = {
  netLamports: bigint;
  grossLamports: bigint;
  netAbsoluteLamports: bigint;
};
