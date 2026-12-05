import type { ManualRates, Transaction } from '../db/types';

export interface RatePoint {
  date: string;
  createdAt: number;
  rate: number;
  sent: number;
  received: number;
  txId: string;
}

/** Cross-currency transfer rates for FROM → TO, newest first. */
export function rateHistory(
  transactions: Transaction[],
  currencyOfPot: (id: string | null) => string,
  from: string,
  to: string,
): RatePoint[] {
  return transactions
    .filter((t) => t.type === 'transfer' && t.rate && currencyOfPot(t.fromPotId) === from && currencyOfPot(t.toPotId) === to)
    .map((t) => ({ date: t.date, createdAt: t.createdAt, rate: t.rate as number, sent: t.amount, received: t.toAmount ?? 0, txId: t.id }))
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

/**
 * Latest known rate FROM → TO: the newest of your transfers (either direction) and any
 * rate you typed in. On the same day a real transfer wins over a typed rate.
 */
export function latestRate(
  transactions: Transaction[],
  currencyOfPot: (id: string | null) => string,
  from: string,
  to: string,
  manual?: ManualRates,
): number | null {
  if (from === to) return 1;
  const candidates: { date: string; rank: number; rate: number }[] = [];
  const direct = rateHistory(transactions, currencyOfPot, from, to)[0];
  const inverse = rateHistory(transactions, currencyOfPot, to, from)[0];
  if (direct) candidates.push({ date: direct.date, rank: 2, rate: direct.rate });
  if (inverse && inverse.rate > 0) candidates.push({ date: inverse.date, rank: 1, rate: 1 / inverse.rate });
  const typed = manual?.[`${from}>${to}`];
  const typedInverse = manual?.[`${to}>${from}`];
  if (typed && typed.rate > 0) candidates.push({ date: typed.date, rank: 0, rate: typed.rate });
  if (typedInverse && typedInverse.rate > 0) candidates.push({ date: typedInverse.date, rank: -1, rate: 1 / typedInverse.rate });
  candidates.sort((a, b) => (a.date === b.date ? b.rank - a.rank : a.date < b.date ? 1 : -1));
  return candidates[0]?.rate ?? null;
}

/** All currency pairs that have at least one cross-currency transfer. */
export function ratePairs(transactions: Transaction[], currencyOfPot: (id: string | null) => string): [string, string][] {
  const seen = new Map<string, [string, string]>();
  for (const t of transactions) {
    if (t.type !== 'transfer' || !t.rate) continue;
    const pair: [string, string] = [currencyOfPot(t.fromPotId), currencyOfPot(t.toPotId)];
    seen.set(pair.join('>'), pair);
  }
  return [...seen.values()];
}
