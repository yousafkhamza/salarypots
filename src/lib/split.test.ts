import { describe, expect, it } from 'vitest';
import { computeSplit, percentTextToBp, validateSplit, type SplitRule } from './split';

const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + x.amount, 0);

describe('salary split', () => {
  it('splits by percentage and sends the rounding remainder to Daily', () => {
    const rules: SplitRule[] = [
      { potId: 'rent', mode: 'percent', value: 3333 },
      { potId: 'save', mode: 'percent', value: 3333 },
      { potId: 'daily', mode: 'percent', value: 3334 },
    ];
    const out = computeSplit(1000001, rules, 'daily');
    expect(sum(out)).toBe(1000001);
    expect(out.find((a) => a.potId === 'rent')?.amount).toBe(333300);
    expect(out.find((a) => a.potId === 'daily')?.amount).toBe(1000001 - 333300 * 2);
  });

  it('takes fixed amounts first, then percentages of the rest', () => {
    const rules: SplitRule[] = [
      { potId: 'rent', mode: 'fixed', value: 300000 },
      { potId: 'daily', mode: 'percent', value: 6000 },
      { potId: 'vac', mode: 'percent', value: 4000 },
    ];
    const out = computeSplit(1000000, rules, 'daily');
    expect(out).toEqual([
      { potId: 'rent', amount: 300000 },
      { potId: 'daily', amount: 420000 },
      { potId: 'vac', amount: 280000 },
    ]);
  });

  it('gives remainder to the last pot when Daily is not in the rules', () => {
    const rules: SplitRule[] = [
      { potId: 'a', mode: 'percent', value: 5000 },
      { potId: 'b', mode: 'percent', value: 5000 },
    ];
    const out = computeSplit(101, rules, null);
    expect(out).toEqual([
      { potId: 'a', amount: 50 },
      { potId: 'b', amount: 51 },
    ]);
  });

  it('is exact for many random salaries', () => {
    const rules: SplitRule[] = [
      { potId: 'a', mode: 'fixed', value: 12345 },
      { potId: 'b', mode: 'percent', value: 1717 },
      { potId: 'c', mode: 'percent', value: 2929 },
      { potId: 'd', mode: 'percent', value: 5354 },
    ];
    for (let salary = 12345; salary < 2_000_000; salary += 7919) {
      expect(sum(computeSplit(salary, rules, 'd'))).toBe(salary);
    }
  });

  it('validates totals', () => {
    expect(validateSplit(1000, [{ potId: 'a', mode: 'percent', value: 10001 }]).ok).toBe(false);
    expect(validateSplit(1000, [{ potId: 'a', mode: 'percent', value: 9000 }])).toMatchObject({ ok: true, unassigned: 100 });
    expect(validateSplit(1000, [{ potId: 'a', mode: 'percent', value: 10000 }])).toMatchObject({ ok: true, unassigned: 0 });
    expect(validateSplit(1000, [{ potId: 'a', mode: 'fixed', value: 1000 }]).ok).toBe(true);
    expect(validateSplit(1000, [{ potId: 'a', mode: 'fixed', value: 900 }])).toMatchObject({ ok: true, unassigned: 100 });
    expect(
      validateSplit(1000, [
        { potId: 'a', mode: 'fixed', value: 1200 },
        { potId: 'b', mode: 'percent', value: 10000 },
      ]).ok,
    ).toBe(false);
    expect(validateSplit(0, [{ potId: 'a', mode: 'percent', value: 10000 }]).ok).toBe(false);
    expect(validateSplit(1000, []).ok).toBe(false);
  });

  it('sends unassigned money to Daily, adding it when it has no rule', () => {
    const rules: SplitRule[] = [
      { potId: 'rent', mode: 'fixed', value: 300000 },
      { potId: 'save', mode: 'percent', value: 2000 },
    ];
    expect(computeSplit(1000000, rules, 'daily')).toEqual([
      { potId: 'rent', amount: 300000 },
      { potId: 'save', amount: 140000 },
      { potId: 'daily', amount: 560000 },
    ]);
  });

  it('parses percentage text', () => {
    expect(percentTextToBp('12.5')).toBe(1250);
    expect(percentTextToBp('100')).toBe(10000);
    expect(percentTextToBp('0.01')).toBe(1);
    expect(percentTextToBp('1.234')).toBeNull();
    expect(percentTextToBp('')).toBeNull();
  });
});
