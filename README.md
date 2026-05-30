# Interview Mailer

A two-piece personal tool that auto-sends prepared job-application emails to a queue of company addresses at a daily user-set time.

```
interview-mailer/
├── backend/   Node.js + Express + SQLite + Nodemailer + node-cron (port 4000)
└── mobile/    Expo (React Native) — Android APK + iOS via Expo Go
```

The backend holds the email queue, template, and resume, and runs the cron. The mobile app is just the UI.

## How it works

1. Open the app, set the **Backend URL** (your laptop's LAN IP), test connection.
2. **Compose** tab → write subject + body (one fixed template), upload resume PDF.
3. **Emails** tab → add company email addresses (status = Pending).
4. **Settings** → pick the daily send time and timezone.
5. At that time every day, the backend cron picks up all Pending rows and sends them, one by one, with the resume attached. Each row is then marked **Sent** and never sent to again.
6. New vacancy comes up → add a new row → next day at the set time it's sent automatically.

## Dry-run mode

If you haven't generated a Gmail App Password yet, leave **Gmail address** and **App Password** blank in Settings. The cron will run in **dry-run** mode — every Pending row is logged in History as "dry run" and marked Sent, but no actual email leaves the server. You can fully test the flow this way.

When you're ready for live sending: generate a Gmail App Password, paste it in Settings → app flips to **live** mode automatically.

---

## 1. Run the backend

Prereqs: Node.js installed.

```bash
cd backend
npm install      # only the first time
npm run dev      # starts on port 4000 with auto-reload
```

On boot the server prints the LAN IPs the phone should connect to, e.g.:

```
[BOOT] interview-mailer backend listening on 0.0.0.0:4000
[BOOT] Reachable on LAN at:
         http://192.168.1.5:4000
[CRON] Scheduler started — checks every minute against send_time
```

Note the URL like `http://192.168.1.5:4000` — that goes into the mobile app's **Settings → Backend URL**.

If port 4000 is taken: `PORT=5001 npm run dev`.

## 2. Run the mobile app

Prereqs: phone has [Expo Go](https://expo.dev/go) installed, **same WiFi as the laptop**.

```bash
cd mobile
npm install      # only the first time
npx expo start   # starts Metro bundler, prints a QR code
```

- Scan the QR with **Expo Go** (Android) or with the Camera app (iOS) → the app loads.
- Open **Settings** tab → paste the LAN URL (e.g. `http://192.168.1.5:4000`) → Save URL → Test connection.
- If the test fails:
  - Same WiFi check kar.
  - Mac firewall me Node.js ko allow karle (System Settings → Network → Firewall → Options).
  - `lsof -i :4000` se confirm karle backend chal raha hai.

## 3. Build the Android APK (optional)

For a standalone install (without needing Expo Go running and laptop's Metro):

```bash
cd mobile
npm install -g eas-cli         # one-time
eas login                      # uses your Expo account (free)
eas build:configure            # one-time, generates eas.json
eas build -p android --profile preview
```

EAS builds in the cloud (free tier OK for a personal app) and gives you an APK URL. Install on your phone and the app keeps running standalone — but the backend URL setting still has to point to your laptop on the same WiFi.

For iOS standalone you'd need an Apple Developer account ($99/yr) — skipped for now per the project decision.

## 4. Daily use

- Laptop ko 9 AM (ya jo bhi time set kiya hai) ke aas-paas **on + WiFi connected** rakhna hai for the cron to fire. App ka window khulna zaruri nahi — bas backend `npm run dev` chal raha ho.
- Phone se kabhi bhi naye emails add kar.
- History tab me dekh sakta hai kya bheja gaya, kya fail hua, dry-run tha ya real.
- Galti se kisi ko bhejna nahi tha → **Emails** tab pe row delete kar de (agar Pending hai) ya status check karle.
- Already sent ko dobara bhejna hai → **Resend** button dabaake usko Pending pe le aa.

## 5. Going live (real Gmail send)

1. Google Account → **Security** → **2-Step Verification** ON.
2. **App passwords** → Generate → label `interview-mailer` → 16-character password copy karle.
3. App → **Settings** → Gmail address + App Password paste → Save settings.
4. Sending mode badge **"live"** dikhega.
5. **History** tab → **Send pending now** button dabake ek test kar — pehle apni hi email pe ek row add karke check karle ki actually mail aati hai aur resume attach hota hai.

## 6. Backend deploy (later)

Jab tu chahega ki laptop on rakhe bina bhi 9 AM pe email jaye:
- Railway / Render free tier pe `backend/` deploy kar.
- Mobile app me **Backend URL** ko Railway URL se replace kar — bas, baaki sab same.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Network error` in app | LAN URL wrong, ya phone+laptop different WiFi pe, ya Mac firewall block kar raha |
| `EADDRINUSE` on backend boot | Port 4000 occupied — `PORT=5001 npm run dev` chala |
| Cron didn't fire at set time | Laptop sleep ho gaya hoga ya WiFi cut tha — backend logs check kar |
| Gmail send fails with auth error | App Password galat hai, ya Google account me 2FA off hai |
| Resume attach nahi ho raha | Compose tab me re-upload kar; PDF/DOCX max 10 MB |

## API reference (for curl/Postman)

See [`backend/README.md`](./backend/README.md).


✅ Backend deploy on render:
- ✅ Backend Render pe deploy — https://interview-mailer-backend.onrender.com — 24/7 live
https://dashboard.render.com/web/srv-d86p38beo5us73c790c0/deploys/dep-d86p38reo5us73c790v0?r=2026-05-20%4010%3A48%3A07%7E2026-05-20%4010%3A50%3A44

 ✅3. Gmail App Password generate karo:
    - myaccount.google.com → Security → 2-Step Verification ON karo
    - Phir → App passwords → interview-mailer naam do → 16-character password copy karo
    Link -- myaccount.google.com/apppasswords

  Email id: gajendrasisodiya.spaceo@gmail.com
  Password: ihhw gxrn avlq tgjn
