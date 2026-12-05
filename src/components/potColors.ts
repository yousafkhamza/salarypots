import type { PotColor, PotKind } from '../db/types';

/** Static class strings so Tailwind can see them. */
export const POT_COLOR_CLASSES: Record<PotColor, { dot: string; bar: string; soft: string; text: string }> = {
  teal: { dot: 'bg-teal-600', bar: 'bg-teal-600', soft: 'bg-teal-50', text: 'text-teal-800' },
  indigo: { dot: 'bg-indigo-600', bar: 'bg-indigo-600', soft: 'bg-indigo-50', text: 'text-indigo-800' },
  amber: { dot: 'bg-amber-500', bar: 'bg-amber-500', soft: 'bg-amber-50', text: 'text-amber-800' },
  rose: { dot: 'bg-rose-500', bar: 'bg-rose-500', soft: 'bg-rose-50', text: 'text-rose-800' },
  sky: { dot: 'bg-sky-500', bar: 'bg-sky-500', soft: 'bg-sky-50', text: 'text-sky-800' },
  violet: { dot: 'bg-violet-500', bar: 'bg-violet-500', soft: 'bg-violet-50', text: 'text-violet-800' },
  lime: { dot: 'bg-lime-600', bar: 'bg-lime-600', soft: 'bg-lime-50', text: 'text-lime-800' },
  slate: { dot: 'bg-slate-500', bar: 'bg-slate-500', soft: 'bg-slate-100', text: 'text-slate-700' },
};

export const POT_KIND_LABELS: Record<PotKind, string> = {
  daily: 'Daily spending',
  savings: 'Savings',
  bills: 'Bills',
  other: 'Other',
};
