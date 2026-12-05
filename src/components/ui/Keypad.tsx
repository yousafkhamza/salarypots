import { minorDigits } from '../../lib/money';
import { haptic } from '../../lib/platform';
import { Icon } from './Icon';

interface KeypadProps {
  value: string;
  currency: string;
  onChange: (value: string) => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const;

/** Amount keypad that only allows valid decimal input for the currency. */
export function Keypad({ value, currency, onChange }: KeypadProps) {
  const digits = minorDigits(currency);
  const press = (key: (typeof KEYS)[number]) => {
    haptic(6);
    if (key === 'del') return onChange(value.slice(0, -1));
    if (key === '.') {
      if (digits === 0 || value.includes('.')) return;
      return onChange(value === '' ? '0.' : `${value}.`);
    }
    const [whole = '', frac] = value.split('.');
    if (frac !== undefined && frac.length >= digits) return;
    if (frac === undefined && whole.length >= 9) return;
    if (value === '0') return onChange(key);
    onChange(value + key);
  };
  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Amount keypad">
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => press(key)}
          disabled={key === '.' && digits === 0}
          aria-label={key === 'del' ? 'Delete digit' : key === '.' ? 'Decimal point' : key}
          className="flex min-h-14 items-center justify-center rounded-2xl bg-white text-[22px] font-medium text-ink shadow-sm ring-1 ring-line/70 transition active:scale-[0.97] active:bg-line/50 disabled:opacity-30"
        >
          {key === 'del' ? <Icon name="backspace" size={24} /> : key}
        </button>
      ))}
    </div>
  );
}

export function AmountDisplay({ value, currency, label }: { value: string; currency: string; label: string }) {
  return (
    <div className="text-center" aria-live="polite">
      <p className="text-sm font-medium text-ink-muted">{label}</p>
      <p className="mt-1 flex items-baseline justify-center gap-2 tabular">
        <span className="text-xl font-semibold text-ink-muted">{currency}</span>
        <span className={value ? 'text-[44px] font-bold tracking-tight text-ink' : 'text-[44px] font-bold tracking-tight text-ink-muted/50'}>
          {value || '0'}
        </span>
      </p>
    </div>
  );
}
