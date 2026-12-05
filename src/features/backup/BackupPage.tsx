import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { useConfirm } from '../../components/ui/confirm-context';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { eraseAllData } from '../../db/actions';
import { db } from '../../db/db';
import { markBackup, setMeta } from '../../db/meta';
import { formatDate, relativeTime } from '../../lib/dates';
import { isStoragePersisted, requestPersistentStorage } from '../../lib/platform';
import { runDriveBackup } from './autoBackup';
import { connectDrive, disconnectDrive, isDriveConfigured, DRIVE_KEEP } from './drive';
import { clearKeyBundle, getKeyBundle } from './keyStore';
import { PassphraseForm } from './PassphraseForm';
import { backupFileName, buildPayload, encryptPayload, saveFile } from './payload';
import { RestorePanel } from './RestorePanel';
import { restoreSnapshot } from './restore';
import { useBackupStatus } from './useBackupStatus';

export default function BackupPage() {
  const status = useBackupStatus();
  const snapshots = useLiveQuery(() => db.snapshots.orderBy('day').reverse().toArray(), []);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [changingPass, setChangingPass] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!status) return null;

  const withBusy = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast({ message: err instanceof Error ? err.message : 'Something went wrong', tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const exportFile = () =>
    withBusy('export', async () => {
      const bundle = await getKeyBundle();
      if (!bundle) return;
      const content = await encryptPayload(await buildPayload(), bundle);
      const result = await saveFile(content, backupFileName());
      if (result === 'cancelled') return;
      await markBackup('file');
      await setMeta('salaryBackupPrompt', false);
      toast({ message: result === 'shared' ? 'Backup shared' : 'Backup file downloaded', tone: 'success' });
    });

  const enableDrive = () =>
    withBusy('drive', async () => {
      await connectDrive();
      await setMeta('driveEnabled', true);
      const ok = await runDriveBackup();
      if (ok) await setMeta('salaryBackupPrompt', false);
      toast(ok ? { message: 'Backed up to Google Drive', tone: 'success' } : { message: 'Connected. Backup will run shortly.' });
    });

  return (
    <>
      <PageHeader title="Backup & restore" back="/settings" />

      <Card className="flex items-start gap-3 p-4">
        <Icon name="shield" className="mt-0.5 shrink-0 text-brand-700" />
        <div className="text-[14px] text-ink-soft">
          <p className="font-semibold text-ink">Your data never leaves your device or your own Google Drive.</p>
          <p className="mt-1">
            Last backup: {status.lastBackupAt ? `${relativeTime(status.lastBackupAt)} (${status.lastBackupKind === 'drive' ? 'Google Drive' : 'file'})` : 'never'}.
          </p>
          <p className="mt-1">
            Storage: {persisted ? 'Protected ✅' : 'Not protected ⚠️'}
            {!persisted && (
              <button type="button" className="ml-2 font-semibold text-brand-700" onClick={async () => setPersisted(await requestPersistentStorage())}>
                Protect now
              </button>
            )}
          </p>
        </div>
      </Card>

      <SectionTitle>Encryption passphrase</SectionTitle>
      <Card className="p-4">
        {!status.hasKey || changingPass ? (
          <>
            {changingPass && <p className="mb-3 text-sm text-ink-soft">New backups will use the new passphrase. Older backups still need the old one.</p>}
            <PassphraseForm
              onDone={() => {
                setChangingPass(false);
                toast({ message: 'Passphrase saved on this device', tone: 'success' });
                if (status.driveEnabled) void runDriveBackup();
              }}
            />
            {changingPass && (
              <Button variant="ghost" full className="mt-2" onClick={() => setChangingPass(false)}>
                Cancel
              </Button>
            )}
          </>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[15px] text-ink">
              <Icon name="lock" size={18} className="text-brand-700" /> Set on this device
            </p>
            <Button variant="secondary" size="sm" onClick={() => setChangingPass(true)}>
              Change
            </Button>
          </div>
        )}
      </Card>

      {status.hasKey && (
        <>
          {isDriveConfigured && (
            <>
              <SectionTitle>Google Drive (automatic)</SectionTitle>
              <Card className="space-y-3 p-4">
                <p className="text-[14px] text-ink-soft">
                  Encrypted backups go to a hidden app folder in your own Drive, about 10 seconds after each change and when you leave the app. The latest {DRIVE_KEEP} copies are kept.
                </p>
                {status.driveEnabled ? (
                  <>
                    <p className="flex items-center gap-2 text-[15px] font-medium text-brand-800">
                      <Icon name="cloud" size={18} />
                      {status.autoState === 'saving' ? 'Backing up…' : 'Connected'}
                    </p>
                    {status.driveError && (
                      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                        {status.driveError === 'signin' ? 'Google needs you to sign in again to continue backing up.' : status.driveError}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="soft"
                        loading={busy === 'drive'}
                        onClick={() =>
                          withBusy('drive', async () => {
                            if (status.driveError === 'signin') await connectDrive();
                            const ok = await runDriveBackup();
                            if (ok) await setMeta('salaryBackupPrompt', false);
                            toast(ok ? { message: 'Backed up to Google Drive', tone: 'success' } : { message: 'Backup didn’t finish. Try again.', tone: 'error' });
                          })
                        }
                      >
                        Back up now
                      </Button>
                      <Button variant="secondary" onClick={() => void disconnectDrive()}>
                        Disconnect
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button variant="soft" icon="cloud" full loading={busy === 'drive'} onClick={() => void enableDrive()}>
                    Connect Google Drive
                  </Button>
                )}
              </Card>
            </>
          )}

          <SectionTitle>Backup file</SectionTitle>
          <Card className="space-y-3 p-4">
            <p className="text-[14px] text-ink-soft">Save an encrypted <code>.salarypots</code> file to Files, email it to yourself, or send it to another device.</p>
            <Button icon="download" full loading={busy === 'export'} onClick={() => void exportFile()}>
              Save encrypted backup
            </Button>
          </Card>
        </>
      )}

      <SectionTitle>Restore</SectionTitle>
      <Card className="p-4">
        <RestorePanel
          compact
          onRestored={() => {
            toast({ message: 'Data restored', tone: 'success' });
            navigate('/');
          }}
        />
      </Card>

      <SectionTitle>Daily snapshots on this device</SectionTitle>
      <Card className="divide-y divide-line/70 overflow-hidden">
        {!snapshots || snapshots.length === 0 ? (
          <p className="p-4 text-sm text-ink-muted">A snapshot is saved automatically once a day. The last 7 are kept.</p>
        ) : (
          snapshots.map((s, i) => (
            <div key={s.id} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
              <div>
                <p className="text-[15px] text-ink">{i === 0 ? 'Today' : formatDate(s.day, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                <p className="text-[12px] text-ink-muted">{new Date(s.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  const ok = await confirm({
                    title: `Restore to ${formatDate(s.day, { day: 'numeric', month: 'long' })}?`,
                    body: 'Everything after this snapshot will be lost.',
                    confirmLabel: 'Restore',
                    danger: true,
                  });
                  if (!ok) return;
                  await restoreSnapshot(s.id);
                  toast({ message: 'Restored', tone: 'success' });
                  navigate('/');
                }}
              >
                {i === 1 ? 'Restore to yesterday' : 'Restore'}
              </Button>
            </div>
          ))
        )}
      </Card>

      {/* TODO: QR-code device transfer (chunked, encrypted payload scanned by the new phone's camera). */}
      <SectionTitle>Move to a new phone</SectionTitle>
      <Card className="space-y-2 p-4 text-[14px] text-ink-soft">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>On this phone, tap <strong>Save encrypted backup</strong> above and send the file to your new phone (AirDrop, Nearby Share, email, WhatsApp to yourself).</li>
          <li>On the new phone, open SalaryPots and choose <strong>Restore from a backup file</strong>.</li>
          <li>Enter the same passphrase.</li>
        </ol>
        {isDriveConfigured && <p>Or simply sign in with the same Google account on the new phone and restore from Drive.</p>}
      </Card>

      <SectionTitle>Danger zone</SectionTitle>
      <Button
        variant="danger"
        full
        icon="trash"
        onClick={async () => {
          const ok = await confirm({
            title: 'Erase all data on this device?',
            body: 'Accounts, pots, history and the passphrase on this device will be deleted. Backups in Drive or files are not touched.',
            confirmLabel: 'Erase everything',
            danger: true,
          });
          if (!ok) return;
          await disconnectDrive().catch(() => undefined);
          await eraseAllData();
          await clearKeyBundle();
          await db.snapshots.clear();
          await db.meta.clear();
        }}
      >
        Erase all data
      </Button>
    </>
  );
}
