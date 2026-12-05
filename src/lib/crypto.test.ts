import { describe, expect, it } from 'vitest';
import { createKeyBundle, decryptWithKey, decryptWithPassphrase, encryptText, isEnvelope, WrongPassphraseError } from './crypto';

const FAST = 1000; // keep tests quick; production uses PBKDF2_ITERATIONS

describe('backup encryption', () => {
  it('round-trips with the passphrase', async () => {
    const bundle = await createKeyBundle('correct horse battery staple', FAST);
    const text = JSON.stringify({ hello: 'world', amount: 123456, emoji: '🏝️' });
    const envelope = await encryptText(text, bundle);
    expect(isEnvelope(envelope)).toBe(true);
    expect(envelope.data).not.toContain('hello');
    const { plaintext } = await decryptWithPassphrase(envelope, 'correct horse battery staple');
    expect(plaintext).toBe(text);
  });

  it('round-trips with the stored key and uses a fresh IV each time', async () => {
    const bundle = await createKeyBundle('pass', FAST);
    const a = await encryptText('same', bundle);
    const b = await encryptText('same', bundle);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
    expect(a.kdf.salt).toBe(b.kdf.salt);
    expect(await decryptWithKey(b, bundle.key)).toBe('same');
  });

  it('rejects a wrong passphrase', async () => {
    const bundle = await createKeyBundle('right', FAST);
    const envelope = await encryptText('secret', bundle);
    await expect(decryptWithPassphrase(envelope, 'wrong')).rejects.toBeInstanceOf(WrongPassphraseError);
  });

  it('detects tampering', async () => {
    const bundle = await createKeyBundle('right', FAST);
    const envelope = await encryptText('secret', bundle);
    const tampered = { ...envelope, data: envelope.data.slice(0, -4) + 'AAAA' };
    await expect(decryptWithKey(tampered, bundle.key)).rejects.toBeInstanceOf(WrongPassphraseError);
  });

  it('recognises envelopes', () => {
    expect(isEnvelope({})).toBe(false);
    expect(isEnvelope(null)).toBe(false);
    expect(isEnvelope({ format: 'other' })).toBe(false);
  });
});
