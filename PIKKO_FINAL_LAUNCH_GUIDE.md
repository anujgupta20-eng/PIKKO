# PIKKO Final Launch Guide

This guide consolidates all completed technical work, verified test results, blocked external checks, exact credential requirements, and step-by-step staging, Render Free launch, and backup verification instructions for **PIKKO** (Free-only Soft Launch).

---

## 1. What Has Been Completed

- **Free-Only Soft Launch Enforcement (`src/`, `server.ts`, `src/config/features.ts`):**
  - Free (`$0/month`, `5` daily colouring pictures via `PIKKO_FREE_DAILY_ALLOWANCE`, `1` registered child device) is the only open registration tier.
  - Paid plans (`Standard`, `Creative Plus`), Book Creator, and Marketplace remain disabled (`HTTP 403 PAYMENT_REQUIRED` on direct API attempts) and clearly marked Coming Soon.
- **PostgreSQL + Backblaze B2 + Gmail API Architecture:**
  - Full 13-table schema (`server/storage/schema.sql`) with composite parent-child ownership foreign keys (`fk_child_daily_owner`, `fk_saved_artworks_owner`, `fk_shared_artworks_owner`, `fk_registered_devices_owner`).
  - Parameterized `PostgresStorageAdapter`, fail-closed production startup guards (`StorageUnavailableError` / `ObjectStorageUnavailableError` → `503`), private Backblaze B2 avatar storage (`server/storage/objectStorage.ts`) with strict path-traversal rejection and SHA-256 verification, and HTTPS Gmail API email delivery (`server/emailService.ts`) using `gmail.send` (`coloring.pikko@gmail.com`).
- **Safe Staging & Production Migration Tooling (`scripts/`):**
  - `scripts/staging-migrate.ts` (`npm run staging:migrate`) provides a single cross-platform workflow locked strictly to the isolated `pikko-restore-test` Neon branch (`VERIFY_RESTORE_DATABASE_URL` / `STAGING_DATABASE_URL`).
  - `scripts/migrate-to-external.ts` supports `--staging`, `--production`, `--dry-run`, and `--verify-only`, rejects `-pooler.` hosts during migration, blocks any pooled-vs-direct collision between staging and production Neon endpoints, writes pre-migration snapshots strictly outside the project folder (`os.tmpdir()/pikko-migration-backups/<timestamp>`), never modifies `./data/`, and handles an absent `pikko-store.json` safely in memory while explicitly marking its historical contents as unverified (`storeHistoricalContentsUnverified: true`). Strict JSON parsing remains enforced if `pikko-store.json` exists on disk.
- **Baseline Library Seeding (`server/illustrationFactory.ts`, `server.ts`):**
  - On startup, `createPikkoRuntime()` executes `await storage.init()` first (creating tables in PostgreSQL if needed) and then `await initializeAndSeedLibraryAsync(storage)`, which idempotently seeds `42` baseline child-safe RIE illustrations (`14` categories × `3` age tiers) without duplicating or overwriting existing approved records.
  - Continuous background polling is automatically disabled in PostgreSQL mode to preserve Neon Free compute hours (bounded 6-hour cooldown top-ups on wake instead).
- **Encrypted Backups & Isolated Restore Drills (`.github/workflows/`, `scripts/verify-backup-restore.ts`):**
  - `.github/workflows/encrypted-db-backup.yml`: Daily `03:00 UTC` + manual `workflow_dispatch`, pre-backup schema and `library_illustrations >= 1` guard, `pg_dump --format=custom --compress=9`, GPG `AES256` encryption before upload, local decrypt SHA-256 round-trip check, plaintext deletion, private B2 upload with `head-object` verification, and 30-backup retention pruning.
  - `.github/workflows/restore-test.yml` & `scripts/verify-backup-restore.ts`: Hardened endpoint normalization (stripping `-pooler.`) so restore drills can run only against an isolated branch (`VERIFY_RESTORE_DATABASE_URL`, e.g. `pikko-restore-test`), never production.
- **Cross-Platform & Documentation Cleanup:**
  - Updated `.env.example` with all runtime, staging, backup, and optional variables (placeholders only).
  - Updated `package.json` (`staging:migrate`, `migrate:staging`, `verify:staging`, and cross-platform `clean` script).

---

## 2. Test Results Summary (Passed vs. Blocked)

| Check / Suite | Method & Scope | Status |
| :--- | :--- | :--- |
| Dependency & import consistency | Static import scan vs `package.json` | **PASS** (zero missing packages) |
| Production build & TypeScript check | `npm run build` (`vite build`) & `npm run lint` (`tsc --noEmit`) | **PASS** (exit code `0`) |
| Node syntax check | `node --check` on `server.ts` and all 5 `scripts/*.ts` | **PASS** |
| Production fail-closed startup guards | `createRuntimeStorage` with `NODE_ENV=production` missing DB/B2 | **PASS** (throws immediately) |
| Absent & corrupt `pikko-store.json` tests | Isolated `/tmp` test (`129`-byte analytics, `1,470`-byte empty library, missing store + corrupt JSON) | **PASS** (`storeHistoricalContentsUnverified: true` in-memory; corrupt JSON fails strictly; zero writes to `./data/`) |
| Staging endpoint isolation guards | Pooled `-pooler.` URL rejection + direct-vs-pooled same-endpoint production collision | **PASS** |
| Library baseline seeding & idempotency | `initializeAndSeedLibraryAsync` against PostgreSQL backend mock (2 consecutive runs) | **PASS** (`42` baseline items created cleanly, `0` duplicates on re-run) |
| Staging migration workflow | `runStagingMigrationWorkflow` with mock PostgreSQL pool + snapshot outside project dir | **PASS** (`./data/` SHA-256 preserved byte-for-byte) |
| Backup encryption & restore guard | Real `gpg --symmetric --cipher-algo AES256` round-trip + pooled-vs-direct target collision guard | **PASS** |
| Live HTTP Express Soft Launch & `/api/health` | Isolated local Express server (`/api/health`, `403` on paid signup, `201` on Free signup, `5` daily pictures) | **PASS** |
| Gmail API HTTPS delivery logic | `sendPikkoTemplateEmail` with mock Google OAuth & Gmail endpoints | **PASS** |
| Render & GitHub workflow blueprint checks | `render.yaml`, `encrypted-db-backup.yml`, `restore-test.yml` | **PASS** |
| Live Neon PostgreSQL (`pikko-restore-test` & `production`) | Live cloud SQL connectivity & migration | **BLOCKED** (no Neon credentials in this workspace) |
| Live Backblaze B2 buckets | Live S3 `HeadBucket` / `PutObject` | **BLOCKED** (no B2 credentials in this workspace) |
| Live Gmail API OAuth refresh/send | Live `oauth2.googleapis.com` / `gmail.googleapis.com` | **BLOCKED** (no Google OAuth credentials in this workspace) |
| Live Render Free & GitHub Actions runs | Cloud deploy & CI triggers | **BLOCKED** (requires external accounts & secrets) |

---

## 3. What Depends on Your External Accounts

Nothing in this workspace connected to Neon, Backblaze B2, Gmail OAuth, GitHub Actions secrets, or Render. Live staging migration, live database seeding verification, live email testing, GitHub backup/restore runs, and Render deployment all execute using your external account credentials from your local machine or provider dashboards.

---

## 4. Exact Credentials & Secrets Checklist

Never paste these values into chat or commit `.env` to Git (`.gitignore` excludes `.env*` except `.env.example`).

### A. Staging Migration Only (`.env` in `C:\Users\Anuj\Desktop\Pikko\pikko`)
- **Required (1 variable):**
  - `VERIFY_RESTORE_DATABASE_URL`: Direct (**unpooled**, NO `-pooler.`) Neon connection string for the **`pikko-restore-test`** branch (`?sslmode=require`).
- **Conditionally required ONLY if `data/private-uploads/` has `> 0` files:**
  - `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APP_KEY`
- **Not needed for staging migration:** `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `GMAIL_*`, `PIKKO_SESSION_SECRET`, `PIKKO_ADMIN_PASSCODE`, `B2_BACKUP_*`, `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE`.

### B. Render Free Web Service (`render.yaml` `sync: false` Env Vars)
Preset automatically by `render.yaml`: `NODE_ENV=production`, `NODE_VERSION=22.23.5`, `OBJECT_STORAGE_PROVIDER=b2`, `B2_KEY_PREFIX=private-avatars`, `EMAIL_PROVIDER=gmail-api`, `EMAIL_FROM_ADDRESS=coloring.pikko@gmail.com`, `EMAIL_FROM_NAME=PIKKO`, `EMAIL_REPLY_TO=coloring.pikko@gmail.com`, `PIKKO_FREE_DAILY_ALLOWANCE="5"`, and `PIKKO_SESSION_SECRET` (`generateValue: true`).

Enter manually in Render Dashboard (**do not** set `MIGRATION_DATABASE_URL` or `B2_BACKUP_*` on Render):
1. `APP_URL` — your live Render HTTPS URL (e.g. `https://pikko-web.onrender.com`)
2. `PIKKO_ADMIN_PASSCODE` — strong passphrase for `#admin`
3. `DATABASE_URL` — **Pooled** (`-pooler.`) Neon connection string for the **`production`** branch (`?sslmode=require`)
4. `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APP_KEY` — Backblaze B2 private avatar bucket & scoped key
5. `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` — Google OAuth Web App (`https://www.googleapis.com/auth/gmail.send` authorized as `coloring.pikko@gmail.com`, OAuth Consent Screen **Published / In Production**)

### C. GitHub Repository Secrets (`Settings → Secrets and variables → Actions`)
1. `MIGRATION_DATABASE_URL` — **Direct (unpooled)** Neon URL for **`production`** (`?sslmode=require`)
2. `VERIFY_RESTORE_DATABASE_URL` — **Direct (unpooled)** Neon URL for **`pikko-restore-test`** (`?sslmode=require`)
3. `DATABASE_URL` — Optional, recommended for extra anti-collision check in `restore-test.yml` (**Pooled** `production` URL)
4. `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE` — Strong passphrase (32+ chars) for GPG AES-256 encryption/decryption
5. `B2_BACKUP_BUCKET_NAME`, `B2_BACKUP_ENDPOINT`, `B2_BACKUP_REGION`, `B2_BACKUP_KEY_ID`, `B2_BACKUP_APP_KEY` — Separate private backup bucket & scoped key

---

## 5. Exact Staging Migration Command (`pikko-restore-test`)

After extracting `PIKKO-FINAL-LAUNCH.zip` into `C:\Users\Anuj\Desktop\Pikko\pikko` (leaving your existing `data/`, `.env`, and `node_modules/` untouched), run one command in PowerShell inside `C:\Users\Anuj\Desktop\Pikko\pikko`:

```powershell
npm run staging:migrate
```

- When prompted, paste the **Direct (unpooled, non-`-pooler.`)** Neon connection string for **`pikko-restore-test`**.
- The script validates it against `-pooler.` and against production URLs, saves `VERIFY_RESTORE_DATABASE_URL` into `.env`, runs `verify:staging` → read-only dry-run → external pre-migration snapshot in `%TEMP%\pikko-migration-backups\<timestamp>` → transactional schema + data migration → post-migration verification, and preserves `./data/` untouched.
- Optional read-only preview first: `npm run staging:migrate -- --dry-run-only`

---

## 6. How to Verify the Staging Database

1. Re-run read-only verification anytime:
   ```powershell
   npm run staging:migrate -- --verify-only
   ```
   Confirm `postVerification.compositeOwnershipViolations: 0` and `compositeOwnerFkCount: 4`.
2. **Important Note for `1,470`-byte Empty `pikko-library.json`:**
   - If your local `data/pikko-library.json` contains `0` items, staging migration creates all `13` tables and `app_config` (`library_config`), leaving `library_illustrations` at `0` rows initially.
   - To confirm baseline seeding (`42` illustrations) on `pikko-restore-test`, temporarily boot the server locally once with `DATABASE_URL` set to a pooled `pikko-restore-test` URL (or run a one-time startup check against staging) so `initializeAndSeedLibraryAsync()` populates the `42` rows into `library_illustrations` before running a backup/restore drill.

---

## 7. Eventual Production Migration & Render Deployment Steps

Only proceed when ready to launch production:

1. **Test Gmail API locally first:**
   Set `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `EMAIL_PROVIDER="gmail-api"` in `.env` and run:
   ```powershell
   npm run email:test-gmail -- coloring.pikko@gmail.com
   ```
2. **Migrate production Neon branch (once ready):**
   Set `DATABASE_URL` (pooled), `MIGRATION_DATABASE_URL` (direct `production`), and Backblaze B2 vars in `.env`, then run:
   ```powershell
   npm run verify:external -- --require-live
   npm run migrate:external -- --production --dry-run
   npm run migrate:external -- --production
   npm run migrate:external -- --production --verify-only
   ```
3. **Push updated repository to GitHub (`anujgupta20-eng/PIKKO`, branch `main`):**
   (Commit updated code/config files; `.gitignore` keeps `.env*` and `data/` excluded.)
4. **Deploy Render Free Web Service (`render.yaml`):**
   - Runtime: **Node** | Plan: **Free** | Root Directory: blank
   - Build Command: `npm install --legacy-peer-deps && npm run build`
   - Start Command: `NODE_ENV=production node server.ts`
   - Node Version: `22.23.5` (`NODE_VERSION=22.23.5`)
   - Health Check Path: `/api/health`
   - Populate all `sync: false` environment variables listed in Section 4B, deploy, and confirm `GET https://<your-service>.onrender.com/api/health` returns `200` with `"storageMode":"postgres"`, `"objectStorageMode":"b2"`, `"emailProvider":"gmail-api"`, and `"emailConfigured":true`.
   - Note: On the very first boot against production PostgreSQL (if migrated from an empty `pikko-library.json`), `server.ts` automatically runs `initializeAndSeedLibraryAsync()` and seeds the `42` baseline illustrations into `library_illustrations`.

---

## 8. How to Confirm Backups & Restores Are Working

1. **Confirm Production Backup:** Once production PostgreSQL has its `13` tables and seeded `library_illustrations` (`>= 1` row), open GitHub → **Actions** → **Encrypted PostgreSQL Backup to Backblaze B2** → **Run workflow** (`workflow_dispatch`). Confirm it completes green (verifying `pg_dump`, GPG AES-256 encryption round-trip, B2 upload `head-object`, and 30-day retention pruning).
2. **Confirm Isolated Restore Test:** Open GitHub → **Actions** → **Isolated Encrypted Backup Restore Test** → **Run workflow**. Confirm it downloads the latest `.dump.gpg`, decrypts it, restores cleanly into **`pikko-restore-test`**, and passes all `13` table counts, `library_illustrations > 0`, `4` composite ownership FKs, and `0` composite ownership violations.
3. **Local verification command (optional):**
   ```powershell
   npm run backup:verify -- --file <path-to-downloaded.dump.gpg>
   ```
   (Requires `VERIFY_RESTORE_DATABASE_URL`, `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE`, `gpg`, and `pg_restore` installed locally.)
