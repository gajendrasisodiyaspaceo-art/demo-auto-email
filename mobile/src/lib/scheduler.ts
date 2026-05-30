/**
 * On-device auto-send scheduler.
 *
 * The daily `send_time` is honoured entirely on the device — there is no backend.
 * `runScheduledSend()` is the single entry point, called from two places:
 *   1. A periodic OS background task (expo-background-task / TaskManager).
 *   2. The foreground "catch-up" in App.tsx (on launch + whenever the app becomes active).
 *
 * The OS does NOT guarantee the background task fires exactly at `send_time` (min ~15 min
 * interval, skipped under Doze / force-kill), so the foreground catch-up is the reliable
 * path: opening the app any time after `send_time` sends that day's queue.
 *
 * A `last_run_date` guard (mirroring backend/src/cron.js) ensures we send at most once per
 * day even though both triggers can fire.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { getSettings, putSettings, getAuthTokens } from './storage';
import { sendPending } from './api';

const TASK_NAME = 'interview-mailer-auto-send';

// ─── Timezone-aware time helpers (ported from backend/src/cron.js) ──────────────

/** Current time as "HH:MM" (24h) in the given IANA timezone. */
export function currentTimeInTz(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 5);
  }
}

/** Current date as "YYYY-MM-DD" in the given IANA timezone. */
export function currentDateInTz(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

// ─── Core scheduler ─────────────────────────────────────────────────────────────

// Guards against the foreground catch-up overlapping itself within this JS context.
let running = false;

export type ScheduledRunResult =
  | { ran: false; reason: 'already_ran' | 'not_time_yet' | 'not_signed_in' | 'busy' }
  | { ran: true; processed: number };

/**
 * Send the day's pending queue if it's at/after `send_time` and we haven't already sent
 * today. Safe to call repeatedly — extra calls no-op via the `last_run_date` guard.
 * Never throws: background context must not surface errors, foreground shows them via UI
 * elsewhere (manual "Send pending now").
 */
export async function runScheduledSend(): Promise<ScheduledRunResult> {
  if (running) return { ran: false, reason: 'busy' };
  running = true;
  try {
    const settings = await getSettings();
    const tz = settings.timezone || 'Asia/Kolkata';
    const today = currentDateInTz(tz);

    // Already sent today.
    if (settings.last_run_date === today) {
      return { ran: false, reason: 'already_ran' };
    }

    // Not yet time. "HH:MM" zero-padded 24h strings compare correctly lexicographically.
    if (currentTimeInTz(tz) < settings.send_time) {
      return { ran: false, reason: 'not_time_yet' };
    }

    // Not signed in — don't burn today's slot; allow a later run once Gmail is connected.
    const tokens = await getAuthTokens();
    if (!tokens) {
      return { ran: false, reason: 'not_signed_in' };
    }

    // Claim the day BEFORE sending so a concurrent/background fire can't double-send.
    // Individual send failures are recorded in history (by sendPending); the user can
    // resend those manually from the History tab.
    await putSettings({ last_run_date: today });

    try {
      const res = await sendPending();
      return { ran: true, processed: res.processed };
    } catch (err) {
      // Whole-batch failure (e.g. session expired). Release the day so opening the app
      // again — or after re-signing-in — retries.
      await putSettings({ last_run_date: settings.last_run_date });
      console.warn('[scheduler] auto-send failed:', (err as any)?.message || err);
      return { ran: false, reason: 'not_signed_in' };
    }
  } catch (err) {
    console.warn('[scheduler] unexpected error:', (err as any)?.message || err);
    return { ran: false, reason: 'busy' };
  } finally {
    running = false;
  }
}

// ─── Background task registration ───────────────────────────────────────────────

// Defined at module top-level so it's registered as soon as this module is imported.
TaskManager.defineTask(TASK_NAME, async () => {
  try {
    await runScheduledSend();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Register the periodic background task (idempotent). Call once on app startup. */
export async function registerBackgroundSend(): Promise<void> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status === BackgroundTask.BackgroundTaskStatus.Restricted) {
      console.warn('[scheduler] background tasks restricted by OS — relying on foreground catch-up');
      return;
    }
    const already = await TaskManager.isTaskRegisteredAsync(TASK_NAME);
    if (!already) {
      // 15 min is the OS-enforced minimum; actual cadence is decided by the OS.
      await BackgroundTask.registerTaskAsync(TASK_NAME, { minimumInterval: 15 });
    }
  } catch (err) {
    console.warn('[scheduler] could not register background task:', (err as any)?.message || err);
  }
}
