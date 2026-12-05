import { useEffect, useState } from 'react';
import { ListRow } from '../../components/ListRow';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { useLedger } from '../../db/hooks';
import { ordinal, relativeTime } from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import { isStandalone, isStoragePersisted, requestPersistentStorage } from '../../lib/platform';
import { useBackupStatus } from '../backup/useBackupStatus';

export default function SettingsPage() {
  const ledger = useLedger();
  const backup = useBackupStatus();
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!ledger?.settings) return null;
  const s = ledger.settings;
  const salaryAccount = s.salaryAccountId ? ledger.accountById.get(s.salaryAccountId) : undefined;

  return (
    <>
      <PageHeader title="Settings" />

      <SectionTitle>Data protection</SectionTitle>
      <Card className="divide-y divide-line/70 overflow-hidden">
        <ListRow
          icon="shield"
          title={persisted ? 'Storage: Protected ✅' : 'Storage: Not protected ⚠️'}
          detail={persisted ? 'Your browser won’t clear SalaryPots data to save space.' : 'Tap to ask your browser to keep data. Installing the app helps.'}
          onClick={persisted ? undefined : async () => setPersisted(await requestPersistentStorage())}
          trailing={persisted ? <span /> : undefined}
        />
        <ListRow
          icon="cloud"
          to="/settings/backup"
          title="Backup & restore"
          detail={backup?.lastBackupAt ? `Last backup ${relativeTime(backup.lastBackupAt)}` : 'No backup yet'}
        />
        <ListRow icon="phone" to="/settings/install" title="Add to Home Screen" detail={isStandalone() ? 'Installed ✓' : 'Recommended — keeps your data safer'} />
      </Card>

      <SectionTitle>Money</SectionTitle>
      <Card className="divide-y divide-line/70 overflow-hidden">
        <ListRow
          icon="salary"
          to="/settings/salary"
          title="Salary, payday & split"
          detail={salaryAccount ? `${formatMoney(s.salaryAmount, salaryAccount.currency, { trimZeroFraction: true })} on the ${ordinal(s.payday)}` : 'Not set'}
        />
        <ListRow icon="wallet" to="/settings/accounts" title="Accounts & pots" detail={`${ledger.accounts.length} accounts · ${ledger.pots.length} pots`} />
        <ListRow icon="repeat" to="/settings/recurring" title="Recurring" detail="Rent, sending home, subscriptions" />
        <ListRow icon="rate" to="/settings/rates" title="Exchange rate history" />
      </Card>

      <SectionTitle>About</SectionTitle>
      <Card className="space-y-2 p-4 text-[14px] text-ink-soft">
        <p>
          <strong className="text-ink">SalaryPots</strong> is free and private. Your data never leaves your device or your own Google Drive. No accounts, no
          analytics, no trackers.
        </p>
        <p>Theme: light. Home currency: {s.homeCurrency}.</p>
        <p>
          Made by{' '}
          <a className="font-semibold text-brand-700 underline-offset-2 hover:underline" href="https://github.com/yousafkhamza" target="_blank" rel="noreferrer">
            Yousaf Hamza
          </a>
          .
        </p>
      </Card>
    </>
  );
}
