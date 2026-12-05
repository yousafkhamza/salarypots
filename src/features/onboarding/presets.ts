import type { PotColor, PotKind } from '../../db/types';
import { FULL_PERCENT, type SplitRule } from '../../lib/split';

export interface PotPreset {
  key: string;
  name: string;
  kind: PotKind;
  color: PotColor;
  /** Suggested share of salary in basis points (salary account only). */
  share: number;
  enabled: boolean;
}

export const SALARY_ACCOUNT_PRESETS: PotPreset[] = [
  { key: 'daily', name: 'Daily spend', kind: 'daily', color: 'teal', share: 3500, enabled: true },
  { key: 'rent', name: 'Rent', kind: 'bills', color: 'indigo', share: 2500, enabled: true },
  { key: 'bills', name: 'Bills & subscriptions', kind: 'bills', color: 'sky', share: 1000, enabled: true },
  { key: 'send', name: 'Send home', kind: 'other', color: 'amber', share: 1000, enabled: true },
  { key: 'savings', name: 'Savings', kind: 'savings', color: 'lime', share: 1000, enabled: true },
  { key: 'emergency', name: 'Emergency fund', kind: 'savings', color: 'rose', share: 500, enabled: true },
  { key: 'vacation', name: 'Vacation', kind: 'savings', color: 'violet', share: 500, enabled: true },
];

/** The first account in another currency (e.g. India): savings and emergency fund on that side too. */
export const SECOND_ACCOUNT_PRESETS: PotPreset[] = [
  { key: 'family', name: 'Family support', kind: 'other', color: 'amber', share: 0, enabled: true },
  { key: 'savings', name: 'Savings', kind: 'savings', color: 'lime', share: 0, enabled: true },
  { key: 'emergency', name: 'Emergency fund', kind: 'savings', color: 'rose', share: 0, enabled: true },
  { key: 'emi', name: 'Loan / EMI', kind: 'bills', color: 'slate', share: 0, enabled: false },
];

/** Further accounts start with one pot; savings pots are offered but off, to keep things short. */
export const EXTRA_ACCOUNT_PRESETS: PotPreset[] = [
  { key: 'main', name: 'Main', kind: 'other', color: 'slate', share: 0, enabled: true },
  { key: 'savings', name: 'Savings', kind: 'savings', color: 'lime', share: 0, enabled: false },
  { key: 'emergency', name: 'Emergency fund', kind: 'savings', color: 'rose', share: 0, enabled: false },
];

/** Builds default percentage rules from preset shares, scaled to exactly 100%. */
export function defaultRules(pots: { id: string; share: number; kind: PotKind }[]): SplitRule[] {
  if (pots.length === 0) return [];
  const total = pots.reduce((a, p) => a + (p.share || 0), 0);
  const rules: SplitRule[] = pots.map((p) => ({
    potId: p.id,
    mode: 'percent',
    value: total > 0 ? Math.floor(((p.share || 0) * FULL_PERCENT) / total) : Math.floor(FULL_PERCENT / pots.length),
  }));
  const assigned = rules.reduce((a, r) => a + r.value, 0);
  const target = rules[Math.max(0, pots.findIndex((p) => p.kind === 'daily'))];
  if (target) target.value += FULL_PERCENT - assigned;
  return rules;
}
