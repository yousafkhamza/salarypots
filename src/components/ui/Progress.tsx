import { cx } from './cx';

export function ProgressBar({ value, className, barClass = 'bg-brand-600', label }: { value: number; className?: string; barClass?: string; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cx('h-1.5 w-full overflow-hidden rounded-full bg-line/70', className)}
    >
      <div className={cx('h-full rounded-full transition-[width] duration-500 ease-out', barClass)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 56, stroke = 6, label, className }: { value: number; size?: number; stroke?: number; label: string; className?: string }) {
  const pct = Math.min(1, Math.max(0, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cx('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${label}: ${Math.round(pct * 100)}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e3e8e7" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="text-brand-600 transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[12px] font-semibold tabular text-ink" aria-hidden="true">
        {Math.round(pct * 100)}%
      </span>
    </div>
  );
}
