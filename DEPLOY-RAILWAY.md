# Deploy backend to Railway

End-to-end guide using Railway's CLI (no GitHub repo required).

## What you'll get

- A public HTTPS URL like `https://interview-mailer-production-xxxx.up.railway.app`
- 24/7 always-on Node process (cron fires reliably)
- Persistent storage for SQLite + uploaded resumes via a mounted volume
- Mobile app points at this URL → laptop and phone can both be off and emails still go out at the scheduled time

## Cost (as of 2025)

- **Trial:** $5 one-time credit on signup, no card needed for trial
- **After trial:** Hobby plan $5/month with $5 of usage included (this small backend uses cents per month, well within the included budget)
- If you want truly free always-on, [Fly.io](https://fly.io) is the closest equivalent.

---

## 1. Install Railway CLI (one-time)

```bash
brew install railway
# or, without Homebrew:
npm i -g @railway/cli
```

Verify:

```bash
railway --version
```

## 2. Login

```bash
railway login
```

A browser window opens — sign in with GitHub or email. Free signup, $5 trial credit applied automatically.

## 3. Create the project

From the **backend** folder:

```bash
cd "DEMO Projects/interview-mailer/backend"
railway init
```

Pick **Empty Project** when prompted, name it `interview-mailer`.

## 4. Add a persistent volume (for SQLite + resumes)

Open the Railway dashboard (the CLI prints a link), or run:

```bash
railway open
```

In the dashboard:

1. Click your service (Railway creates a default one when you deploy)... actually wait — first deploy, then add the volume. Skip to step 5, then come back.

> If you prefer doing everything via dashboard, you can also create the volume **before** deploying — Service → **Volumes** → **+ New Volume** → **Mount Path: `/data`** → **Size: 1 GB**.

## 5. Set the data directory env var

```bash
railway variables --set DATA_DIR=/data
```

This tells the backend to read/write SQLite + resumes at `/data` (which we'll mount the volume on).

## 6. First deploy

```bash
railway up
```

Railway uploads `backend/`, runs `npm install`, then `npm start`. First deploy takes ~2-3 minutes.

When it's done, the CLI prints a build URL. You can also run:

```bash
railway logs
```

to tail logs.

## 7. Mount the volume (if not done in step 4)

In dashboard → your service → **Volumes** tab → **+ New Volume**:

- Mount Path: `/data`
- Size: `1 GB`

This automatically redeploys. Now SQLite + resumes survive across deploys/restarts.

## 8. Generate a public domain

In dashboard → service → **Settings** → **Networking** → **Generate Domain**.

You'll get something like:

```
https://interview-mailer-production-7a3e.up.railway.app
```

Test it:

```bash
curl https://your-domain.up.railway.app/health
# → {"ok":true,"time":"..."}
```

## 9. Point the mobile app at the cloud backend

Open the mobile app → **Settings** tab:

- **Backend URL:** `https://your-domain.up.railway.app` (paste from step 8)
- Tap **Save URL**
- Tap **Test connection** → should show **Connected ✓**

That's it. The cron in the cloud now fires daily at the time you set, regardless of whether your laptop or phone is on.

---

## Common issues

| Problem | Fix |
|---|---|
| `railway up` fails with native build error on `better-sqlite3` | Make sure `engines.node >= 20` in `package.json` (already set). Railway nixpacks will pick a compatible Node + Python + gcc automatically. |
| Volume mounted but data still empty | Volume must mount at the path matching `DATA_DIR=/data`. Verify both. |
| Service sleeps / cron doesn't fire | Railway doesn't sleep services on the Hobby plan. If you're on the trial and credit runs out, the service pauses — top up the plan. |
| Mobile app gets `Network error` | Make sure you used the **HTTPS URL** with `https://` prefix. Test with `curl` first. |
| Multiple sends in one day | Cron has a `last_run_date` guard; if the timezone in Settings is wrong, the date check could misfire — confirm it's `Asia/Kolkata` (or your zone). |

## Updating the deployed backend later

After making code changes locally:

```bash
cd "DEMO Projects/interview-mailer/backend"
railway up
```

That's the entire update flow. SQLite data persists across deploys because of the mounted volume.

## Stopping / pausing

- **Pause:** dashboard → service → Settings → **Pause Service**
- **Delete project:** dashboard → project → Settings → **Delete Project** (irreversible — your SQLite volume goes with it)
