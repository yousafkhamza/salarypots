import { describe, expect, it } from 'vitest';
import { goalProgress, reconcile, rolloverAmount, safeToSpend } from './finance';

describe('safe to spend', () => {
  it('divides the Daily balance by days left including today', () => {
    expect(safeToSpend(200000, '2026-03-05', 25)).toEqual({ perDay: 10000, days: 20 });
  });
  it('floors to whole minor units', () => {
    expect(safeToSpend(1000, '2026-03-22', 25)).toEqual({ perDay: 333, days: 3 });
  });
  it('is the full balance the day before payday', () => {
    expect(safeToSpend(4321, '2026-03-24', 25)).toEqual({ perDay: 4321, days: 1 });
  });
  it('never goes negative', () => {
    expect(safeToSpend(-500, '2026-03-05', 25).perDay).toBe(0);
  });
  it('handles payday on the 31st in short months', () => {
    expect(safeToSpend(2700, '2026-02-01', 31)).toEqual({ perDay: 100, days: 27 });
  });
});

describe('reconciliation diff', () => {
  it('matches equal balances', () => {
    expect(reconcile(1000, 1000)).toEqual({ status: 'matched', diff: 0 });
  });
  it('flags missing money', () => {
    expect(reconcile(1000, 850)).toEqual({ status: 'less', diff: -150 });
  });
  it('flags extra money', () => {
    expect(reconcile(1000, 1200)).toEqual({ status: 'more', diff: 200 });
  });
});

describe('goals', () => {
  it('reports progress without a date', () => {
    const g = goalProgress(2500, 10000, '2026-01-01', null, 0);
    expect(g.ratio).toBe(0.25);
    expect(g.remaining).toBe(7500);
    expect(g.onTrack).toBeNull();
  });
  it('computes need per month and on-track status', () => {
    const g = goalProgress(0, 600000, '2026-01-01', '2026-07-01', 100000);
    expect(g.monthsLeft).toBe(6);
    expect(g.perMonthNeeded).toBe(100000);
    expect(g.onTrack).toBe(true);
    expect(goalProgress(0, 600000, '2026-01-01', '2026-07-01', 90000).onTrack).toBe(false);
  });
  it('marks reached goals', () => {
    const g = goalProgress(12000, 10000, '2026-01-01', '2026-07-01', 0);
    expect(g.reached).toBe(true);
    expect(g.ratio).toBe(1);
    expect(g.onTrack).toBe(true);
  });
});

describe('rollover', () => {
  it('sweeps positive leftovers only when configured', () => {
    expect(rolloverAmount(5000, { mode: 'sweep', targetPotId: 'vac' })).toBe(5000);
    expect(rolloverAmount(-100, { mode: 'sweep', targetPotId: 'vac' })).toBe(0);
    expect(rolloverAmount(5000, { mode: 'carry' })).toBe(0);
    expect(rolloverAmount(5000, { mode: 'sweep', targetPotId: null })).toBe(0);
    expect(rolloverAmount(5000, null)).toBe(0);
  });
});
