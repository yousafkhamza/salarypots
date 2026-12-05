import { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { useConfirm } from '../../components/ui/confirm-context';
import { TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { db } from '../../db/db';
import { markBackup, setMeta } from '../../db/meta';
import { WrongPassphraseError, type EncryptedEnvelope } from '../../lib/crypto';
import { connectDrive, isDriveConfigured, listDriveBackups, downloadDriveBackup, type DriveFile } from './drive';
import { saveKeyBundle } from './keyStore';
import { decryptEnvelope, parseEnvelopeText, replaceAllData } from './restore';
import { BackupFormatError, payloadCounts, type BackupPayload } from './schema';

type Stage =
  | { kind: 'choose' }
  | { kind: 'drive-list'; files: DriveFile[]; token: string }
  | { kind: 'passphrase'; envelope: EncryptedEnvelope; source: 'file' | 'drive' }
  | { kind: 'preview'; payload: BackupPayload; source: 'file' | 'drive' };

interface RestorePanelProps {
  onRestored: () => void;
  /** Show Drive option (hidden automatically if not configured). */
  allowDrive?: boolean;
  compact?: boolean;
}

function errorText(err: unknown): string {
  if (err instanceof WrongPassphraseError || err instanceof BackupFormatError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}

export function RestorePanel({ onRestored, allowDrive = true, compact }: RestorePanelProps) {
  const [stage, setStage] = useState<Stage>({ kind: 'choose' });
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const bundleRef = useRef<Awaited<ReturnType<typeof decryptEnvelope>>['bundle']>(null);
  const confirm = useConfirm();

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    void run(async () => {
      const envelope = parseEnvelopeText(await file.text());
      setStage({ kind: 'passphrase', envelope, source: 'file' });
    });
  };

  const openDrive = () =>
    run(async () => {
      const token = await connectDrive();
      const files = await listDriveBackups(token);
      if (files.length === 0) throw new Error('No SalaryPots backups found in this Google account.');
      setStage({ kind: 'drive-list', files, token });
    });

  const pickDriveFile = (file: DriveFile, token: string) =>
    run(async () => {
      const envelope = parseEnvelopeText(await downloadDriveBackup(file.id, token));
      setStage({ kind: 'passphrase', envelope, source: 'drive' });
    });

  const unlock = (envelope: EncryptedEnvelope, source: 'file' | 'drive') =>
    run(async () => {
      const { payload, bundle } = await decryptEnvelope(envelope, { passphrase });
      bundleRef.current = bundle;
      setPassphrase('');
      setStage({ kind: 'preview', payload, source });
    });

  const restore = (payload: BackupPayload, source: 'file' | 'drive') =>
    run(async () => {
      const hasData = (await db.accounts.count()) > 0;
      if (hasData) {
        const ok = await confirm({
          title: 'Replace all data on this device?',
          body: 'Everything currently in SalaryPots on this device will be replaced by this backup. This can’t be undone.',
          confirmLabel: 'Replace',
          danger: true,
        });
        if (!ok) return;
      }
      await replaceAllData(payload);
      if (bundleRef.current) await saveKeyBundle(bundleRef.current);
      if (source === 'drive') await setMeta('driveEnabled', true);
      await markBackup(source);
      onRestored();
    });

  return (
    <div className="space-y-3">
      {stage.kind === 'choose' && (
        <div className={compact ? 'grid gap-2' : 'grid gap-3'}>
          {allowDrive && isDriveConfigured && (
            <Button variant="secondary" size="lg" full icon="cloud" loading={busy} onClick={() => void openDrive()}>
              Restore from Google Drive
            </Button>
          )}
          <Button variant="secondary" size="lg" full icon="upload" disabled={busy} onClick={() => fileInput.current?.click()}>
            Restore from backup file
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept=".salarypots,application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      )}

      {stage.kind === 'drive-list' && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-ink-soft">Choose a backup</p>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {stage.files.map((f, i) => (
              <li key={f.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void pickDriveFile(f, stage.token)}
                  className="flex min-h-14 w-full items-center justify-between px-4 text-left hover:bg-surface"
                >
                  <span>
                    <span className="block text-[15px] font-medium text-ink">
                      {new Date(f.modifiedTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                    {i === 0 && <span className="text-[13px] text-brand-700">Latest</span>}
                  </span>
                  <Icon name="chevron" className="text-ink-muted" />
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" full onClick={() => setStage({ kind: 'choose' })}>
            Back
          </Button>
        </div>
      )}

      {stage.kind === 'passphrase' && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void unlock(stage.envelope, stage.source);
          }}
        >
          <TextField
            label="Backup passphrase"
            type="password"
            autoComplete="current-password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            hint="The passphrase you chose when you set up backups."
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setStage({ kind: 'choose' })}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={!passphrase}>
              Unlock
            </Button>
          </div>
        </form>
      )}

      {stage.kind === 'preview' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="text-[15px] font-semibold text-ink">Backup from {new Date(stage.payload.exportedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {Object.entries(payloadCounts(stage.payload)).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface px-3 py-2">
                  <dt className="capitalize text-ink-muted">{k}</dt>
                  <dd className="text-lg font-semibold tabular text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setStage({ kind: 'choose' })}>
              Cancel
            </Button>
            <Button loading={busy} onClick={() => void restore(stage.payload, stage.source)}>
              Restore
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
