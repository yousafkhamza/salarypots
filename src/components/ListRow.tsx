import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './ui/Icon';

interface ListRowProps {
  to?: string;
  onClick?: () => void;
  icon: IconName;
  title: string;
  detail?: ReactNode;
  trailing?: ReactNode;
}

export function ListRow({ to, onClick, icon, title, detail, trailing }: ListRowProps) {
  const body = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-ink">{title}</span>
        {detail && <span className="block truncate text-[13px] text-ink-muted">{detail}</span>}
      </span>
      {trailing ?? ((to || onClick) && <Icon name="chevron" size={18} className="text-ink-muted" />)}
    </>
  );
  const cls = 'flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface';
  if (to) return <Link to={to} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}
