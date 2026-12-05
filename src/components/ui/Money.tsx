import { formatMoney, type FormatOptions } from '../../lib/money';
import { cx } from './cx';

interface MoneyProps extends FormatOptions {
  minor: number;
  currency: string;
  className?: string;
  tone?: boolean;
}

export function Money({ minor, currency, className, tone, ...opts }: MoneyProps) {
  return (
    <span className={cx('tabular whitespace-nowrap', tone && minor < 0 && 'text-red-700', tone && minor > 0 && 'text-brand-800', className)}>
      {formatMoney(minor, currency, opts)}
    </span>
  );
}
