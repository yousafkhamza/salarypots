import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  back?: boolean | string;
  close?: boolean;
  action?: ReactNode;
}

/** Top bar for pages and full-screen sheets. `back` may be a fallback path. */
export function PageHeader({ title, subtitle, back, close, action }: PageHeaderProps) {
  const navigate = useNavigate();
  const goBack = () => {
    if (window.history.length > 1 && window.history.state?.idx > 0) navigate(-1);
    else navigate(typeof back === 'string' ? back : '/');
  };
  return (
    <header className="pt-safe sticky top-0 z-20 -mx-4 mb-2 bg-surface/90 px-4 backdrop-blur">
      <div className="flex min-h-14 items-center gap-2">
        {(back || close) && (
          <button
            type="button"
            onClick={goBack}
            aria-label={close ? 'Close' : 'Back'}
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-line/60"
          >
            <Icon name={close ? 'close' : 'back'} size={22} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[20px] font-bold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="truncate text-[13px] text-ink-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}
