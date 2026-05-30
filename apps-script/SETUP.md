# Apps Script Setup — 5 minutes, one time only

No Google Sheet needed. Just deploy and paste the URL.

---

## Step 1 — Open Apps Script

Go to **script.google.com** → click **New project**

---

## Step 2 — Paste the code

1. Delete everything in the editor
2. Paste the entire content of `Code.gs` (from this folder)
3. Save → Ctrl/Cmd + S → name it `Interview Mailer`

---

## Step 3 — Authorize

1. Top dropdown → select `doGet`
2. Click **Run**
3. Pop-up → **Review permissions** → choose your Google account
4. "Google hasn't verified this app" → **Advanced** → **Go to Interview Mailer (unsafe)** → **Allow**
   *(It's your own script — safe to allow)*

---

## Step 4 — Deploy as Web App

1. Top right → **Deploy** → **New deployment**
2. Click ⚙️ next to "Select type" → **Web app**
3. Fill in:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Click **Deploy** → authorize again if asked
5. **Copy the Web App URL** — looks like:
   ```
   https://script.google.com/macros/s/AKfycb.../exec
   ```

---

## Step 5 — Paste URL in app

Open the mobile app → **Settings** tab → paste the URL → **Save** → tap **Test connection**

Should show: `✓ Connected`

---

## Done! 🎉

- Emails are stored on your phone
- Tap "Send pending now" in History tab to send immediately
- No daily auto-trigger needed (just tap when you want to send)

---

## Limits

- 100 emails/day on free Gmail (1500/day on Google Workspace)
- Emails send from the Google account that authorized the script
