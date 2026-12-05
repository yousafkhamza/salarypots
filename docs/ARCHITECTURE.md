# SalaryPots — data model & screens

## Dexie database `salarypots` (schema v1)

| Table | Key | Indexes | Purpose |
|---|---|---|---|
| `settings` | `id` (`"app"`) | — | Home currency, payday, salary amount + account, split rules (may reach any account in the salary currency), typed-in exchange rates, onboarding flag |
| `accounts` | `id` (uuid) | `order` | Real bank accounts: name, ISO currency |
| `pots` | `id` | `accountId, order` | Virtual buckets inside an account; kind (`daily`/`savings`/`bills`/`other`), goal, rollover rule |
| `transactions` | `id` | `date, potId, fromPotId, toPotId, type, batchId, recurringId` | `expense`, `income`, `adjustment` (signed) and `transfer` (amount out, `toAmount` in, `rate`) |
| `recurring` | `id` | `active` | Monthly items: `expense`, `transfer`, `salary`; mode `auto` / `ask`; day of month (31 → last day) |
| `pending` | `id` | `recurringId, status, dueDate` | Generated "ask first" items: Confirm / Skip / Edit |
| `reconciliations` | `id` | `accountId, createdAt` | Balance checks: expected vs actual, resolution |
| `snapshots` | `id` | `day` | Daily local snapshot of the export payload (keep 7) — not exported |
| `meta` | `key` | — | Backup status, rollover markers, persistence flags — not exported, not watched for auto-backup |
| `secrets` | `id` | — | Non-extractable AES-GCM `CryptoKey` + salt for backups — never exported |

All money is stored as integer minor units (fils / paise). Pot balance = income + adjustments + transfers in − expenses − transfers out. Account balance = sum of its pots. Rate history is derived from cross-currency transfers.

## Screens
- **Onboarding** — welcome (restore from Drive / backup file) → home currency → accounts (any number, optional opening balance) → pots (one default set per currency, each tied to a bank) → salary, payday & split (skippable) → install → backup → done
- **Home** — safe to spend today, pending recurring cards, account cards with pots, backup chip/banner, salary button
- **Pots** — grouped by currency (e.g. UAE · AED, India · INR) with the bank on each pot, plus bank balances with balance check; **Pot detail** — balance, goal ring, rollover, Spend / Add money / Move, history
- **Activity** — filter (account, pot, type, month) + search, edit/delete
- **Settings** — storage status, accounts & pots, salary & split, recurring, rates, backup & restore, snapshots, device transfer
- Sheets (routes): **Quick add**, **Salary received**, **Transfer**, **Balance check**, **Recurring edit**
