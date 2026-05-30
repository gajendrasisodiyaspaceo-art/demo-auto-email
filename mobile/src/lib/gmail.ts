/**
 * Gmail API — send emails directly using OAuth2 access token.
 * No backend, no Apps Script. Pure Gmail API calls.
 */
import { Platform } from 'react-native';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } from './config';
import { getAuthTokens, saveAuthTokens } from './storage';

// ─── Token management ─────────────────────────────────────────────────────────

/** Returns a valid access token, refreshing if expired */
export async function getValidAccessToken(): Promise<string> {
  // On native (Android/iOS), the native Google Sign-In SDK manages tokens.
  // getTokens() returns a fresh, auto-refreshed access token with our scopes.
  if (Platform.OS !== 'web') {
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    try {
      const { accessToken } = await GoogleSignin.getTokens();
      return accessToken;
    } catch (e: any) {
      throw new Error('Session expired. Please sign in again in Settings.');
    }
  }

  // Web flow — manual refresh using refresh token + client secret
  const tokens = await getAuthTokens();
  if (!tokens) throw new Error('Not signed in. Please connect your Google account in Settings.');

  // Still valid (with 5-min buffer)?
  if (tokens.expiresAt > Date.now() + 5 * 60 * 1000) {
    return tokens.accessToken;
  }

  // Need to refresh
  if (!tokens.refreshToken) {
    throw new Error('Session expired. Please sign in again in Settings.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
    }).toString(),
  });

  const data = await res.json();
  if (data.error) throw new Error(data.error_description || data.error);

  const updated = {
    ...tokens,
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  await saveAuthTokens(updated);
  return updated.accessToken;
}

/** Get user info (email, name) from Google */
export async function fetchUserInfo(accessToken: string): Promise<{ email: string; name: string }> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  return { email: data.email || '', name: data.name || '' };
}

// ─── MIME builder ─────────────────────────────────────────────────────────────

/** Base64url encode a string (handles unicode) */
function base64url(str: string): string {
  // Encode as UTF-8 bytes → binary string → base64
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Build a raw MIME email message */
function buildMime(params: {
  from: string;
  fromName: string;
  to: string;
  subject: string;
  body: string;
  resumeBase64?: string;
  resumeFilename?: string;
}): string {
  const fromHeader = params.fromName
    ? `${params.fromName} <${params.from}>`
    : params.from;

  if (!params.resumeBase64 || !params.resumeFilename) {
    // Plain text email
    return [
      `From: ${fromHeader}`,
      `To: ${params.to}`,
      `Subject: ${params.subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      params.body,
    ].join('\r\n');
  }

  // Multipart email with PDF attachment
  const boundary = `im_boundary_${Date.now()}`;
  return [
    `From: ${fromHeader}`,
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
    '',
    `--${boundary}`,
    `Content-Type: application/pdf; name="${params.resumeFilename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${params.resumeFilename}"`,
    '',
    params.resumeBase64,
    '',
    `--${boundary}--`,
  ].join('\r\n');
}

// ─── Send ─────────────────────────────────────────────────────────────────────

export type SendEmailParams = {
  accessToken: string;
  fromEmail: string;
  fromName: string;
  to: string;
  subject: string;
  body: string;
  resumeBase64?: string;
  resumeFilename?: string;
};

/** Send a single email via Gmail API */
export async function sendEmailViaGmail(params: SendEmailParams): Promise<void> {
  const mime = buildMime({
    from: params.fromEmail,
    fromName: params.fromName,
    to: params.to,
    subject: params.subject,
    body: params.body,
    resumeBase64: params.resumeBase64,
    resumeFilename: params.resumeFilename,
  });

  const raw = base64url(mime);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) {
    const err = await res.json();
    const msg = err?.error?.message || err?.error || `HTTP ${res.status}`;
    throw new Error(`Gmail API error: ${msg}`);
  }
}
