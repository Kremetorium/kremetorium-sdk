import { describe, expect, it } from 'vitest';

import { UtilityCalculator } from '../../src/economics/UtilityCalculator.js';
import type { ExecutionMetrics } from '../../src/execution/ExecutionTypes.js';

describe('UtilityCalculator', () => {
  it('computes deterministic execution utility signals', () => {
    const metrics: ExecutionMetrics = {
      signature: 'test',
      slot: 1,
      blockTime: null,
      feeLamports: 10_000,
      computeUnitsConsumed: 100_000,
      numSignatures: 1,
      err: null,
      computeBudget: {
        computeUnitLimit: 200_000,
        computeUnitPriceMicroLamports: 1_000n
      }
    };

    const u = UtilityCalculator.computeExecutionUtility(metrics);

    expect(u.feeLamports).toBe(10_000n);
    expect(u.computeUtilizationBps).toBe(5000);

    // feePerComputeUnitMicroLamports = 10_000 * 1_000_000 / 100_000 = 100_000
    expect(u.feePerComputeUnitMicroLamports).toBe(100_000n);

    // priorityFeeLamportsEstimate = ceil(100_000 * 1_000 / 1_000_000) = 100
    expect(u.priorityFeeLamportsEstimate).toBe(100n);
  });
});
