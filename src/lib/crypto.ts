/**
 * Client-side backup encryption: AES-GCM 256 with a key derived from the user's
 * passphrase via PBKDF2-SHA-256. Salt and IV travel in the file header; the
 * passphrase and key never leave the device.
 */

export const PBKDF2_ITERATIONS = 600_000;
export const ENVELOPE_FORMAT = 'salarypots-encrypted';

export interface EncryptedEnvelope {
  format: typeof ENVELOPE_FORMAT;
  version: 1;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  createdAt: string;
  data: string;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface KeyBundle {
  key: CryptoKey;
  salt: string;
  iterations: number;
}

/** Creates a fresh key from a passphrase with a new random salt. */
export async function createKeyBundle(passphrase: string, iterations: number = PBKDF2_ITERATIONS): Promise<KeyBundle> {
  const salt = randomBytes(16);
  return { key: await deriveKey(passphrase, salt, iterations), salt: toBase64(salt), iterations };
}

export async function encryptText(plaintext: string, bundle: KeyBundle): Promise<EncryptedEnvelope> {
  const iv = randomBytes(12);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, bundle.key, new TextEncoder().encode(plaintext));
  return {
    format: ENVELOPE_FORMAT,
    version: 1,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: bundle.iterations, salt: bundle.salt },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    createdAt: new Date().toISOString(),
    data: toBase64(new Uint8Array(cipher)),
  };
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('That passphrase does not unlock this backup.');
    this.name = 'WrongPassphraseError';
  }
}

export async function decryptWithKey(envelope: EncryptedEnvelope, key: CryptoKey): Promise<string> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(envelope.cipher.iv) },
      key,
      fromBase64(envelope.data),
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new WrongPassphraseError();
  }
}

/** Derives the key from the envelope's salt and decrypts. Returns the key for reuse. */
export async function decryptWithPassphrase(
  envelope: EncryptedEnvelope,
  passphrase: string,
): Promise<{ plaintext: string; bundle: KeyBundle }> {
  const key = await deriveKey(passphrase, fromBase64(envelope.kdf.salt), envelope.kdf.iterations);
  const plaintext = await decryptWithKey(envelope, key);
  return { plaintext, bundle: { key, salt: envelope.kdf.salt, iterations: envelope.kdf.iterations } };
}

export function isEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<EncryptedEnvelope>;
  return (
    v.format === ENVELOPE_FORMAT &&
    typeof v.data === 'string' &&
    typeof v.cipher?.iv === 'string' &&
    typeof v.kdf?.salt === 'string' &&
    typeof v.kdf?.iterations === 'number'
  );
}
