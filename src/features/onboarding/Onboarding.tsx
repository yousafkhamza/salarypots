import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { PotDot } from '../../components/PotDot';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { cx } from '../../components/ui/cx';
import { SelectField, TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toast-context';
import { completeOnboarding } from '../../db/actions';
import { newId } from '../../db/db';
import { setMeta } from '../../db/meta';
import type { PotColor, PotKind } from '../../db/types';
import { ordinal } from '../../lib/dates';
import { CURRENCIES, currencyGroupLabel, currencyRegion, parseMoney } from '../../lib/money';
import { requestPersistentStorage } from '../../lib/platform';
import { activeRules, validateSplit, type SplitRule } from '../../lib/split';
import { runDriveBackup } from '../backup/autoBackup';
import { connectDrive, isDriveConfigured } from '../backup/drive';
import { PassphraseForm } from '../backup/PassphraseForm';
import { RestorePanel } from '../backup/RestorePanel';
import { InstallGuide } from '../install/InstallGuide';
import { SplitEditor } from '../salary/SplitEditor';
import { defaultRules, SALARY_ACCOUNT_PRESETS, SECOND_ACCOUNT_PRESETS } from './presets';

const STEPS = ['welcome', 'currency', 'accounts', 'pots', 'salary', 'install', 'backup'] as const;
type Step = (typeof STEPS)[number];

interface DraftAccount {
  id: string;
  name: string;
  currency: string;
  /** Current bank balance, optional. */
  openingText: string;
}

interface DraftPot {
  id: string;
  accountId: string;
  name: string;
  kind: PotKind;
  color: PotColor;
  share: number;
  enabled: boolean;
}

const SECOND_CURRENCY: Record<string, string> = { AED: 'INR', SAR: 'INR', QAR: 'INR', KWD: 'INR', OMR: 'INR', BHD: 'INR' };

function StepFrame({ step, title, lead, children, footer, onBack }: { step: Step; title: string; lead?: ReactNode; children: ReactNode; footer: ReactNode; onBack?: () => void }) {
  const index = STEPS.indexOf(step);
  return (
    <div className="anim-sheet mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-6">
      <div className="pt-safe flex min-h-14 items-center gap-2">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-line/60">
            <Icon name="back" size={22} />
          </button>
        ) : (
          <span className="h-11 w-11" />
        )}
        <div className="flex flex-1 justify-center gap-1.5" aria-label={`Step ${index} of ${STEPS.length - 1}`}>
          {STEPS.slice(1).map((s, i) => (
            <span key={s} className={cx('h-1.5 rounded-full transition-all', i < index ? 'w-6 bg-brand-600' : 'w-1.5 bg-line')} />
          ))}
        </div>
        <span className="h-11 w-11" />
      </div>
      <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-ink">{title}</h1>
      {lead && <p className="mt-2 text-[15px] text-ink-soft">{lead}</p>}
      <div className="mt-6 flex-1">{children}</div>
      <div className="mt-6 space-y-2">{footer}</div>
    </div>
  );
}

export default function Onboarding() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState<Step>('welcome');
  const [homeCurrency, setHomeCurrency] = useState('AED');
  const [accounts, setAccounts] = useState<DraftAccount[]>([]);
  const [pots, setPots] = useState<DraftPot[]>([]);
  const [salaryText, setSalaryText] = useState('');
  const [payday, setPayday] = useState(25);
  const [rules, setRules] = useState<SplitRule[]>([]);
  /** The user chose "Skip for now" on the salary step: save no salary or split. */
  const [salarySkipped, setSalarySkipped] = useState(false);
  const [hasKey, setHasKey] = useState(false);
  const [driveOn, setDriveOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);

  const go = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  const back = () => go(STEPS[Math.max(0, STEPS.indexOf(step) - 1)] ?? 'welcome');

  const salaryAccount = accounts[0];
  const salary = salaryAccount ? (parseMoney(salaryText, salaryAccount.currency) ?? 0) : 0;
  // Every account in the salary's currency can take a share of the split.
  const salaryPots = useMemo(
    () =>
      pots
        .filter((p) => p.enabled && p.name.trim() && accounts.find((a) => a.id === p.accountId)?.currency === salaryAccount?.currency)
        .sort((a, b) => Number(b.accountId === salaryAccount?.id) - Number(a.accountId === salaryAccount?.id))
        .map((p) => ({ ...p, accountName: accounts.find((a) => a.id === p.accountId)?.name })),
    [pots, accounts, salaryAccount],
  );

  const startAccounts = () => {
    if (accounts.length === 0) {
      setAccounts([{ id: newId(), name: '', currency: homeCurrency, openingText: '' }]);
    } else {
      setAccounts((list) => list.map((a, i) => (i === 0 ? { ...a, currency: homeCurrency } : a)));
    }
    go('accounts');
  };

  /** Currencies in account order; the salary account's currency comes first. */
  const sides = [...new Set(accounts.map((a) => a.currency))];
  const currencyOfAccount = (id: string) => accounts.find((a) => a.id === id)?.currency;

  /**
   * Default pots come once per currency (the salary's currency, then each other one), not per bank.
   * Extra banks get no pots of their own; the user ties pots to them with "Kept in", and any
   * bank left without a pot gets a plain "Main" pot when setup finishes.
   */
  const startPots = () => {
    setPots((current) => {
      const kept = current.filter((p) => accounts.some((a) => a.id === p.accountId));
      const additions: DraftPot[] = [];
      sides.forEach((cur, i) => {
        if (kept.some((p) => currencyOfAccount(p.accountId) === cur)) return;
        const anchor = accounts.find((a) => a.currency === cur);
        if (!anchor) return;
        const presets = i === 0 ? SALARY_ACCOUNT_PRESETS : SECOND_ACCOUNT_PRESETS;
        presets.forEach((p) => additions.push({ id: newId(), accountId: anchor.id, name: p.name, kind: p.kind, color: p.color, share: p.share, enabled: p.enabled }));
      });
      return [...kept, ...additions];
    });
    go('pots');
  };

  const startSalary = () => {
    const ids = new Set(salaryPots.map((p) => p.id));
    const sameSet = rules.length === ids.size && rules.every((r) => ids.has(r.potId));
    if (!sameSet) setRules(defaultRules(salaryPots));
    go('salary');
  };

  const finish = async () => {
    if (!salaryAccount) return;
    setBusy(true);
    try {
      const chosen = pots.filter((p) => p.enabled && p.name.trim());
      // Banks with no pot tied to them get one plain "Main" pot so their money has a home.
      const mains: DraftPot[] = accounts
        .filter((a) => !chosen.some((p) => p.accountId === a.id))
        .map((a) => ({ id: newId(), accountId: a.id, name: 'Main', kind: 'other', color: 'slate', share: 0, enabled: true }));
      const enabled = [...chosen, ...mains];
      const openingBalances = accounts.flatMap((a) => {
        const amount = parseMoney(a.openingText, a.currency) ?? 0;
        const mine = enabled.filter((p) => p.accountId === a.id);
        const pot = mine.find((p) => p.kind === 'daily') ?? mine[0];
        return amount > 0 && pot ? [{ potId: pot.id, amount }] : [];
      });
      await completeOnboarding({
        openingBalances,
        homeCurrency,
        accounts: accounts.map((a) => ({ id: a.id, currency: a.currency, name: a.name.trim() || 'Account' })),
        pots: enabled.map((p) => ({ id: p.id, accountId: p.accountId, name: p.name.trim(), kind: p.kind, color: p.color })),
        payday,
        salaryAmount: salarySkipped ? 0 : salary,
        salaryAccountId: salaryAccount.id,
        splitRules: salarySkipped ? [] : activeRules(rules).filter((r) => enabled.some((p) => p.id === r.potId)),
      });
      await setMeta('persistRequested', true);
      await requestPersistentStorage();
      if (driveOn) void runDriveBackup();
      navigate('/', { replace: true });
      toast({ message: 'You’re all set. Welcome to SalaryPots!', tone: 'success' });
    } finally {
      setBusy(false);
    }
  };

  if (step === 'welcome') {
    return (
      <div className="anim-fade mx-auto flex min-h-dvh max-w-lg flex-col px-6 pb-8">
        <div className="pt-safe flex flex-1 flex-col justify-center">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={64} height={64} className="mb-6 rounded-2xl shadow-card" />
          <h1 className="text-[32px] font-bold leading-tight tracking-tight text-ink">
            Split your salary
            <br />
            into pots.
          </h1>
          <p className="mt-3 text-[17px] text-ink-soft">
            One salary, all your bank accounts in any currency, and a pot for everything: daily spend, rent, family, your next trip.
          </p>
          <ul className="mt-8 space-y-3 text-[15px] text-ink">
            {[
              ['lock', 'Private by design. No sign-up, no tracking — your data stays on your device.'],
              ['wallet', 'Know what’s safe to spend today, every day until payday.'],
              ['shield', 'Encrypted backups to your own Google Drive or a file.'],
            ].map(([icon, text]) => (
              <li key={text} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={icon as 'lock'} size={18} />
                </span>
                <span className="pt-1.5">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-8 space-y-3">
          <Button size="lg" full onClick={() => go('currency')}>
            Get started
          </Button>
          {restoreOpen ? (
            <Card className="p-4">
              <p className="mb-3 text-[15px] font-semibold text-ink">Restore your data</p>
              <RestorePanel onRestored={() => navigate('/', { replace: true })} />
            </Card>
          ) : (
            <Button variant="ghost" size="lg" full icon="history" onClick={() => setRestoreOpen(true)}>
              {isDriveConfigured ? 'Restore from Google Drive or a file' : 'Restore from a backup file'}
            </Button>
          )}
          <p className="pt-2 text-center text-xs text-ink-muted">Free forever · By Yousaf Hamza</p>
        </div>
      </div>
    );
  }

  if (step === 'currency') {
    return (
      <StepFrame
        step={step}
        onBack={back}
        title="What currency are you paid in?"
        lead="Totals across accounts are shown in this currency."
        footer={<Button size="lg" full onClick={startAccounts}>Continue</Button>}
      >
        <div role="radiogroup" aria-label="Home currency" className="grid grid-cols-2 gap-2">
          {CURRENCIES.map((c) => (
            <button
              key={c.code}
              type="button"
              role="radio"
              aria-checked={homeCurrency === c.code}
              onClick={() => setHomeCurrency(c.code)}
              className={cx(
                'flex min-h-14 flex-col items-start justify-center rounded-2xl border px-3.5 text-left transition',
                homeCurrency === c.code ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-line bg-white hover:border-brand-200',
              )}
            >
              <span className="text-[15px] font-semibold text-ink">{c.code}</span>
              <span className="text-[12px] text-ink-muted">{c.name}</span>
            </button>
          ))}
        </div>
      </StepFrame>
    );
  }

  if (step === 'accounts') {
    const valid = accounts.every((a) => a.name.trim().length > 0 && (!a.openingText.trim() || parseMoney(a.openingText, a.currency) !== null));
    return (
      <StepFrame
        step={step}
        onBack={back}
        title="Your bank accounts"
        lead="Add every account your money lives in — as many as you have. Your salary arrives in the first one."
        footer={<Button size="lg" full disabled={!valid} onClick={startPots}>Continue</Button>}
      >
        <div className="space-y-3">
          {accounts.map((acc, i) => (
            <Card key={acc.id} className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-brand-800">{i === 0 ? 'Salary account' : `Account ${i + 1}`}</p>
                {i > 0 && (
                  <button type="button" className="min-h-11 px-2 text-sm font-medium text-red-700" onClick={() => setAccounts((l) => l.filter((a) => a.id !== acc.id))}>
                    Remove
                  </button>
                )}
              </div>
              <TextField
                label="Bank name"
                value={acc.name}
                placeholder={i === 0 ? 'e.g. Emirates NBD' : acc.currency === 'INR' ? 'e.g. SBI, HDFC, Federal Bank' : 'e.g. ADCB'}
                maxLength={40}
                onChange={(e) => setAccounts((l) => l.map((a) => (a.id === acc.id ? { ...a, name: e.target.value } : a)))}
              />
              <SelectField label="Currency" value={acc.currency} onChange={(e) => setAccounts((l) => l.map((a) => (a.id === acc.id ? { ...a, currency: e.target.value } : a)))}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Current balance (optional)"
                inputMode="decimal"
                placeholder="0.00"
                value={acc.openingText}
                suffix={acc.currency}
                hint="What the bank shows today. Skip it to start from zero."
                error={acc.openingText.trim() && parseMoney(acc.openingText, acc.currency) === null ? 'Enter a valid amount.' : null}
                onChange={(e) => setAccounts((l) => l.map((a) => (a.id === acc.id ? { ...a, openingText: e.target.value } : a)))}
              />
            </Card>
          ))}
          <div className="grid gap-2">
            {[...new Set([homeCurrency, SECOND_CURRENCY[homeCurrency]].filter(Boolean) as string[])].map((cur) => (
              <Button key={cur} variant="soft" icon="plus" full onClick={() => setAccounts((l) => [...l, { id: newId(), name: '', currency: cur, openingText: '' }])}>
                Add {currencyRegion(cur)} account ({cur})
              </Button>
            ))}
          </div>
          <p className="text-center text-[13px] text-ink-muted">Add as many as you have. Pots are set up once per currency, not per bank, so extra banks don’t add extra pots.</p>
        </div>
      </StepFrame>
    );
  }

  if (step === 'pots') {
    const salaryHasDaily = pots.some((p) => p.enabled && p.kind === 'daily' && currencyOfAccount(p.accountId) === salaryAccount?.currency);
    const anyPot = pots.some((p) => p.enabled && p.name.trim());
    return (
      <StepFrame
        step={step}
        onBack={back}
        title="Create your pots"
        lead={
          sides.length > 1
            ? 'Pots are grouped by currency, not by bank. Rename, switch off or add your own, and choose which bank each pot is kept in.'
            : 'Pots are buckets for your money. Rename, switch off, or add your own.'
        }
        footer={
          <>
            {!salaryHasDaily && <p className="text-center text-[13px] text-amber-800">Keep a daily-spend pot — it powers “Safe to spend today”.</p>}
            <Button size="lg" full disabled={!anyPot} onClick={startSalary}>
              Continue
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {sides.map((cur) => {
            const banks = accounts.filter((a) => a.currency === cur);
            const sidePots = pots.filter((p) => currencyOfAccount(p.accountId) === cur);
            const bare = banks.filter((b) => !sidePots.some((p) => p.enabled && p.name.trim() && p.accountId === b.id));
            return (
              <section key={cur}>
                <h2 className="mb-2 flex items-baseline justify-between text-sm font-semibold text-ink-soft">
                  <span>{currencyGroupLabel(cur)}</span>
                  <span className="text-[12px] font-normal text-ink-muted">
                    {banks.length} {banks.length === 1 ? 'bank' : 'banks'}
                  </span>
                </h2>
                <ul className="space-y-2">
                  {sidePots.map((p) => (
                    <li key={p.id} className={cx('rounded-2xl border bg-white p-2 pl-3', p.enabled ? 'border-line' : 'border-dashed border-line opacity-60')}>
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={p.enabled}
                          aria-label={`Use ${p.name || 'pot'}`}
                          onChange={(e) => setPots((l) => l.map((x) => (x.id === p.id ? { ...x, enabled: e.target.checked } : x)))}
                          className="h-5 w-5 shrink-0 accent-brand-700"
                        />
                        <PotDot color={p.color} />
                        <input
                          value={p.name}
                          aria-label="Pot name"
                          placeholder="Pot name"
                          maxLength={40}
                          onChange={(e) => setPots((l) => l.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)))}
                          className="min-h-11 w-0 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-[16px] text-ink focus:bg-surface focus:outline-none"
                        />
                        {p.kind === 'daily' && <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-800">Daily</span>}
                      </div>
                      {banks.length > 1 && (
                        <label className="mb-1 ml-[52px] mr-1 flex min-w-0 items-center gap-2 text-[13px] text-ink-muted">
                          <span className="shrink-0">Kept in</span>
                          <select
                            value={p.accountId}
                            aria-label={`Bank for ${p.name || 'pot'}`}
                            onChange={(e) => setPots((l) => l.map((x) => (x.id === p.id ? { ...x, accountId: e.target.value } : x)))}
                            className="min-h-9 w-0 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 text-[13px] text-ink-soft focus:border-brand-500 focus:outline-none"
                          >
                            {banks.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name || 'Account'}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
                {bare.length > 0 && sidePots.some((p) => p.enabled) && (
                  <p className="mt-2 text-[13px] text-ink-muted">
                    {bare.map((b) => b.name || 'Account').join(', ')} {bare.length === 1 ? 'gets' : 'each get'} a plain “Main” pot.
                  </p>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  icon="plus"
                  className="mt-1"
                  onClick={() => setPots((l) => [...l, { id: newId(), accountId: banks[0]?.id ?? '', name: '', kind: 'other', color: 'slate', share: 0, enabled: true }])}
                >
                  {sides.length > 1 ? `Add ${currencyRegion(cur)} pot` : 'Add pot'}
                </Button>
              </section>
            );
          })}
        </div>
      </StepFrame>
    );
  }

  if (step === 'salary' && salaryAccount) {
    const validation = validateSplit(salary, activeRules(rules));
    return (
      <StepFrame
        step={step}
        onBack={back}
        title="Salary & split"
        lead={`When your salary lands in ${salaryAccount.name}, it’s shared out to these pots.`}
        footer={
          <>
            <Button
              size="lg"
              full
              disabled={!validation.ok}
              onClick={() => {
                setSalarySkipped(false);
                go('install');
              }}
            >
              Continue
            </Button>
            <Button
              size="lg"
              full
              variant="ghost"
              onClick={() => {
                setSalarySkipped(true);
                go('install');
              }}
            >
              Skip for now
            </Button>
            <p className="text-center text-[13px] text-ink-muted">You can set your salary and split later in Settings. Payday stays {ordinal(payday)} for “safe to spend”.</p>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <TextField
              label="Monthly salary"
              inputMode="decimal"
              placeholder="0.00"
              value={salaryText}
              onChange={(e) => setSalaryText(e.target.value)}
              suffix={salaryAccount.currency}
              error={salaryText && parseMoney(salaryText, salaryAccount.currency) === null ? 'Enter a valid amount.' : null}
            />
            <SelectField label="Payday" value={payday} onChange={(e) => setPayday(Number(e.target.value))} className="w-28">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {ordinal(d)}
                </option>
              ))}
            </SelectField>
          </div>
          {payday > 28 && <p className="text-[13px] text-ink-muted">In shorter months we’ll use the last day of the month.</p>}
          <SplitEditor key={salaryPots.map((p) => p.id).join()} pots={salaryPots} currency={salaryAccount.currency} salary={salary} rules={rules} onChange={setRules} />
        </div>
      </StepFrame>
    );
  }

  if (step === 'install') {
    return (
      <StepFrame
        step={step}
        onBack={back}
        title="Add it to your Home Screen"
        lead="It opens like an app, works offline, and keeps your data safe from browser clean-ups."
        footer={
          <Button size="lg" full onClick={() => go('backup')}>
            Continue
          </Button>
        }
      >
        <InstallGuide />
      </StepFrame>
    );
  }

  return (
    <StepFrame
      step="backup"
      onBack={back}
      title="Protect your data"
      lead="Backups are encrypted on this device with a passphrase only you know."
      footer={
        <>
          <Button size="lg" full loading={busy} onClick={() => void finish()} variant={hasKey ? 'primary' : 'secondary'}>
            {hasKey ? 'Finish setup' : 'Skip for now'}
          </Button>
          {!hasKey && <p className="text-center text-[13px] text-ink-muted">You can set up backups later in Settings.</p>}
        </>
      }
    >
      {!hasKey ? (
        <PassphraseForm onDone={() => setHasKey(true)} submitLabel="Turn on encrypted backups" />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-brand-50 p-4 text-brand-900">
            <Icon name="check" className="shrink-0" />
            <p className="text-[15px]">Passphrase saved on this device.</p>
          </div>
          {isDriveConfigured && (
            <Card className="p-4">
              <p className="font-semibold text-ink">Automatic Google Drive backup</p>
              <p className="mt-1 text-[14px] text-ink-soft">
                Saved to a hidden app folder in <em>your</em> Drive. We can’t see it — and Google only sees encrypted data.
              </p>
              {driveOn ? (
                <p className="mt-3 flex items-center gap-2 text-[15px] font-medium text-brand-800">
                  <Icon name="cloud" size={18} /> Connected
                </p>
              ) : (
                <Button
                  className="mt-3"
                  variant="soft"
                  icon="cloud"
                  full
                  onClick={async () => {
                    try {
                      await connectDrive();
                      await setMeta('driveEnabled', true);
                      setDriveOn(true);
                    } catch (err) {
                      toast({ message: err instanceof Error ? err.message : 'Could not connect', tone: 'error' });
                    }
                  }}
                >
                  Connect Google Drive
                </Button>
              )}
            </Card>
          )}
        </div>
      )}
    </StepFrame>
  );
}
