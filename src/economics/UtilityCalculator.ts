import { absBigInt, bpsFromRatio, divRoundUp } from '../utils/math.js';
import { KremetoriumError } from '../errors/KremetoriumError.js';

import type { ExecutionMetrics } from '../execution/ExecutionTypes.js';
import type { ProgramLiquidityFlow } from '../liquidity/LiquidityTypes.js';
import type { ExecutionUtilitySignals, LiquidityUtilitySignals } from './EconomicTypes.js';

export class UtilityCalculator {
  /**
   * Deterministic execution utility signals derived exclusively from on-chain transaction meta.
   *
   * Formulas:
   * - feePerComputeUnitMicroLamports = floor(feeLamports * 1_000_000 / computeUnitsConsumed)
   * - priorityFeeLamportsEstimate = ceil(computeUnitsConsumed * computeUnitPriceMicroLamports / 1_000_000)
   * - computeUtilizationBps = floor(computeUnitsConsumed * 10_000 / computeUnitLimit)
   */
  static computeExecutionUtility(metrics: ExecutionMetrics): ExecutionUtilitySignals {
    const feeLamports = BigInt(metrics.feeLamports);

    const computeUnitsConsumed =
      metrics.computeUnitsConsumed === null ? null : BigInt(metrics.computeUnitsConsumed);

    const computeUnitLimit =
      metrics.computeBudget.computeUnitLimit === undefined
        ? null
        : BigInt(metrics.computeBudget.computeUnitLimit);

    const computeUnitPriceMicroLamports =
      metrics.computeBudget.computeUnitPriceMicroLamports === undefined
        ? null
        : metrics.computeBudget.computeUnitPriceMicroLamports;

    const feePerComputeUnitMicroLamports =
      computeUnitsConsumed && computeUnitsConsumed > 0n
        ? (feeLamports * 1_000_000n) / computeUnitsConsumed
        : null;

    const computeUtilizationBps =
      computeUnitsConsumed && computeUnitLimit && computeUnitLimit > 0n
        ? Number((computeUnitsConsumed * 10_000n) / computeUnitLimit)
        : null;

    const priorityFeeLamportsEstimate =
      computeUnitsConsumed && computeUnitPriceMicroLamports
        ? divRoundUp(computeUnitsConsumed * computeUnitPriceMicroLamports, 1_000_000n)
        : null;

    const priorityFeeShareBps =
      priorityFeeLamportsEstimate !== null && feeLamports > 0n
        ? bpsFromRatio(priorityFeeLamportsEstimate, feeLamports)
        : null;

    if (computeUtilizationBps !== null && (computeUtilizationBps < 0 || computeUtilizationBps > 10_000)) {
      throw KremetoriumError.invariant('computeUtilizationBps out of expected bounds.', {
        computeUtilizationBps
      });
    }

    return {
      feeLamports,
      computeUnitsConsumed,
      computeUnitLimit,
      computeUnitPriceMicroLamports,
      feePerComputeUnitMicroLamports,
      computeUtilizationBps,
      priorityFeeLamportsEstimate,
      priorityFeeShareBps
    };
  }

  /**
   * Deterministic liquidity utility signals over a program-attributed flow.
   */
  static computeLiquidityUtility(flow: ProgramLiquidityFlow): LiquidityUtilitySignals {
    const netLamports = flow.netLamports;
    const grossLamports = flow.grossLamports;

    if (grossLamports < 0n) {
      throw KremetoriumError.invariant('grossLamports must be non-negative.', { grossLamports });
    }

    return {
      netLamports,
      grossLamports,
      netAbsoluteLamports: absBigInt(netLamports)
    };
  }
}
