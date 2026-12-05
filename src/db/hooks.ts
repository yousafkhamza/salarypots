import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { computeBalances } from '../lib/balances';
import { db } from './db';
import type { Account, AppSettings, Pot, Transaction } from './types';

export function useSettings(): AppSettings | undefined | null {
  return useLiveQuery(async () => (await db.settings.get('app')) ?? null, []);
}

export function useAccounts(): Account[] | undefined {
  return useLiveQuery(() => db.accounts.orderBy('order').toArray(), []);
}

export function usePots(): Pot[] | undefined {
  return useLiveQuery(() => db.pots.orderBy('order').toArray(), []);
}

export function useTransactions(): Transaction[] | undefined {
  return useLiveQuery(() => db.transactions.toArray(), []);
}

export interface Ledger {
  settings: AppSettings | null;
  accounts: Account[];
  pots: Pot[];
  transactions: Transaction[];
  balances: Map<string, number>;
  potById: Map<string, Pot>;
  accountById: Map<string, Account>;
  currencyOfPot: (potId: string | null | undefined) => string;
  /** Pot name, plus its bank when there are several accounts: "Main · HDFC". */
  potLabel: (potId: string | null | undefined) => string;
  accountBalance: (accountId: string) => number;
}

/** Everything most screens need, live. Undefined while loading. */
export function useLedger(): Ledger | undefined {
  const settings = useSettings();
  const accounts = useAccounts();
  const pots = usePots();
  const transactions = useTransactions();

  return useMemo(() => {
    if (settings === undefined || !accounts || !pots || !transactions) return undefined;
    const balances = computeBalances(transactions);
    const potById = new Map(pots.map((p) => [p.id, p]));
    const accountById = new Map(accounts.map((a) => [a.id, a]));
    const fallback = settings?.homeCurrency ?? 'AED';
    return {
      settings,
      accounts,
      pots,
      transactions,
      balances,
      potById,
      accountById,
      currencyOfPot: (potId) => {
        const pot = potId ? potById.get(potId) : undefined;
        return (pot && accountById.get(pot.accountId)?.currency) ?? fallback;
      },
      potLabel: (potId) => {
        const pot = potId ? potById.get(potId) : undefined;
        if (!pot) return 'Deleted pot';
        return accounts.length > 1 ? `${pot.name} · ${accountById.get(pot.accountId)?.name ?? ''}` : pot.name;
      },
      accountBalance: (accountId) =>
        pots.filter((p) => p.accountId === accountId).reduce((sum, p) => sum + (balances.get(p.id) ?? 0), 0),
    };
  }, [settings, accounts, pots, transactions]);
}

/** The Daily pot used for "safe to spend": first daily pot in the salary account. */
export function findDailyPot(ledger: Ledger): Pot | undefined {
  const salaryAccountId = ledger.settings?.salaryAccountId;
  return (
    ledger.pots.find((p) => p.kind === 'daily' && p.accountId === salaryAccountId) ??
    ledger.pots.find((p) => p.kind === 'daily')
  );
}
