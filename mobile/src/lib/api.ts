/**
 * Send pending emails via Gmail API (direct, no backend needed).
 * Uses OAuth2 access token stored in AsyncStorage.
 */
import { getSettings, getTemplate, listEmails, updateEmailStatus, addHistory } from './storage';
import { getValidAccessToken, sendEmailViaGmail } from './gmail';
import { getAuthTokens } from './storage';
import * as FileSystem from 'expo-file-system/legacy';

export type SendResult = {
  processed: number;
  results: Array<{ email: string; status: 'sent' | 'failed'; error?: string }>;
};

export async function sendPending(): Promise<SendResult> {
  const [settings, template, tokens] = await Promise.all([
    getSettings(),
    getTemplate(),
    getAuthTokens(),
  ]);

  if (!tokens) {
    throw new Error('Google account not connected. Please sign in from Settings.');
  }

  const pending = await listEmails('pending');
  if (pending.length === 0) return { processed: 0, results: [] };

  // Get valid access token (auto-refreshes if expired)
  const accessToken = await getValidAccessToken();

  // Read resume as base64 if attached
  let resumeBase64: string | undefined;
  let resumeFilename: string | undefined;
  if (template.resume_uri && template.resume_name) {
    try {
      resumeBase64 = await FileSystem.readAsStringAsync(template.resume_uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      resumeFilename = template.resume_name;
    } catch {
      // resume file missing, skip attachment
    }
  }

  const results: SendResult['results'] = [];
  const now = new Date().toISOString();

  for (const recipient of pending) {
    // Replace {{company}} and {{role}} placeholders
    const replace = (str: string) =>
      str
        .replace(/\{\{company\}\}/g, recipient.company || '')
        .replace(/\{\{role\}\}/g, recipient.role || '');

    const subject = replace(template.subject);
    const body = replace(template.body);

    try {
      await sendEmailViaGmail({
        accessToken,
        fromEmail: tokens.email,
        fromName: settings.sender_name || tokens.name,
        to: recipient.email,
        subject,
        body,
        resumeBase64,
        resumeFilename,
      });

      await updateEmailStatus(recipient.id, 'sent', now);
      await addHistory({
        email_id: recipient.id,
        email: recipient.email,
        company: recipient.company,
        role: recipient.role,
        status: 'sent',
        mode: 'real',
        error_message: '',
        sent_at: now,
      });
      results.push({ email: recipient.email, status: 'sent' });
    } catch (err: any) {
      const msg = err?.message || String(err);
      await updateEmailStatus(recipient.id, 'failed');
      await addHistory({
        email_id: recipient.id,
        email: recipient.email,
        company: recipient.company,
        role: recipient.role,
        status: 'failed',
        mode: 'real',
        error_message: msg,
        sent_at: now,
      });
      results.push({ email: recipient.email, status: 'failed', error: msg });
    }
  }

  return { processed: results.length, results };
}
