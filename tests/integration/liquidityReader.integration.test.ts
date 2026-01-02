import { describe, expect, it } from 'vitest';

import { LiquidityReader } from '../../src/liquidity/LiquidityReader.js';
import { RpcProvider } from '../../src/client/RpcProvider.js';
import { pickRecentSignature, getDevnetRpcUrl } from '../helpers/devnet.js';

describe('[integration] LiquidityReader (devnet)', () => {
  it('reads lamport and token balance deltas for a recent transaction', async () => {
    const rpc = new RpcProvider({ endpoint: getDevnetRpcUrl(), commitment: 'confirmed' });
    const reader = new LiquidityReader(rpc, {
      defaultCommitment: 'confirmed',
      maxSupportedTransactionVersion: 0
    });

    const signature = await pickRecentSignature({ rpc });

    const lamports = await reader.getAccountLamportDeltas(signature, { commitment: 'confirmed' });
    expect(lamports.length).toBeGreaterThan(0);

    // Sum of lamport deltas across all accounts must be <= 0 due to fees.
    // We only assert it's not positive (invariant), without assuming exact fee amounts.
    const sum = lamports.reduce((acc, d) => acc + d.deltaLamports, 0n);
    expect(sum).toBeLessThanOrEqual(0n);

    const tokens = await reader.getTokenBalanceDeltas(signature, { commitment: 'confirmed' });
    for (const t of tokens) {
      expect(t.decimals).toBeGreaterThanOrEqual(0);
    }

    // Program attribution against System Program ownership is a stable, on-chain check.
    const flow = await reader.getProgramLiquidityFlow(
      { signature, programId: '11111111111111111111111111111111' },
      { commitment: 'confirmed' }
    );

    expect(flow.signature).toBe(signature);
    expect(flow.grossLamports).toBeGreaterThanOrEqual(0n);
    expect(flow.grossLamports).toBeGreaterThanOrEqual(flow.netLamports >= 0n ? flow.netLamports : -flow.netLamports);
  });
});
