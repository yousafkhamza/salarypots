import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PotDot } from '../../components/PotDot';
import { Button } from '../../components/ui/Button';
import { useConfirm } from '../../components/ui/confirm-context';
import { Card, SectionTitle } from '../../components/ui/Card';
import { SelectField, TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { addIncome, deleteAccount, saveAccount, savePot } from '../../db/actions';
import { useLedger, type Ledger } from '../../db/hooks';
import type { Account } from '../../db/types';
import { todayISO } from '../../lib/dates';
import { CURRENCIES, formatMoney, parseMoney } from '../../lib/money';

export default function AccountsPage() {
  const ledger = useLedger();
  const [adding, setAdding] = useState(false);
  if (!ledger) return null;
  return (
    <>
      <PageHeader title="Accounts & pots" back="/settings" />
      {ledger.accounts.map((acc) => (
        <AccountSection key={acc.id} account={acc} ledger={ledger} />
      ))}
      <div className="mt-6">
        {adding ? (
          <AccountForm ledger={ledger} onDone={() => setAdding(false)} />
        ) : (
          <Button variant="soft" full icon="plus" onClick={() => setAdding(true)}>
            Add account
          </Button>
        )}
      </div>
    </>
  );
}

function AccountSection({ account, ledger }: { account: Account; ledger: Ledger }) {
  const [editing, setEditing] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();
  const pots = ledger.pots.filter((p) => p.accountId === account.id);
  const has = (name: string) => pots.some((p) => p.name.trim().toLowerCase() === name.toLowerCase());
  const missing = [
    { name: 'Savings', color: 'lime' as const },
    { name: 'Emergency fund', color: 'rose' as const },
  ].filter((m) => !has(m.name) && !(m.name === 'Emergency fund' && has('Emergency')));
  return (
    <section>
      <SectionTitle
        action={
          <button type="button" className="min-h-11 px-1 text-[13px] font-semibold text-brand-700" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        }
      >
        {account.name} · {account.currency}
      </SectionTitle>
      {editing && (
        <div className="mb-2">
          <AccountForm ledger={ledger} account={account} onDone={() => setEditing(false)} />
          <Button
            variant="danger"
            full
            icon="trash"
            className="mt-2"
            onClick={async () => {
              const ok = await confirm({ title: `Delete ${account.name}?`, body: 'Its pots will be deleted too.', confirmLabel: 'Delete', danger: true });
              if (!ok) return;
              const done = await deleteAccount(account.id);
              toast(done ? { message: 'Account deleted' } : { message: 'This account has history or receives your salary, so it can’t be deleted.', tone: 'error', durationMs: 5000 });
            }}
          >
            Delete account
          </Button>
        </div>
      )}
      <Card className="divide-y divide-line/70 overflow-hidden">
        {pots.map((p) => (
          <Link key={p.id} to={`/pot/${p.id}/edit`} className="flex min-h-14 items-center gap-3 px-4 hover:bg-surface">
            <PotDot color={p.color} />
            <span className="flex-1 truncate text-[15px] text-ink">{p.name}</span>
            <span className="text-sm tabular text-ink-muted">{formatMoney(ledger.balances.get(p.id) ?? 0, account.currency)}</span>
            <Icon name="chevron" size={18} className="text-ink-muted" />
          </Link>
        ))}
        {missing.length > 0 && (
          <button
            type="button"
            className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] font-semibold text-brand-700 hover:bg-brand-50"
            onClick={async () => {
              for (const m of missing) await savePot({ accountId: account.id, name: m.name, kind: 'savings', color: m.color });
              toast({ message: `Added ${missing.map((m) => m.name).join(' & ')} to ${account.name}`, tone: 'success' });
            }}
          >
            <Icon name="target" size={18} /> Add {missing.map((m) => m.name).join(' & ')}
          </button>
        )}
        <Link to={`/pot/new?account=${account.id}`} className="flex min-h-14 items-center gap-3 px-4 text-[15px] font-semibold text-brand-700 hover:bg-brand-50">
          <Icon name="plus" size={18} /> New pot in {account.name}
        </Link>
      </Card>
    </section>
  );
}

function AccountForm({ ledger, account, onDone }: { ledger: Ledger; account?: Account; onDone: () => void }) {
  const [name, setName] = useState(account?.name ?? '');
  const [currency, setCurrency] = useState(account?.currency ?? ledger.settings?.homeCurrency ?? 'AED');
  const [openingText, setOpeningText] = useState('');
  const opening = openingText.trim() ? parseMoney(openingText, currency) : 0;
  const used = account
    ? ledger.transactions.some((t) => [t.potId, t.fromPotId, t.toPotId].some((id) => id && ledger.potById.get(id)?.accountId === account.id))
    : false;
  return (
    <Card className="space-y-3 p-4">
      <TextField label="Bank name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. HDFC" />
      <SelectField label="Currency" value={currency} disabled={used} onChange={(e) => setCurrency(e.target.value)} hint={used ? 'Currency can’t change once an account has history.' : undefined}>
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} — {c.name}
          </option>
        ))}
      </SelectField>
      {!account && (
        <TextField
          label="Current balance (optional)"
          inputMode="decimal"
          placeholder="0.00"
          value={openingText}
          suffix={currency}
          onChange={(e) => setOpeningText(e.target.value)}
          error={opening === null ? 'Enter a valid amount.' : null}
          hint="What the bank shows today. It goes into the account’s first pot."
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button
          disabled={!name.trim() || opening === null}
          onClick={async () => {
            const id = await saveAccount({ id: account?.id, name, currency });
            if (!account) {
              const potId = await savePot({ accountId: id, name: 'Main', kind: 'other', color: 'slate' });
              if (opening) await addIncome(potId, opening, todayISO(), 'Opening balance');
            }
            onDone();
          }}
        >
          Save
        </Button>
      </div>
    </Card>
  );
}
