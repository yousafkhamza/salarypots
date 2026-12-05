import { describe, expect, it } from 'vitest';
import { dueDateFor, dueOccurrences, MAX_CATCH_UP, nextDueDate, upcomingDueDates } from './recurring';

describe('recurring generation', () => {
  it('clamps the 31st to the last day of shorter months', () => {
    expect(dueDateFor('2026-02', 31)).toBe('2026-02-28');
    expect(dueDateFor('2028-02', 31)).toBe('2028-02-29');
    expect(dueDateFor('2026-04', 31)).toBe('2026-04-30');
    expect(dueDateFor('2026-04', 30)).toBe('2026-04-30');
  });

  it('generates the first occurrence once due', () => {
    const s = { dayOfMonth: 10, startDate: '2026-03-01', lastPeriod: null };
    expect(dueOccurrences(s, '2026-03-09')).toEqual([]);
    expect(dueOccurrences(s, '2026-03-10')).toEqual([{ period: '2026-03', dueDate: '2026-03-10' }]);
  });

  it('skips a due date before the start date', () => {
    const s = { dayOfMonth: 5, startDate: '2026-03-20', lastPeriod: null };
    expect(dueOccurrences(s, '2026-03-25')).toEqual([]);
    expect(dueOccurrences(s, '2026-04-05')).toEqual([{ period: '2026-04', dueDate: '2026-04-05' }]);
  });

  it('does not repeat generated periods', () => {
    const s = { dayOfMonth: 1, startDate: '2026-01-01', lastPeriod: '2026-03' };
    expect(dueOccurrences(s, '2026-03-28')).toEqual([]);
    expect(dueOccurrences(s, '2026-04-01')).toEqual([{ period: '2026-04', dueDate: '2026-04-01' }]);
  });

  it('catches up missed months, including February for the 31st', () => {
    const s = { dayOfMonth: 31, startDate: '2026-01-01', lastPeriod: null };
    expect(dueOccurrences(s, '2026-03-30')).toEqual([
      { period: '2026-01', dueDate: '2026-01-31' },
      { period: '2026-02', dueDate: '2026-02-28' },
    ]);
    expect(dueOccurrences(s, '2026-03-31')).toHaveLength(3);
  });

  it('caps catch-up', () => {
    const s = { dayOfMonth: 1, startDate: '2020-01-01', lastPeriod: null };
    const out = dueOccurrences(s, '2026-06-15');
    expect(out).toHaveLength(MAX_CATCH_UP);
    expect(out[out.length - 1]?.period).toBe('2026-06');
  });

  it('works across year end', () => {
    const s = { dayOfMonth: 15, startDate: '2026-01-01', lastPeriod: '2026-11' };
    expect(dueOccurrences(s, '2027-01-20').map((o) => o.period)).toEqual(['2026-12', '2027-01']);
  });

  it('finds the next due date', () => {
    expect(nextDueDate({ dayOfMonth: 31, startDate: '2026-01-01', lastPeriod: '2026-01' }, '2026-02-03')).toBe(
      '2026-02-28',
    );
    expect(nextDueDate({ dayOfMonth: 5, startDate: '2026-01-01', lastPeriod: '2026-02' }, '2026-02-20')).toBe(
      '2026-03-05',
    );
  });
});

describe('upcomingDueDates', () => {
  it('lists dates up to and including the end date', () => {
    const s = { dayOfMonth: 1, startDate: '2026-01-01', lastPeriod: '2026-12' };
    expect(upcomingDueDates(s, '2026-12-05', '2027-01-25')).toEqual(['2027-01-01']);
    expect(upcomingDueDates(s, '2026-12-05', '2027-02-01')).toEqual(['2027-01-01', '2027-02-01']);
  });
  it('includes this month when not generated yet', () => {
    const s = { dayOfMonth: 20, startDate: '2026-12-01', lastPeriod: null };
    expect(upcomingDueDates(s, '2026-12-05', '2026-12-25')).toEqual(['2026-12-20']);
    expect(upcomingDueDates(s, '2026-12-05', '2026-12-19')).toEqual([]);
  });
});
