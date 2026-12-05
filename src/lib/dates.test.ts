import { describe, expect, it } from 'vitest';
import {
  addMonthsToPeriod,
  clampedDate,
  daysBetween,
  daysInMonth,
  daysUntilNextPayday,
  lastPayday,
  monthsUntil,
  nextPayday,
  ordinal,
} from './dates';

describe('dates', () => {
  it('handles month lengths and clamping', () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(clampedDate(2026, 2, 31)).toBe('2026-02-28');
    expect(clampedDate(2026, 4, 31)).toBe('2026-04-30');
    expect(clampedDate(2026, 1, 31)).toBe('2026-01-31');
  });

  it('adds months across years', () => {
    expect(addMonthsToPeriod('2026-12', 1)).toBe('2027-01');
    expect(addMonthsToPeriod('2026-01', -1)).toBe('2025-12');
    expect(addMonthsToPeriod('2026-05', 14)).toBe('2027-07');
  });

  it('finds next and last payday', () => {
    expect(nextPayday('2026-03-05', 25)).toBe('2026-03-25');
    expect(nextPayday('2026-03-25', 25)).toBe('2026-04-25');
    expect(nextPayday('2026-12-28', 25)).toBe('2027-01-25');
    expect(nextPayday('2026-01-31', 31)).toBe('2026-02-28');
    expect(nextPayday('2026-02-10', 31)).toBe('2026-02-28');
    expect(lastPayday('2026-03-05', 25)).toBe('2026-02-25');
    expect(lastPayday('2026-03-25', 25)).toBe('2026-03-25');
  });

  it('counts days until payday, including today', () => {
    expect(daysUntilNextPayday('2026-03-05', 25)).toBe(20);
    expect(daysUntilNextPayday('2026-03-24', 25)).toBe(1);
    expect(daysUntilNextPayday('2026-03-25', 25)).toBe(31);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('counts months until a date', () => {
    expect(monthsUntil('2026-01-15', '2026-07-15')).toBe(6);
    expect(monthsUntil('2026-01-15', '2026-07-20')).toBe(7);
    expect(monthsUntil('2026-01-15', '2026-01-10')).toBe(1);
  });

  it('formats ordinals', () => {
    expect(ordinal(1)).toBe('1st');
    expect(ordinal(2)).toBe('2nd');
    expect(ordinal(3)).toBe('3rd');
    expect(ordinal(11)).toBe('11th');
    expect(ordinal(22)).toBe('22nd');
    expect(ordinal(31)).toBe('31st');
  });
});
