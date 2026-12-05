import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { MIN_PASSPHRASE_LENGTH, setPassphrase } from './keyStore';

/** Creates the backup passphrase. The key is derived and stored on this device only. */
export function PassphraseForm({ onDone, submitLabel = 'Save passphrase' }: { onDone: () => void; submitLabel?: string }) {
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const tooShort = pass.length > 0 && pass.length < MIN_PASSPHRASE_LENGTH;
  const mismatch = again.length > 0 && again !== pass;
  const valid = pass.length >= MIN_PASSPHRASE_LENGTH && pass === again && understood;

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return;
        setBusy(true);
        try {
          await setPassphrase(pass);
          setPass('');
          setAgain('');
          onDone();
        } finally {
          setBusy(false);
        }
      }}
    >
      <TextField
        label="Backup passphrase"
        type="password"
        autoComplete="new-password"
        value={pass}
        onChange={(e) => setPass(e.target.value)}
        error={tooShort ? `Use at least ${MIN_PASSPHRASE_LENGTH} characters.` : null}
        hint="A few unrelated words work well, e.g. “mango river lamp desk”."
      />
      <TextField
        label="Type it again"
        type="password"
        autoComplete="new-password"
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        error={mismatch ? 'Passphrases don’t match.' : null}
      />
      <div className="flex gap-3 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">
        <Icon name="lock" size={18} className="mt-0.5 shrink-0" />
        <p>
          Your passphrase never leaves this device. <strong>Nobody can recover it</strong> — if you forget it, your backups can’t be opened.
          Write it down somewhere safe.
        </p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink">
        <input
          type="checkbox"
          checked={understood}
          onChange={(e) => setUnderstood(e.target.checked)}
          className="h-5 w-5 rounded border-line text-brand-700 accent-brand-700"
        />
        I’ve written it down
      </label>
      <Button type="submit" size="lg" full disabled={!valid} loading={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
