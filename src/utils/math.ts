import { KremetoriumError } from '../errors/KremetoriumError.js';

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    throw KremetoriumError.invalidArgument('Value must be finite.', { value });
  }
  if (min > max) {
    throw KremetoriumError.invalidArgument('Invalid clamp bounds.', { min, max });
  }
  return Math.min(max, Math.max(min, value));
}

export function divRoundUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) {
    throw KremetoriumError.invalidArgument('Division by zero.', { numerator, denominator });
  }
  if (numerator === 0n) return 0n;
  return (numerator + denominator - 1n) / denominator;
}

export function bpsFromRatio(numerator: bigint, denominator: bigint): number {
  if (denominator === 0n) return 0;
  const raw = (numerator * 10_000n) / denominator;
  const asNumber = Number(raw);
  return clampNumber(asNumber, 0, 10_000);
}

export function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}
