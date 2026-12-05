import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { SelectField, TextField } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { updateSettings } from '../../db/actions';
import { useLedger, type Ledger } from '../../db/hooks';
import type { AppSettings } from '../../db/types';
import { ordinal } from '../../lib/dates';
import { CURRENCIES, parseMoney, toInputString } from '../../lib/money';
import { activeRules, validateSplit, type SplitRule } from '../../lib/split';
import { SplitEditor } from '../salary/SplitEditor';

export default function SalarySettingsPage() {
  const ledger = useLedger();
  if (!ledger?.settings) return null;
  return <SalaryForm ledger={ledger} settings={ledger.settings} />;
}

function SalaryForm({ ledger, settings }: { ledger: Ledger; settings: AppSettings }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [accountId, setAccountId] = useState(settings.salaryAccountId ?? ledger.accounts[0]?.id ?? '');
  const currency = ledger.accountById.get(accountId)?.currency ?? settings.homeCurrency;
  const [salaryText, setSalaryText] = useState(settings.salaryAmount ? toInputString(settings.salaryAmount, currency) : '');
  const [payday, setPayday] = useState(settings.payday);
  const [homeCurrency, setHomeCurrency] = useState(settings.homeCurrency);
  const [rules, setRules] = useState<SplitRule[]>(settings.splitRules);
  const salary = parseMoney(salaryText, currency) ?? 0;
  // Any account in the salary's currency can receive a share (e.g. two UAE banks).
  const pots = ledger.pots
    .filter((p) => ledger.accountById.get(p.accountId)?.currency === currency)
    .sort((a, b) => Number(b.accountId === accountId) - Number(a.accountId === accountId))
    .map((p) => ({ ...p, accountName: ledger.accountById.get(p.accountId)?.name }));
  const active = activeRules(rules).filter((r) => pots.some((p) => p.id === r.potId));
  const validation = validateSplit(salary, active);

  return (
    <>
      <PageHeader title="Salary & split" back="/settings" />
      <Card className="space-y-4 p-4">
        {ledger.accounts.length > 1 && (
          <SelectField label="Salary arrives in" value={accountId} onChange={(e) => { setAccountId(e.target.value); setRules([]); }}>
            {ledger.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.currency}
              </option>
            ))}
          </SelectField>
        )}
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <TextField label="Monthly salary" inputMode="decimal" value={salaryText} onChange={(e) => setSalaryText(e.target.value)} suffix={currency} />
          <SelectField label="Payday" value={payday} onChange={(e) => setPayday(Number(e.target.value))} className="w-28">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {ordinal(d)}
              </option>
            ))}
          </SelectField>
        </div>
        <SelectField label="Home currency (for combined totals)" value={homeCurrency} onChange={(e) => setHomeCurrency(e.target.value)}>
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} — {c.name}
            </option>
          ))}
        </SelectField>
      </Card>
      <SectionTitle>Split rules</SectionTitle>
      {pots.some((p) => p.accountId !== accountId) && (
        <p className="-mt-1 mb-3 text-[13px] text-ink-muted">Pots in your other {currency} accounts can get a share too. On salary day we’ll remind you which bank transfers to make.</p>
      )}
      <SplitEditor key={accountId} pots={pots} currency={currency} salary={salary} rules={rules} onChange={setRules} />
      <Button
        className="mt-6"
        size="lg"
        full
        disabled={!validation.ok}
        onClick={async () => {
          await updateSettings({ salaryAccountId: accountId, salaryAmount: salary, payday, homeCurrency, splitRules: active });
          navigate('/settings');
          toast({ message: 'Salary settings saved', tone: 'success' });
        }}
      >
        Save
      </Button>
    </>
  );
}
