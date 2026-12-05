/**
 * Google Drive backup using Google Identity Services (token model, no server).
 * Files live in the hidden appDataFolder, which only this app can see.
 */
import { getMeta, setMeta, deleteMeta } from '../../db/meta';
import { db } from '../../db/db';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const DRIVE_KEEP = 5;
const FILE_PREFIX = 'salarypots-backup-';

export const isDriveConfigured = CLIENT_ID.length > 0;

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void;
  callback: (resp: TokenResponse) => void;
  error_callback?: (err: { type: string; message?: string }) => void;
}

interface GoogleOAuth {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (resp: TokenResponse) => void;
        error_callback?: (err: { type: string; message?: string }) => void;
      }) => TokenClient;
      revoke: (token: string, done?: () => void) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleOAuth;
  }
}

let gisPromise: Promise<GoogleOAuth> | null = null;
let tokenClient: TokenClient | null = null;
let memoryToken: { token: string; expiresAt: number } | null = null;

function loadGis(): Promise<GoogleOAuth> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  gisPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error('Google sign-in failed to load')));
    script.onerror = () => {
      gisPromise = null;
      reject(new Error('Could not reach Google. Check your connection.'));
    };
    document.head.appendChild(script);
  });
  return gisPromise;
}

/** Token stored for up to its 1-hour life so a reload doesn't force a new sign-in popup. */
async function cachedToken(): Promise<string | null> {
  if (memoryToken && memoryToken.expiresAt > Date.now() + 60_000) return memoryToken.token;
  const row = await db.meta.get('driveToken');
  const stored = row?.value as { token: string; expiresAt: number } | undefined;
  if (stored && stored.expiresAt > Date.now() + 60_000) {
    memoryToken = stored;
    return stored.token;
  }
  return null;
}

async function storeToken(token: string, expiresIn: number): Promise<void> {
  memoryToken = { token, expiresAt: Date.now() + expiresIn * 1000 };
  await db.meta.put({ key: 'driveToken', value: memoryToken });
}

async function clearToken(): Promise<void> {
  memoryToken = null;
  await db.meta.delete('driveToken');
}

/** Must be called from a user gesture (tap) because it may open Google's popup. */
export async function connectDrive(): Promise<string> {
  if (!isDriveConfigured) throw new Error('Google Drive backup is not set up for this app.');
  const google = await loadGis();
  return new Promise((resolve, reject) => {
    const onResponse = (resp: TokenResponse) => {
      if (resp.error || !resp.access_token) {
        reject(new Error(resp.error_description || 'Google sign-in was cancelled.'));
        return;
      }
      void storeToken(resp.access_token, resp.expires_in ?? 3600).then(() => resolve(resp.access_token as string));
    };
    const onError = (err: { type: string; message?: string }) =>
      reject(new Error(err.type === 'popup_closed' ? 'Google sign-in was closed.' : err.message || 'Google sign-in failed.'));
    tokenClient ??= google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, callback: onResponse, error_callback: onError });
    tokenClient.callback = onResponse;
    tokenClient.error_callback = onError;
    tokenClient.requestAccessToken({ prompt: '' });
  });
}

export async function disconnectDrive(): Promise<void> {
  const token = await cachedToken();
  await clearToken();
  await setMeta('driveEnabled', false);
  await deleteMeta('driveError');
  if (token && window.google) window.google.accounts.oauth2.revoke(token);
}

export class DriveAuthError extends Error {
  constructor() {
    super('Google Drive needs you to sign in again.');
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(path: string, init: RequestInit = {}, interactiveToken?: string): Promise<Response> {
  const token = interactiveToken ?? (await cachedToken());
  if (!token) throw new DriveAuthError();
  const res = await fetch(path, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  if (res.status === 401 || res.status === 403) {
    await clearToken();
    throw new DriveAuthError();
  }
  if (!res.ok) throw new Error(`Google Drive error (${res.status}).`);
  return res;
}

export interface DriveFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export async function hasDriveToken(): Promise<boolean> {
  return (await cachedToken()) !== null;
}

export async function listDriveBackups(token?: string): Promise<DriveFile[]> {
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    fields: 'files(id,name,modifiedTime,size)',
    orderBy: 'modifiedTime desc',
    pageSize: '50',
    q: `name contains '${FILE_PREFIX}' and trashed = false`,
  });
  const res = await driveFetch(`${API}/files?${params}`, {}, token);
  const body = (await res.json()) as { files?: DriveFile[] };
  return body.files ?? [];
}

export async function downloadDriveBackup(fileId: string, token?: string): Promise<string> {
  const res = await driveFetch(`${API}/files/${encodeURIComponent(fileId)}?alt=media`, {}, token);
  return res.text();
}

/** Uploads a new encrypted backup and deletes copies beyond DRIVE_KEEP. */
export async function uploadDriveBackup(content: string): Promise<void> {
  const boundary = `salarypots${crypto.randomUUID()}`;
  const metadata = {
    name: `${FILE_PREFIX}${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  };
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
  await driveFetch(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const files = await listDriveBackups();
  await Promise.all(
    files.slice(DRIVE_KEEP).map((f) => driveFetch(`${API}/files/${encodeURIComponent(f.id)}`, { method: 'DELETE' })),
  );
}

export async function isDriveEnabled(): Promise<boolean> {
  return isDriveConfigured && (await getMeta('driveEnabled')) === true;
}
