# SalaryPots — split your salary into pots

**SalaryPots** is a free, privacy-first personal finance app (PWA) that splits one salary into "pots" across **all your real bank accounts**, in any mix of currencies. For example: paid in AED into Emirates NBD, a second UAE account at ADCB, and five Indian INR accounts for family, savings, EMIs and rent income.

By **Yousaf Hamza** ([@yousafkhamza](https://github.com/yousafkhamza)).

> 🔒 **Privacy promise:** your data never leaves your device or your own Google Drive. No sign-up, no backend, no analytics, no trackers.

## Screenshots

| Home | Quick add | Salary split | Balance check |
|---|---|---|---|
| _screenshot_ | _screenshot_ | _screenshot_ | _screenshot_ |

## Features

### Setup in a minute
- Pick your home currency, then add **as many bank accounts as you have**, each with its own currency and an optional **current balance** to start from.
- **One set of ready-made pots per currency, not per bank**, so adding more banks never adds clutter. Rename, switch off or add your own:
  - **Salary currency (e.g. UAE · AED):** Daily spend, Rent, Bills & subscriptions, Send home, Savings, Emergency fund, Vacation.
  - **Each other currency (e.g. India · INR):** Family support, Savings, Emergency fund, Loan/EMI (off).
- A **"Kept in"** menu on every pot to choose which bank it sits in, e.g. Emergency fund → ADCB, Savings → HDFC.
- A bank with no pot chosen gets one plain **"Main"** pot, so its money always has a place.
- **Salary & split is optional.** Tap *Skip for now* and set it up later; Home reminds you.
- Install guide for iPhone, Android and desktop, then optional encrypted backups.
- Or **restore** from Google Drive or a backup file on the welcome screen.

### Accounts and pots
- **Accounts** are real bank accounts; **pots** are buckets inside them. An account's balance is the sum of its pots.
- **Pots tab grouped by currency** (UAE · AED, India · INR) with the bank under each pot, plus each currency's bank balances with a **Check** button for a balance check.
- **Add a pot** from the Pots tab, a bank's card on Home, or Settings, and pick the bank it's kept in.
- Each pot has **Spend**, **Add money** and **Move** buttons and its own history.
- **Move a pot to another account** later. Its balance and history move with it. A pot with history can only move to an account in the same currency.
- **Goals** on pots: target amount and optional date, with a progress ring and "on track / need X more per month".
- Pot types: Daily spending, Bills, Savings, Other.

### Home
- **Safe to spend today:** your Daily pot balance ÷ days left until payday.
- **Every account at a glance:** its total, each pot, and quick **Balance check** and **Move money** buttons.
- **Due by payday:** each account shows the recurring items still to come before your next salary and the **bank balance after them**.
- **Combined total** across all accounts in your home currency, using your latest rate.
- Cards for recurring items waiting for you to confirm, salary-day backup reminders, and a backup status chip.
- Shortcuts to **Add account** and **Recurring**.

### Salary day
- Each pot gets a **percentage (%)** or a **fixed amount**. Fixed amounts come off first; percentages share the rest.
- Percentages don't have to reach 100%: **anything unassigned goes to Daily spend**, and the editor tells you so. Rounding leftovers go there too, so totals are always exact.
- The split can include pots in **any account in your salary's currency** (e.g. two UAE banks). The salary screen then lists the **bank transfers to make**, e.g. "ENBD → ADCB: AED 2,000".
- Preview before confirming; edit any amount or the date. **Undo** from the toast.
- **Pay-cycle rollover** for Daily pots, at salary time: carry the leftover over, or sweep it to a savings pot.

### Everyday money
- **Quick add:** the amount field opens your phone’s number keyboard (or just type on a laptop and press Enter). Switch between **Expense** and **Money in** (bonus, refund, interest). Pick the bank, then the pot. Optional note and date. Undo toast.
- **Move money** between pots and accounts, including **cross-currency** (AED → INR). It records the amount actually received and the effective rate, and offers your latest rate as a suggestion.
- **Exchange rates:** a history from your own transfers (best and average), plus rates you **type in yourself**. A newer real transfer replaces a typed rate.
- **Balance check** for each account: enter what your bank app shows. You either see ✅ matched, or ⚠️ the difference, which you can assign to a pot, log as a missed expense, or ignore.

### Recurring (monthly)
- Types: **Expense** (rent, EMI, Netflix), **Money in** (rent received, side income), **Transfer** (fund SBI every month) and **Salary**.
- Every item is **tied to a bank and pot** ("Federal Bank · Main"), so balances stay right.
- **Add automatically** (the default) or **Ask me first** with a card on Home to confirm, change the amount or skip.
- Repeats every month on the chosen day; the 31st becomes the last day in shorter months. Catches up for up to 12 missed months when you reopen the app.
- The list shows each item's bank, next date and amount. Pause, edit or delete any time.

### Activity
- Every entry, newest first, with the pot and bank on each row.
- Search notes, pots and amounts. Filter by account, pot, type and month.
- Tap to edit or delete.

### Settings
- Accounts & pots, Salary & split (salary account, amount, payday, home currency), Recurring, Exchange rates, Backup & restore, Install the app, and storage status.
- **Erase all data** from Backup & restore (with confirmation).

### App
- Installable PWA that **works fully offline**. Mobile-first, with large tap targets and haptics where supported.
- Accessible: proper labels, focus states and live regions.
- SEO-ready: canonical URL, Open Graph/Twitter cards, JSON-LD, `robots.txt`, `sitemap.xml`.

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
  components/ui/  buttons, fields, amount input, toast, dialogs…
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
