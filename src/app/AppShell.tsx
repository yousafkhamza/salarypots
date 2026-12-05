import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../components/ui/Icon';
import { cx } from '../components/ui/cx';
import { haptic } from '../lib/platform';

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/pots', label: 'Pots', icon: 'pots' },
  { to: '/activity', label: 'Activity', icon: 'activity' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export function AppShell() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <main id="main" className="px-4 pb-32">
        <Outlet />
        <footer className="mt-10 text-center text-xs text-ink-muted">
          SalaryPots · By{' '}
          <a className="underline-offset-2 hover:underline" href="https://github.com/yousafkhamza" target="_blank" rel="noreferrer">
            Yousaf Hamza
          </a>
        </footer>
      </main>

      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/80 bg-white/95 backdrop-blur">
        <div className="relative mx-auto grid max-w-lg grid-cols-5 items-center">
          {TABS.slice(0, 2).map((t) => (
            <Tab key={t.to} {...t} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              aria-label="Quick add expense"
              onClick={() => {
                haptic(10);
                navigate('/add');
              }}
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lift transition active:scale-95 hover:bg-brand-800"
            >
              <Icon name="plus" size={28} strokeWidth={2.2} />
            </button>
          </div>
          {TABS.slice(2).map((t) => (
            <Tab key={t.to} {...t} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function Tab({ to, label, icon }: { to: string; label: string; icon: IconName }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cx(
          'flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors',
          isActive ? 'text-brand-700' : 'text-ink-muted hover:text-ink',
        )
      }
    >
      <Icon name={icon} size={22} />
      {label}
    </NavLink>
  );
}

/** Full-screen layout for sheets (quick add, salary, transfer…). */
export function SheetLayout() {
  return (
    <div className="anim-sheet mx-auto min-h-dvh max-w-lg px-4 pb-10">
      <Outlet />
    </div>
  );
}
