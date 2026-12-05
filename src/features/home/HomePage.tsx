import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { cx } from '../../components/ui/cx';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toast-context';
import { findDailyPot, useLedger, type Ledger } from '../../db/hooks';
import { getMeta, setMeta } from '../../db/meta';
import { formatDate, lastPayday, nextPayday, relativeTime, todayISO } from '../../lib/dates';
import { safeToSpend } from '../../lib/finance';
import { convertMinor, formatMoney } from '../../lib/money';
import { isIOS, isStandalone } from '../../lib/platform';
import { latestRate } from '../../lib/rates';
import { runDriveBackup } from '../backup/autoBackup';
import { connectDrive } from '../backup/drive';
import { useBackupStatus, type BackupStatus } from '../backup/useBackupStatus';
import { accountOutlook, useRecurringData } from '../recurring/outlook';
import { PendingCards } from '../recurring/PendingCards';
import { AccountCard } from './AccountCard';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function BackupChip({ status }: { status: BackupStatus }) {
  const toast = useToast();
  if (status.driveEnabled && status.autoState === 'saving') {
    return <Chip tone="neutral" icon="cloud" label="Backing up…" to="/settings/backup" />;
  }
  if (status.driveEnabled && (status.driveError === 'signin' || status.autoState === 'needs-signin')) {
    return (
      <button
        type="button"
        onClick={async () => {
          try {
            await connectDrive();
            await runDriveBackup();
            toast({ message: 'Google Drive backup resumed', tone: 'success' });
          } catch (err) {
            toast({ message: err instanceof Error ? err.message : 'Could not reconnect', tone: 'error' });
          }
        }}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-amber-50 px-3 text-[13px] font-semibold text-amber-900 ring-1 ring-amber-200"
      >
        <Icon name="cloud" size={15} /> Tap to resume backup
      </button>
    );
  }
  if (!status.lastBackupAt) return <Chip tone="warn" icon="alert" label="Not backed up" to="/settings/backup" />;
  return (
    <Chip
      tone={status.stale ? 'warn' : 'ok'}
      icon={status.lastBackupKind === 'drive' ? 'cloud' : 'shield'}
      label={`Backed up ${relativeTime(status.lastBackupAt)}`}
      to="/settings/backup"
    />
  );
}

function Chip({ tone, icon, label, to }: { tone: 'ok' | 'warn' | 'neutral'; icon: 'cloud' | 'shield' | 'alert'; label: string; to: string }) {
  return (
    <Link
      to={to}
      className={cx(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ring-1',
        tone === 'ok' && 'bg-brand-50 text-brand-800 ring-brand-100',
        tone === 'warn' && 'bg-amber-50 text-amber-900 ring-amber-200',
        tone === 'neutral' && 'bg-white text-ink-soft ring-line',
      )}
    >
      <Icon name={icon} size={15} /> {label}
    </Link>
  );
}

function CombinedTotal({ ledger }: { ledger: Ledger }) {
  const home = ledger.settings?.homeCurrency ?? 'AED';
  if (ledger.accounts.length < 2 && ledger.accounts.every((a) => a.currency === home)) return null;
  let total = 0;
  let missing = false;
  for (const acc of ledger.accounts) {
    const bal = ledger.accountBalance(acc.id);
    const rate = latestRate(ledger.transactions, ledger.currencyOfPot, acc.currency, home, ledger.settings?.manualRates);
    if (rate === null) missing = true;
    else total += convertMinor(bal, acc.currency, home, rate);
  }
  return (
    <p className="mt-1 px-1 text-[13px] text-ink-muted">
      {missing ? (
        <>To see a combined total, <Link to="/settings/rates" className="font-semibold text-brand-700">set an exchange rate</Link> or move money between your accounts.</>
      ) : (
        <>
          All accounts ≈ <span className="font-semibold tabular text-ink-soft">{formatMoney(total, home)}</span>{' '}
          <span>approx, using your latest rate</span>
        </>
      )}
    </p>
  );
}

export function HomePage() {
  const ledger = useLedger();
  const backup = useBackupStatus();
  const navigate = useNavigate();
  const [iosNudge, setIosNudge] = useState(false);
  const recurringData = useRecurringData();

  useEffect(() => {
    if (!isIOS() || isStandalone()) return;
    void getMeta('installNudgeDismissedAt').then((at) => setIosNudge(!at || Date.now() - at > 3 * 86_400_000));
  }, []);

  if (!ledger || !ledger.settings) return null;
  const settings = ledger.settings;
  const today = todayISO();
  const daily = findDailyPot(ledger);
  const dailyCurrency = ledger.currencyOfPot(daily?.id);
  const dailyBalance = daily ? (ledger.balances.get(daily.id) ?? 0) : 0;
  const sts = safeToSpend(dailyBalance, today, settings.payday);
  const next = nextPayday(today, settings.payday);
  const cycleStart = lastPayday(today, settings.payday);
  const salaryThisCycle = ledger.transactions.some((t) => t.source === 'salary' && t.date >= cycleStart);
  const salaryDue = !salaryThisCycle && settings.salaryAmount > 0;

  return (
    <div className="pt-safe">
      <header className="flex min-h-16 items-center justify-between gap-3 pt-3">
        <div>
          <p className="text-[13px] text-ink-muted">{formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-[22px] font-bold tracking-tight text-ink">{greeting()}</h1>
        </div>
        {backup && <BackupChip status={backup} />}
      </header>

      {backup && (backup.salaryPrompt || (backup.stale && ledger.transactions.length > 0)) && (
        <Card className="mt-3 flex items-center gap-3 !border-amber-200 !bg-amber-50 p-3.5">
          <Icon name="shield" className="shrink-0 text-amber-800" />
          <p className="flex-1 text-[14px] text-amber-950">
            {backup.salaryPrompt ? 'Salary day! Save a backup?' : backup.lastBackupAt ? 'Your last backup is over a week old.' : 'You haven’t saved a backup yet.'}
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void setMeta('salaryBackupPrompt', false);
              navigate('/settings/backup');
            }}
          >
            Save backup
          </Button>
        </Card>
      )}

      {iosNudge && (
        <Card className="mt-3 flex items-start gap-3 p-3.5">
          <Icon name="phone" className="mt-0.5 shrink-0 text-brand-700" />
          <div className="flex-1">
            <p className="text-[14px] text-ink">Add SalaryPots to your Home Screen so Safari doesn’t clear your data.</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="soft" onClick={() => navigate('/settings/install')}>
                Show me how
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  void setMeta('installNudgeDismissedAt', Date.now());
                  setIosNudge(false);
                }}
              >
                Later
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="mt-4 overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900 p-5 text-white">
        <p className="text-[14px] font-medium text-brand-100">Safe to spend today</p>
        <p className="mt-1 text-[44px] font-bold leading-none tracking-tight tabular" aria-live="polite">
          {formatMoney(sts.perDay, dailyCurrency)}
        </p>
        <p className="mt-3 text-[14px] text-brand-100">
          {daily ? (
            <>
              {formatMoney(dailyBalance, dailyCurrency)} in {daily.name} · {sts.days} {sts.days === 1 ? 'day' : 'days'} until payday ({formatDate(next)})
            </>
          ) : (
            'Add a daily-spend pot to see this.'
          )}
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1 whitespace-nowrap !border-transparent !bg-white/15 !px-3 !text-[14px] !text-white hover:!bg-white/25" onClick={() => navigate('/add')}>
            Add expense
          </Button>
          <Button
            variant="secondary"
            className={cx('flex-1 whitespace-nowrap !border-transparent !px-3 !text-[14px]', salaryDue ? '!bg-white !text-brand-800' : '!bg-white/15 !text-white hover:!bg-white/25')}
            onClick={() => navigate('/salary')}
          >
            Salary received
          </Button>
        </div>
      </Card>

      {settings.splitRules.length === 0 && (
        <Card className="mt-3 flex items-center gap-3 p-3.5">
          <Icon name="salary" className="shrink-0 text-brand-700" />
          <p className="flex-1 text-[14px] text-ink">Set your salary and how it splits into pots — then one tap shares it out on payday.</p>
          <Button size="sm" variant="soft" onClick={() => navigate('/settings/salary')}>
            Set up
          </Button>
        </Card>
      )}

      <PendingCards ledger={ledger} />

      <SectionTitle
        action={
          <Link to="/pots" className="min-h-11 px-1 py-3 text-[13px] font-semibold text-brand-700">
            Manage
          </Link>
        }
      >
        Accounts
      </SectionTitle>
      <div className="space-y-3">
        {ledger.accounts.map((acc) => (
          <AccountCard
            key={acc.id}
            account={acc}
            ledger={ledger}
            until={next}
            outlook={recurringData ? accountOutlook(ledger, recurringData, acc.id, today, next) : undefined}
          />
        ))}
      </div>
      <CombinedTotal ledger={ledger} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to="/settings/accounts" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-sm font-semibold text-brand-800 hover:bg-brand-50">
          <Icon name="plus" size={18} /> Add account
        </Link>
        <Link to="/settings/recurring" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-sm font-semibold text-brand-800 hover:bg-brand-50">
          <Icon name="repeat" size={18} /> Recurring
        </Link>
      </div>
    </div>
  );
}
