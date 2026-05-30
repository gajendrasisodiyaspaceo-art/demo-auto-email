# Interview Mailer — Complete Build Guide

A personal job-application email tool. It stores everything **on the phone** and
sends emails **directly from the user's own Gmail** using the Gmail API.
There is **no traditional backend server** — the "server side" is just Google
Cloud configuration. Free forever (within Gmail's daily limits).

---

## How it works (architecture)

```
┌─────────────────────────┐         ┌──────────────────────────┐
│   Phone (React Native)  │         │      Google Cloud        │
│                         │         │                          │
│  • Email list (local)   │  OAuth  │  • OAuth consent screen  │
│  • Template (local)     │ ──────► │  • Web + Android clients │
│  • History (local)      │         │  • Gmail API enabled     │
│  • Resume (local file)  │         │                          │
│                         │         └──────────────────────────┘
│  Sign in with Google ───┼──► access token (gmail.send scope)
│         │               │
│         ▼               │
│  Gmail API call ────────┼──► sends email from user's Gmail
└─────────────────────────┘
```

- **No database server.** All data lives on the device (AsyncStorage).
- **No SMTP, no domain.** Emails go through the official Gmail API.
- **Auth:** Native Google Sign-In on Android, browser OAuth on web.

---

# PART A — Google Cloud setup ("server side")

This is one-time. Do it once per Google Cloud project.

### A1. Create a project
1. Go to **console.cloud.google.com**
2. Top-left project dropdown → **New Project**
3. Name: `Interview Mailer` → **Create**

### A2. Enable the Gmail API
1. Search bar → type **Gmail API** → open it → **Enable**

> ⚠️ If a "Try Google Cloud for free / add payment" page appears, **skip it**.
> Gmail API + OAuth are free. No billing needed.

### A3. Configure the OAuth consent screen
1. Left menu → **Google Auth Platform** → **Get started**
2. App name: `Interview Mailer`, support email: your email → **Next**
3. Audience: **External** → **Next**
4. Contact email: your email → **Create**

### A4. Add the Gmail scope
1. Left menu → **Data Access** → **Add or remove scopes**
2. Filter: `gmail.send`
3. Tick `.../auth/gmail.send` ("Send email on your behalf") → **Update** → **Save**

### A5. Add test users (REQUIRED while in Testing mode)
1. Left menu → **Audience** → **Test users** → **+ Add users**
2. Add every Gmail address that will use the app (including your own)
3. **Save**

> In Testing mode only listed test users can grant the Gmail permission.
> To remove this limit you must **Publish** the app and pass Google verification
> (needs privacy policy + demo video — only required for 100+ public users).

### A6. Create OAuth clients

You need a **Web client** (for the web version + as the SDK's `webClientId`)
and an **Android client** per signing key.

**Web client:**
1. **Clients** → **+ Create Client** → type **Web application**
2. Name: `Interview Mailer Web`
3. Authorized redirect URIs → add: `http://localhost:8082`
4. **Create** → copy the **Client ID** and **Client Secret**

**Android client (one per SHA-1 fingerprint):**
1. **Clients** → **+ Create Client** → type **Android**
2. Package name: `com.gajendra.interviewmailer`
3. SHA-1 fingerprint (see how to get it below)
4. **Create**

Get the SHA-1 of a keystore:
```bash
# Debug keystore (used by `expo run:android`)
keytool -list -v -keystore ~/.android/debug.keystore \
  -alias androiddebugkey -storepass android -keypass android | grep SHA1

# Release keystore (used by `gradlew assembleRelease`)
keytool -list -v -keystore android/app/<your-release>.keystore \
  -alias <your-alias> -storepass <pass> | grep SHA1
```
Create **one Android client per SHA-1** you build with (debug + release).

---

# PART B — App / code setup (client side)

### B1. Prerequisites
- Node.js, npm
- Android Studio + Android SDK (for the device build)
- An Android phone with **USB debugging** on, or an emulator

### B2. Install dependencies
```bash
cd mobile
npm install
```

Key packages used:
- `expo`, `react-native` — the app framework
- `@react-native-async-storage/async-storage` — local data store
- `@react-native-google-signin/google-signin` — native Android sign-in
- `expo-auth-session`, `expo-web-browser` — web OAuth
- `expo-file-system`, `expo-document-picker` — resume file handling

### B3. Put your OAuth credentials in the app
Edit `mobile/src/lib/config.ts`:
```ts
export const GOOGLE_CLIENT_ID     = '<Web client ID>';      // from A6 web client
export const GOOGLE_CLIENT_SECRET = '<Web client secret>';  // from A6 web client
```
> The native SDK uses `GOOGLE_CLIENT_ID` as its `webClientId`. The Android client
> from A6 does **not** need to be referenced in code — the SDK auto-matches it by
> package name + SHA-1.

### B4. App identity (already set in `app.json`)
```json
"android": { "package": "com.gajendra.interviewmailer" },
"scheme": "com.gajendra.interviewmailer"
```
The package name **must** match the Android OAuth client (A6).

---

# PART C — Build & install on Android

### C1. Generate the native Android project
```bash
cd mobile
npx expo prebuild --platform android
```

### C2. Create a release keystore (one time)
```bash
cd android/app
keytool -genkeypair -v -keystore interview-mailer-release.keystore \
  -alias interview-mailer -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass <pass> -keypass <pass> \
  -dname "CN=Interview Mailer, O=Personal, C=IN"
```
Then add the release signing config in `android/app/build.gradle`:
```gradle
signingConfigs {
    release {
        storeFile file('interview-mailer-release.keystore')
        storePassword '<pass>'
        keyAlias 'interview-mailer'
        keyPassword '<pass>'
    }
}
buildTypes {
    release { signingConfig signingConfigs.release /* ...rest unchanged... */ }
}
```
> Take this keystore's SHA-1 (Part A6) and register an Android OAuth client for it.
> `expo prebuild` without `--clean` keeps these edits; `--clean` wipes them.

### C3. Build the APK
```bash
cd android
ANDROID_HOME=~/Library/Android/sdk ./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

### C4. Install on a connected phone
```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```
> If you see `INSTALL_FAILED_UPDATE_INCOMPATIBLE`, uninstall first:
> `adb uninstall com.gajendra.interviewmailer`

For quick development you can instead run: `npx expo run:android` (debug build).

---

# PART D — Using the app

1. Open the app → **Settings** → **Sign in with Google**
2. Pick the account → **Allow** the "send email on your behalf" permission
   (this consent only appears if the email is a **test user** from A5)
3. **Compose** tab → write subject + body (use `{{company}}` / `{{role}}`
   placeholders) → optionally attach a resume PDF
4. **Emails** tab → add recipient addresses
5. **History** tab → **Send pending now** → emails send from your Gmail

---

# Limits & sharing with others

- **100 emails/day** on free Gmail (1500/day on Google Workspace).
- To let **another person** use the app:
  1. Add their Gmail as a **test user** (A5).
  2. Send them the APK; they sign in with **their own** Gmail and send from it.
  3. If you build/distribute with a different signing key, register that key's
     **SHA-1** as an Android OAuth client (A6). Play Store distribution uses
     Google's own signing key — get that SHA-1 from Play Console.
- For unlimited public users: **Publish** the consent screen and complete
  Google's OAuth verification.

---

# Common errors & fixes

| Error | Cause | Fix |
|-------|-------|-----|
| `Custom scheme URIs are not allowed for 'WEB' client type` | Used Web client on native | Use an **Android** OAuth client (A6) + native sign-in |
| `doesn't comply with Google's OAuth 2.0 policy` | Browser OAuth flow on Android | Use `@react-native-google-signin` (native flow) |
| `redirect_uri_mismatch` | Redirect URI not registered | Add exact URI in the Web client (A6) |
| `access_denied` / `not completed verification` | Email isn't a test user | Add it under **Audience → Test users** (A5) |
| `Request had insufficient authentication scopes` | gmail.send not granted | Re-sign-in and Allow the Gmail permission; ensure scope added (A4) + test user (A5) |
| `DEVELOPER_ERROR` on sign-in | SHA-1 not registered for this build's keystore | Create an Android client for that SHA-1 (A6) |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Different signing key than installed app | `adb uninstall com.gajendra.interviewmailer` then install |
