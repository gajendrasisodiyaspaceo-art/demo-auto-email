/**
 * Local storage layer — replaces backend entirely.
 * All data lives on the device in AsyncStorage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Types ────────────────────────────────────────────────────────────────────

export type EmailRow = {
  id: number;
  email: string;
  company: string;
  role: string;
  status: 'pending' | 'sent' | 'failed';
  created_at: string;
  sent_at: string | null;
};

export type HistoryRow = {
  id: number;
  email_id: number;
  email: string;
  company: string;
  role: string;
  status: 'sent' | 'failed';
  mode: 'real' | 'dry_run';
  error_message: string;
  sent_at: string;
};

export type Template = {
  subject: string;
  body: string;
  resume_uri: string;   // local file URI
  resume_name: string;  // filename to show in UI
};

export type Settings = {
  sender_name: string;
  send_time: string;     // "HH:MM"
  timezone: string;
  last_run_date: string; // "YYYY-MM-DD" in `timezone` — guards against double auto-send per day
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;   // ms timestamp
  email: string;
  name: string;
};

// ─── Keys ─────────────────────────────────────────────────────────────────────

const KEYS = {
  emails:   '@im_emails',
  history:  '@im_history',
  template: '@im_template',
  settings: '@im_settings',
  auth:     '@im_auth',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function readJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJSON(key: string, value: any) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

// ─── Emails ───────────────────────────────────────────────────────────────────

export async function listEmails(status?: EmailRow['status']): Promise<EmailRow[]> {
  const all = await readJSON<EmailRow[]>(KEYS.emails, []);
  const sorted = [...all].reverse(); // newest first
  return status ? sorted.filter(r => r.status === status) : sorted;
}

export async function addEmail(data: { email: string; company?: string; role?: string }): Promise<EmailRow> {
  const all = await readJSON<EmailRow[]>(KEYS.emails, []);
  const maxId = all.reduce((m, r) => Math.max(m, r.id), 0);
  const row: EmailRow = {
    id: maxId + 1,
    email: data.email,
    company: data.company || '',
    role: data.role || '',
    status: 'pending',
    created_at: new Date().toISOString(),
    sent_at: null,
  };
  await writeJSON(KEYS.emails, [...all, row]);
  return row;
}

export async function deleteEmail(id: number): Promise<void> {
  const all = await readJSON<EmailRow[]>(KEYS.emails, []);
  await writeJSON(KEYS.emails, all.filter(r => r.id !== id));
}

export async function resetEmail(id: number): Promise<void> {
  const all = await readJSON<EmailRow[]>(KEYS.emails, []);
  await writeJSON(
    KEYS.emails,
    all.map(r => r.id === id ? { ...r, status: 'pending', sent_at: null } : r),
  );
}

export async function updateEmailStatus(
  id: number,
  status: 'sent' | 'failed',
  sent_at?: string,
): Promise<void> {
  const all = await readJSON<EmailRow[]>(KEYS.emails, []);
  await writeJSON(
    KEYS.emails,
    all.map(r => r.id === id ? { ...r, status, sent_at: sent_at || null } : r),
  );
}

// ─── History ──────────────────────────────────────────────────────────────────

export async function listHistory(): Promise<HistoryRow[]> {
  const all = await readJSON<HistoryRow[]>(KEYS.history, []);
  return [...all].reverse().slice(0, 200);
}

export async function addHistory(data: Omit<HistoryRow, 'id'>): Promise<void> {
  const all = await readJSON<HistoryRow[]>(KEYS.history, []);
  const maxId = all.reduce((m, r) => Math.max(m, r.id), 0);
  await writeJSON(KEYS.history, [...all, { ...data, id: maxId + 1 }]);
}

export async function clearHistory(): Promise<void> {
  await writeJSON(KEYS.history, []);
}

// ─── Template ─────────────────────────────────────────────────────────────────

const DEFAULT_TEMPLATE: Template = {
  subject: 'Application for {{role}} role',
  body: 'Hi {{company}} team,\n\nI came across your opening and would love to apply.\n\nRegards,\nYour Name',
  resume_uri: '',
  resume_name: '',
};

export async function getTemplate(): Promise<Template> {
  return readJSON<Template>(KEYS.template, DEFAULT_TEMPLATE);
}

export async function putTemplate(data: Partial<Template>): Promise<void> {
  const current = await getTemplate();
  await writeJSON(KEYS.template, { ...current, ...data });
}

// ─── Settings ─────────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: Settings = {
  sender_name: '',
  send_time: '09:00',
  timezone: 'Asia/Kolkata',
  last_run_date: '',
};

export async function getSettings(): Promise<Settings> {
  return readJSON<Settings>(KEYS.settings, DEFAULT_SETTINGS);
}

export async function putSettings(data: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  await writeJSON(KEYS.settings, { ...current, ...data });
}

// ─── Auth ──────────────────────────────────────────────────────────────────────

export async function getAuthTokens(): Promise<AuthTokens | null> {
  return readJSON<AuthTokens | null>(KEYS.auth, null);
}

export async function saveAuthTokens(tokens: AuthTokens): Promise<void> {
  await writeJSON(KEYS.auth, tokens);
}

export async function clearAuthTokens(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.auth);
}
