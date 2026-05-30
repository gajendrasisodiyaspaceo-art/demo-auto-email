/**
 * Copy this file to `config.ts` and fill in your own Google OAuth credentials.
 * `config.ts` is gitignored so your client secret never gets committed.
 *
 *   cp src/lib/config.example.ts src/lib/config.ts
 *
 * Get these from Google Cloud Console → APIs & Services → Credentials.
 * Client IDs are public identifiers; the CLIENT SECRET is sensitive — keep it local.
 */

// Web OAuth client (used on web browser)
export const GOOGLE_CLIENT_ID = 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';
export const GOOGLE_CLIENT_SECRET = 'YOUR_GOOGLE_CLIENT_SECRET';

// Android OAuth client (used on Android native — no client secret, uses PKCE)
export const GOOGLE_ANDROID_CLIENT_ID = 'YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com';
// Reverse client ID scheme — required by Google for Android OAuth redirect
export const ANDROID_REDIRECT_SCHEME = 'com.googleusercontent.apps.YOUR_ANDROID_CLIENT_ID';
