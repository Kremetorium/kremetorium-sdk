import { describe, expect, it } from 'vitest';

import { absBigInt, bpsFromRatio, divRoundUp } from '../../src/utils/math.js';

describe('math utilities', () => {
  it('divRoundUp rounds up for positive values', () => {
    expect(divRoundUp(0n, 7n)).toBe(0n);
    expect(divRoundUp(1n, 7n)).toBe(1n);
    expect(divRoundUp(7n, 7n)).toBe(1n);
    expect(divRoundUp(8n, 7n)).toBe(2n);
  });

  it('absBigInt returns absolute value', () => {
    expect(absBigInt(0n)).toBe(0n);
    expect(absBigInt(10n)).toBe(10n);
    expect(absBigInt(-10n)).toBe(10n);
  });

  it('bpsFromRatio returns bounded bps', () => {
    expect(bpsFromRatio(0n, 10n)).toBe(0);
    expect(bpsFromRatio(1n, 10n)).toBe(1000);
    expect(bpsFromRatio(10n, 10n)).toBe(10_000);
  });
});
