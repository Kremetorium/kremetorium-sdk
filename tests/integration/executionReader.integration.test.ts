import { describe, expect, it } from 'vitest';

import { ExecutionReader } from '../../src/execution/ExecutionReader.js';
import { RpcProvider } from '../../src/client/RpcProvider.js';
import { pickRecentSignature, getDevnetRpcUrl } from '../helpers/devnet.js';

describe('[integration] ExecutionReader (devnet)', () => {
  it('reads execution metrics for a recent transaction', async () => {
    const rpc = new RpcProvider({ endpoint: getDevnetRpcUrl(), commitment: 'confirmed' });
    const reader = new ExecutionReader(rpc, {
      defaultCommitment: 'confirmed',
      maxSupportedTransactionVersion: 0
    });

    const signature = await pickRecentSignature({ rpc });
    const m = await reader.getExecutionMetrics(signature, { commitment: 'confirmed' });

    expect(m.signature).toBe(signature);
    expect(Number.isInteger(m.slot)).toBe(true);
    expect(m.feeLamports).toBeGreaterThanOrEqual(0);
    expect(m.numSignatures).toBeGreaterThan(0);

    if (m.computeUnitsConsumed !== null) {
      expect(m.computeUnitsConsumed).toBeGreaterThan(0);
    }

    if (m.computeBudget.computeUnitLimit !== undefined) {
      expect(m.computeBudget.computeUnitLimit).toBeGreaterThan(0);
    }

    if (m.computeBudget.computeUnitPriceMicroLamports !== undefined) {
      expect(m.computeBudget.computeUnitPriceMicroLamports).toBeGreaterThanOrEqual(0n);
    }
  });
});
