import { forwardRef } from 'react';
import { cleanAmount } from '../../lib/money';

interface AmountInputProps {
  value: string;
  currency: string;
  onChange: (value: string) => void;
  label: string;
  autoFocus?: boolean;
}

/** Big amount field: opens the phone's number keyboard, and works with a laptop keyboard. */
export const AmountInput = forwardRef<HTMLInputElement, AmountInputProps>(function AmountInput({ value, currency, onChange, label, autoFocus }, ref) {
  const id = 'amount-input';
  return (
    <div className="text-center">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      {/* The whole box focuses the field; its ring replaces the input's own focus outline. */}
      <div
        onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}
        className="mt-2 flex cursor-text items-baseline justify-center gap-2 rounded-2xl border border-line bg-white px-4 py-3 transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25">
        <span className="text-xl font-semibold text-ink-muted" aria-hidden="true">
          {currency}
        </span>
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="0"
          autoFocus={autoFocus}
          aria-describedby={`${id}-currency`}
          value={value}
          onChange={(e) => onChange(cleanAmount(e.target.value, currency))}
          className="w-full min-w-0 max-w-[12ch] bg-transparent text-left text-[44px] font-bold leading-tight tracking-tight text-ink tabular placeholder:text-ink-muted/50 outline-none focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          style={{ width: `${Math.max(1, value.length || 1) + 0.5}ch` }}
        />
        <span id={`${id}-currency`} className="sr-only">
          in {currency}
        </span>
      </div>
    </div>
  );
});
