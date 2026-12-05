# SalaryPots — split your salary into pots

**SalaryPots** is a free, privacy-first personal finance app (PWA) for people who split one salary into "pots" across one or two real bank accounts — for example, a Gulf worker paid in AED who sends money to an Indian INR account and saves for a vacation.

By **Yousaf Hamza** ([@yousafkhamza](https://github.com/yousafkhamza)).

> 🔒 **Privacy promise:** your data never leaves your device or your own Google Drive. No sign-up, no backend, no analytics, no trackers.

## Screenshots

| Home | Quick add | Salary split | Balance check |
|---|---|---|---|
| _screenshot_ | _screenshot_ | _screenshot_ | _screenshot_ |

## What it does

- **Accounts and pots.** Accounts are your real bank accounts (e.g. "Emirates NBD · AED", "SBI · INR"). Pots are buckets inside an account (Daily spend, Rent, Send home, Vacation…). An account's balance is the sum of its pots.
- **Safe to spend today:** Daily pot balance ÷ days left until payday.
- **Salary day:** one tap splits your salary into pots by % or fixed amounts, with a preview you can edit. Rounding leftovers go to the Daily pot, so totals are always exact.
- **Quick add:** keypad first, Daily pot by default, Undo toast.
- **Transfers** between pots and accounts, including cross-currency (AED → INR), recording the amount actually received and the effective rate, with rate history.
- **Balance check:** enter your real bank balance. You either see ✅ matched, or ⚠️ the difference with options to assign it to a pot, log it as a missed expense, or ignore it.
- **Recurring items** (rent, send-home, subscriptions, salary): auto-add or ask first. The 31st becomes the last day in shorter months.
- **Goals** on pots with a progress ring and "on track / need X more per month".
- **Pay-cycle rollover** for Daily pots: carry the leftover over, or sweep it to a savings pot.
- **Activity** with filters (account, pot, type, month), search, edit and delete.

## Data protection

1. **Persistent storage.** The app requests `navigator.storage.persist()` and shows the status in Settings. It also nudges iPhone users to install the app, because Safari can evict website data after 7 days without use.
2. **Automatic Google Drive backup (optional).** Backups go to the hidden `appDataFolder` of *your* Drive. The app uses the `drive.appdata` scope and Google Identity Services, with no server. It backs up 10 seconds after each change and when the app is hidden, and keeps the latest 5 copies.
3. **Encrypted backup file.** A `.salarypots` file, shared via the Web Share API or downloaded. Imports are validated with zod, show a preview of what's inside, and need an explicit confirmation before they replace your data.
4. **Safety against bugs.** The schema is versioned (Dexie migrations, and export files carry `schemaVersion`). The app also keeps an automatic daily local snapshot for the last 7 days, so you can "Restore to yesterday".

All backups are **encrypted on the device** with AES-GCM 256. The key comes from your passphrase via PBKDF2-SHA-256 (600,000 iterations), and the salt and IV are stored in the file header. The passphrase never leaves the device and **cannot be recovered**.

## Tech

Vite · React 18 · TypeScript (strict) · Tailwind CSS · React Router (HashRouter) · Dexie (IndexedDB) · vite-plugin-pwa · zod · Vitest.

Money is always stored as integer minor units (fils / paise). Data model and screens: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
src/
  app/            shell, routing, startup tasks
  components/ui/  buttons, fields, keypad, toast, dialogs…
  db/             Dexie schema, types, actions, live hooks
  features/       onboarding, home, pots, activity, quickadd, salary,
                  transfers, reconcile, recurring, backup, install, settings
  lib/            money, dates, split, finance, recurring, crypto, rates
```

## Local development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run lint
npm run typecheck
npm run build && npm run preview
```

Requires Node 20+.

## Google Drive backup setup (optional)

The Drive feature hides itself when no client ID is set.

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. **APIs & Services → Library**: enable the **Google Drive API**.
3. **OAuth consent screen**: choose External, fill in the app name and support email, and add the scope `https://www.googleapis.com/auth/drive.appdata`. Add yourself as a test user, or publish the app.
4. **Credentials → Create credentials → OAuth client ID → Web application.** Under *Authorized JavaScript origins* add:
   - `http://localhost:5173` (dev) and `http://localhost:4173` (preview)
   - `https://yousafkhamza.github.io` (production)
5. Copy the client ID into `.env.local`:

   ```bash
   cp .env.example .env.local
   # VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

6. For GitHub Pages, add the same value as a repository **variable** named `VITE_GOOGLE_CLIENT_ID` (Settings → Secrets and variables → Actions → Variables).

Access tokens last about an hour and the app has no server to refresh them. After a token expires, Home shows a "Tap to resume backup" chip, and one tap reconnects.

## Deploy to GitHub Pages

1. Create a GitHub repository (for example `salarypots`) and push this folder to `main`.
2. In the repository settings, set **Pages → Source** to **GitHub Actions**.
3. Every push to `main` runs lint, typecheck, tests and build, then deploys. The Vite `base` is set automatically from the repository name.

## SEO

- The build fills in the canonical URL, Open Graph/Twitter image URLs and JSON-LD (`WebApplication` + author) with the site's absolute address, worked out from the repo name: `https://<user>.github.io/<repo>/`. For a custom domain, set the `VITE_SITE_URL` repo variable/env, e.g. `https://salarypots.example.com/`.
- `robots.txt` and `sitemap.xml` are generated into `dist/`.
- `index.html` contains a readable description of the app for crawlers and link previews; React replaces it when the app starts.
- After the first deploy, add the site in [Google Search Console](https://search.google.com/search-console) and submit `sitemap.xml`. On a project site (`<user>.github.io/<repo>/`) crawlers only read `robots.txt` from the domain root, so submitting the sitemap there is what counts.

## Known TODOs

- Device-to-device transfer by QR code. For now you move data with an encrypted backup file plus on-screen instructions, or restore from Drive.
- The light theme is the only theme for now.

## License

MIT © Yousaf Hamza
