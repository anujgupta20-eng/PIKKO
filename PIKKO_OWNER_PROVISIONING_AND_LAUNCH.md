# PIKKO Owner Provisioning & Controlled Launch Checkpoint

This document is the verified owner provisioning guide and launch checkpoint for deploying **PIKKO** on the approved **free-tier** stack:
- **Hosting:** Render Free (`render.yaml`)
- **Database:** Neon PostgreSQL Free
- **Private Storage:** Backblaze B2 Free
- **Transactional Email:** Gmail API over HTTPS (`coloring.pikko@gmail.com`)
- **Backups:** GitHub Actions encrypted backups stored in a private Backblaze B2 bucket

> **Safety, Cost & Privacy Rules:**
> - **Never** paste secrets, passwords, tokens, or connection strings into chat or commit them to Git.
> - **Never** enter payment details, paid plans, or paid add-ons on any provider.
> - **Never** execute live migration (`npm run migrate:external`), live backup trigger, Render deployment, or open public registration without explicit owner approval.

---

## 1. Confirmed Pre-Provisioning Read-Only Review

| # | Checkpoint Item | Verified Status | Exact Codebase / Config Basis |
| :-: | :--- | :--- | :--- |
| 1 | Environment variable names & formats | **Confirmed** | Matches `.env.example`, `render.yaml`, `server.ts`, `server/storage/*`, `server/emailService.ts`, `scripts/*`, and `.github/workflows/encrypted-db-backup.yml`. |
| 2 | Neon pooled vs. direct URL separation | **Confirmed** | `server/storage/index.ts` reads `DATABASE_URL` (**pooled**, `-pooler.`, `?sslmode=require`) for Express runtime; `scripts/migrate-to-external.ts`, `scripts/verify-backup-restore.ts`, and `.github/workflows/encrypted-db-backup.yml` use `MIGRATION_DATABASE_URL` (**direct/unpooled**, no `-pooler.`, `?sslmode=require`) for schema DDL & `pg_dump`. |
| 3 | Independent bucket-scoped Backblaze B2 keys | **Confirmed** | App runtime uses `B2_BUCKET_NAME` + `B2_KEY_ID` / `B2_APP_KEY`; encrypted backups use separate `B2_BACKUP_BUCKET_NAME` + `B2_BACKUP_KEY_ID` / `B2_BACKUP_APP_KEY`. Neither uses an account-wide master key. |
| 4 | Private backup bucket & pre-upload encryption | **Confirmed** | `.github/workflows/encrypted-db-backup.yml` creates `pg_dump --format=custom --compress=9`, encrypts with `gpg --symmetric --cipher-algo AES256`, verifies SHA-256 decryption round-trip, deletes plaintext (`rm -f`), and uploads only `.dump.gpg` to private `B2_BACKUP_BUCKET_NAME`. |
| 5 | Minimum Gmail OAuth scope (`gmail.send`) | **Confirmed** | `server/emailService.ts` calls only `oauth2.googleapis.com/token` and `gmail.googleapis.com/gmail/v1/users/me/messages/send`; no inbox read/list/modify scopes are requested or used. |
| 6 | Render Free plan with zero paid add-ons | **Confirmed** | `render.yaml` specifies `plan: free`, `runtime: node`, `healthCheckPath: /api/health`, and zero paid databases, disks, or add-ons. |
| 7 | Secrets excluded from Git | **Confirmed** | `.gitignore` ignores `.env*` (except `!.env.example`), `data/`, `.migration-backups/`, and `*.log`. |
| 8 | Migration leaves original `./data/` untouched | **Confirmed** | `scripts/migrate-to-external.ts` opens `./data/` strictly read-only and copies snapshot bytes only into `backupDir` / `.migration-backups/<timestamp>`. |
| 9 | Safe migration resume after interruption | **Confirmed** | SQL runs atomically inside `BEGIN ... COMMIT` / `ROLLBACK`; re-runs compare existing fields (`assertFieldsMatch`, never silently overwriting conflicts) and `headObject` verifies B2 object size + SHA-256 before skipping/uploading. |
| 10 | Backup restoration never overwrites source data | **Confirmed** | `scripts/verify-backup-restore.ts` decrypts into an isolated `os.tmpdir()` scratch folder (`pikko-backup-drill-*`), cleans up in `finally`, and only runs `pg_restore` when `VERIFY_RESTORE_DATABASE_URL` points to an isolated target DB. |

### Dry-Run Status Correction
- **Important:** The earlier `npm run migrate:external -- --dry-run` did **NOT** pass (`exit code 1`: `MIGRATION_DATABASE_URL (or DATABASE_URL) is required to run migration.`).
- Once you provision credentials and set them in your environment, `npm run migrate:external -- --dry-run` **must** run cleanly with exit code `0` and its real output must be reviewed before requesting approval for live migration.

---

## 2. Confirmed Account Setup Steps (Free Tiers Only)

### A. Neon PostgreSQL Free
1. Sign up / sign in at `neon.tech` (Free plan, no payment card).
2. Create project `pikko` in the region nearest your planned Render Free service, with database name `pikko` (PostgreSQL 16).
3. Copy **both** connection strings (`?sslmode=require`):
   - **Pooled URL** (hostname includes `-pooler.`) -> `DATABASE_URL`
   - **Direct / Unpooled URL** (hostname does **not** include `-pooler.`) -> `MIGRATION_DATABASE_URL`

### B. Backblaze B2 Free (2 Private Buckets + 2 Scoped Keys)
1. Create a Backblaze B2 Free account (`10 GB` free storage).
2. **Bucket 1 — Private Child Avatars (`B2_BUCKET_NAME`)**:
   - Name e.g. `pikko-private-avatars`, Files in Bucket = **Private**, Default Encryption = **Enabled (SSE-B2)**.
   - Create an **Application Key** restricted strictly to this bucket with permissions: `listFiles`, `readFiles`, `writeFiles`, `deleteFiles`.
   - Record: `B2_ENDPOINT` (e.g. `s3.us-west-004.backblazeb2.com`), `B2_REGION` (e.g. `us-west-004`), `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APP_KEY`.
3. **Bucket 2 — Private Encrypted DB Backups (`B2_BACKUP_BUCKET_NAME`)**:
   - Name e.g. `pikko-db-backups-enc`, Files in Bucket = **Private**, Default Encryption = **Enabled (SSE-B2)**, Lifecycle/Versioning enabled to retain versions (`>= 30 days`).
   - Create a **second** **Application Key** restricted strictly to `pikko-db-backups-enc` with permissions: `listFiles`, `readFiles`, `writeFiles`, `deleteFiles` (required for 30-day archive pruning).
   - Record: `B2_BACKUP_ENDPOINT`, `B2_BACKUP_REGION`, `B2_BACKUP_BUCKET_NAME`, `B2_BACKUP_KEY_ID`, `B2_BACKUP_APP_KEY`.
4. **Caps & Alerts**: Under B2 **Caps & Alerts**, keep daily storage/Class B bandwidth within free-tier boundaries (`10 GB` storage / `<= 1 GB` daily download cap) with email alerts enabled.

### C. Gmail API OAuth (`coloring.pikko@gmail.com`)
1. In Google Cloud Console, create/select a project and enable **Gmail API**.
2. Configure **OAuth Consent Screen**:
   - User Type: **External**, App name: **PIKKO**, Support & Developer email: `coloring.pikko@gmail.com`.
   - Add only minimum scope: `https://www.googleapis.com/auth/gmail.send`.
   - Click **Publish App** (**In Production**) so refresh tokens do not expire after 7 days.
3. Create **OAuth 2.0 Client ID** (`Web application`) -> record `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET`.
4. Using OAuth Playground (configured with your Client ID & Secret, signed in strictly as **`coloring.pikko@gmail.com`**), authorize `https://www.googleapis.com/auth/gmail.send` with `access_type=offline` and `prompt=consent` to obtain `GMAIL_REFRESH_TOKEN`, then remove temporary Playground redirect URIs.

### D. Generate Local Strong Secrets (Offline / Password Manager)
- `PIKKO_SESSION_SECRET`: Generate 64-char hex (`openssl rand -hex 32`) or let `render.yaml` (`generateValue: true`) generate it on Render.
- `PIKKO_ADMIN_PASSCODE`: Strong unique passphrase (16+ chars) for `#admin`.
- `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE`: High-entropy passphrase (32+ chars) saved safely in your password manager (required for any future backup decryption/restore).

---

## 3. Exact Environment-Variable Mapping & Credential Placement

| Variable Name | Format / Value | Render Free (`render.yaml` / Env) | GitHub Actions Secrets | Local `.env` (for Pre-Launch CLI) |
| :--- | :--- | :---: | :---: | :---: |
| `NODE_ENV` | `production` (on Render) | Preset (`render.yaml`) | — | Optional (`development` default) |
| `NODE_VERSION` | `22.23.5` | Preset (`render.yaml`) | — | — |
| `APP_URL` | `https://<service>.onrender.com` | **Manual (`sync: false`)** | — | Required (`http://localhost:3000` or Render URL) |
| `PIKKO_SESSION_SECRET` | `>= 32` chars (`openssl rand -hex 32`) | Auto (`generateValue: true`) | — | Optional (required if `NODE_ENV=production`) |
| `PIKKO_ADMIN_PASSCODE` | Strong admin passphrase | **Manual (`sync: false`)** | — | Optional |
| `DATABASE_URL` | `postgresql://...-pooler...?sslmode=require` | **Manual (`sync: false`)** | — | **Required** (for `verify:external`) |
| `MIGRATION_DATABASE_URL` | `postgresql://...` (**direct**, `?sslmode=require`) | Do **not** set on Render | **Required Secret** | **Required** (for `verify:external`, `migrate:external`, `backup:verify`) |
| `OBJECT_STORAGE_PROVIDER` | `b2` | Preset (`render.yaml`) | — | `b2` (during verification) |
| `B2_ENDPOINT` | `s3.<region>.backblazeb2.com` | **Manual (`sync: false`)** | — | **Required** |
| `B2_REGION` | e.g. `us-west-004` | **Manual (`sync: false`)** | — | **Required** |
| `B2_BUCKET_NAME` | `pikko-private-avatars` | **Manual (`sync: false`)** | — | **Required** |
| `B2_KEY_ID` | App-bucket scoped B2 Key ID | **Manual (`sync: false`)** | — | **Required** |
| `B2_APP_KEY` | App-bucket scoped B2 App Key | **Manual (`sync: false`)** | — | **Required** |
| `B2_KEY_PREFIX` | `private-avatars` | Preset (`render.yaml`) | — | `private-avatars` |
| `EMAIL_PROVIDER` | `gmail-api` | Preset (`render.yaml`) | — | `gmail-api` |
| `GMAIL_CLIENT_ID` | Google OAuth Client ID | **Manual (`sync: false`)** | — | **Required** |
| `GMAIL_CLIENT_SECRET` | Google OAuth Client Secret | **Manual (`sync: false`)** | — | **Required** |
| `GMAIL_REFRESH_TOKEN` | Offline token for `coloring.pikko@gmail.com` | **Manual (`sync: false`)** | — | **Required** |
| `EMAIL_FROM_ADDRESS` | `coloring.pikko@gmail.com` | Preset (`render.yaml`) | — | `coloring.pikko@gmail.com` |
| `EMAIL_FROM_NAME` | `PIKKO` | Preset (`render.yaml`) | — | `PIKKO` |
| `EMAIL_REPLY_TO` | `coloring.pikko@gmail.com` | Preset (`render.yaml`) | — | `coloring.pikko@gmail.com` |
| `PIKKO_FREE_DAILY_ALLOWANCE` | `"5"` | Preset (`render.yaml`) | — | `"5"` |
| `B2_BACKUP_BUCKET_NAME` | `pikko-db-backups-enc` | — | **Required Secret** | Set for `--include-backup-env` |
| `B2_BACKUP_ENDPOINT` | `s3.<region>.backblazeb2.com` | — | **Required Secret** | Set for `--include-backup-env` |
| `B2_BACKUP_REGION` | e.g. `us-west-004` | — | **Required Secret** | Set for `--include-backup-env` |
| `B2_BACKUP_KEY_ID` | Backup-bucket scoped B2 Key ID | — | **Required Secret** | Set for `--include-backup-env` |
| `B2_BACKUP_APP_KEY` | Backup-bucket scoped B2 App Key | — | **Required Secret** | Set for `--include-backup-env` |
| `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE` | 32+ char GPG AES-256 passphrase | — | **Required Secret** | Required for `backup:verify` |
| `VERIFY_RESTORE_DATABASE_URL` | Ephemeral scratch Neon branch URL (optional) | — | — | Only during scratch `pg_restore` drill |

*(Note: `.env*` is gitignored. Never paste any of these values into chat or commit `.env` to Git.)*

---

## 4. Verification & Pre-Migration Command Sequence

Run these commands locally after populating your gitignored `.env` (or shell env):

```bash
# 1. Confirm zero uncommitted secrets & read-only baseline checksums
sha256sum data/pikko-store.json data/pikko-analytics.json data/pikko-library.json

# 2. Live external infrastructure & secret-leak check (read-only DB/B2/Gmail OAuth)
npm run verify:external -- --include-backup-env --require-live

# 3. Live Gmail API HTTPS test delivery to coloring.pikko@gmail.com
npm run email:test-gmail -- coloring.pikko@gmail.com

# 4. Required migration dry-run (must pass with exit code 0 before approval)
npm run migrate:external -- --dry-run
```

---

## 5. Explicit Approval Gates (Hard Stops)

No step below may execute without explicit owner approval after reviewing the previous step's actual output:

1. **Gate 1 — Live Migration (`npm run migrate:external`)**:
   - Prerequisite: `verify:external -- --require-live` and `migrate:external -- --dry-run` have both passed with real credentials.
   - Recommended command (keeps snapshot outside any Git working tree):
     `npm run migrate:external -- --backup-dir /tmp/pikko-pre-migration-snapshot`
   - Followed immediately by: `npm run migrate:external -- --verify-only`
2. **Gate 2 — Live Backup Action & Restore Drill**:
   - Prerequisite: 7 GitHub Actions secrets configured.
   - Trigger `.github/workflows/encrypted-db-backup.yml` via `workflow_dispatch`, download `.dump.gpg`, and verify decryption + scratch Neon branch restore (`VERIFY_RESTORE_DATABASE_URL=... npm run backup:verify -- --file <downloaded.dump.gpg>`).
3. **Gate 3 — Render Free Blueprint Deployment**:
   - Prerequisite: Live migration (`0` ownership violations) and backup restore drill passed; Render `sync: false` env vars populated.
   - Deploy `render.yaml` on Render Free and run controlled smoke tests starting with `GET /api/health`.
4. **Gate 4 — Opening Public Free Soft Launch Registration**:
   - Prerequisite: Production smoke tests passed on Render Free.
   - Open `APP_URL` to initial invited families (Free `$0` only, Pricing Coming Soon, paid plans rejected with `HTTP 403`).

---

## 6. Remaining Technical Issues & Operational Notes

1. **Missing Credentials Block Live Checks (`verify:external`, `--dry-run`, `email:test-gmail`):** Neither Neon, B2, nor Gmail OAuth credentials exist in this environment yet, so live checks and `--dry-run` remain unexecuted/failed until provisioned.
2. **`migrate-to-external.ts --dry-run` Requires Target Env Vars:** Even in `--dry-run` mode, `scripts/migrate-to-external.ts` checks `MIGRATION_DATABASE_URL` / `DATABASE_URL` and `B2_*` env vars before returning `sourceCounts`. Populate credentials before running Step 4 above.
3. **Default `.migration-backups/` Directory Now Ignored in `.gitignore` (Resolved):** `.migration-backups/` is now listed in `.gitignore` alongside `data/` and `.env*`. Passing `--backup-dir` outside the repository remains good hygiene before pushing to GitHub.
4. **Local Background Dev Server Activity on `./data/`:** While a local dev server is running, background illustration generation (`RIELibraryFactory`) appends new approved procedural illustrations to `data/pikko-library.json` (older audit docs referenced the initial `44`–`50` baseline, whereas the active dev baseline now holds `94` items) and analytics ticks update `data/pikko-analytics.json`. Stop any local dev server before running the final `--dry-run` -> live migration -> `--verify-only` sequence so record counts and checksums remain frozen across steps.
5. **Local Workspace Has No `.git` Directory Here:** Before pushing this workspace to GitHub, initialize/push cleanly and verify `git status` shows zero `.env` or `.migration-backups/` files.
6. **Build-Time Dev Advisory (`bun audit`):** `0` runtime vulnerabilities; `2` moderate build-time advisories exist inside `vite-plugin-pwa > workbox-build > glob` / `minimatch` (non-runtime; schedule `vite-plugin-pwa` upgrade post-launch).

---

## 7. Final Application-Side Release-Readiness Review

- **Application-Side Verdict:** **READY WITH CONDITIONS** (all application, security, Free-only enforcement, schema integrity, fail-closed startup, migration, backup encryption, and HTTP E2E checks pass locally; public launch awaits only external owner credential provisioning and the explicit approval gates in Section 5).
- **Fixes Applied During Final Review:**
  1. `/server.ts` (`POST /api/auth/forgot-password`): Aligned `emailDelivery.attempted` and `emailDelivery.sent` with email configuration status (`cfg.configured`) for unknown email addresses when `NODE_ENV=production` or email is configured, closing an account-enumeration oracle, and clarified fallback messaging so production never claims a local preview token is displayed.
  2. `/src/context/AuthContext.tsx`, `/src/components/SignInModal.tsx`, `/src/components/ParentPinGateModal.tsx`: Updated `EmailDeliveryMeta` union types (`'gmail-api' | 'smtp' | 'none'`, `'GMAIL_API_FAILED' | 'SMTP_SEND_FAILED'`) and replaced legacy hardcoded `"SMTP Email Not Configured ... Use the local preview token below"` banners with provider-agnostic messaging gated on whether a dev preview token actually exists.
  3. `/.gitignore`: Added `.migration-backups/` so default migration snapshots are never staged for commit.
- **Verified Checks Executed Against Codebase & Temporary Copy of `./data/` (Zero Live External Mutations):**
  - `npm run lint` (`tsc --noEmit`): **PASS** (exit `0`).
  - `npm run build` (`vite build` + PWA precache): **PASS** (`dist/` built cleanly).
  - `npm run verify:external -- --local-only`: **PASS** on `local-data-baseline`, `render-blueprint`, `github-backup-workflow`, and `secret-leak-guard`; **BLOCKED** on `required-env-vars` (`19` unprovisioned external/runtime secrets).
  - Isolated Verification & E2E Suite (executed in `/tmp` against a temporary copy of `./data/`, `PIKKO_DISABLE_BG_FACTORY=1`, mocked Postgres/S3/Gmail transports, and `gpg` AES-256):
    1. Production fail-closed startup & storage guards (`DATABASE_URL`, `B2_*`, `PIKKO_SESSION_SECRET` missing in `NODE_ENV=production` abort boot).
    2. Object storage path traversal rejection (`INVALID_OBJECT_KEY`) and B2 S3 SHA-256 round-trip.
    3. Gmail API HTTPS delivery (`401` token refresh, `503` retry, `429` structured failure, `invalid_grant` fail-fast).
    4. `schema.sql` composite FKs (`uq_children_parent_id_id` across `child_daily_allocations`, `saved_artworks`, `shared_artworks`, `registered_devices`) & sanitized `StorageUnavailableError` on SQLSTATE `23503`.
    5. `gpg` AES-256 encrypt/decrypt drill (`verify-backup-restore.ts`, `sha256Match: true`), migration `--dry-run`, stateful mock migration with `manifest.json` snapshot, and zero-insert idempotent re-run.
    6. Full HTTP E2E flows on ephemeral `127.0.0.1` production-flagged server (`/api/health` 200 & sanitized 503 outage check, paid plan `403 PAYMENT_REQUIRED` enforcement across registration & subscription endpoints, gated gallery/AI `403`, Free `201` signup & duplicate `409`, private child PNG upload & cross-parent `404`, daily usage decrement `5 -> 4`, artwork save & cross-parent `404` delete guard, parent-share & PII-free anonymous `/api/shared/:token`, forgot-password anti-enumeration parity, 1-device Free limit `403`, secret-free `.url` shortcut, child cookie sign-in & revocation, 5-attempt PIN `429` lockout, and server restart persistence continuity).
- **Remaining External / Live Checks (Not Executed — Blocked on Owner Provisioning):**
  - Live `npm run verify:external -- --include-backup-env --require-live` against Neon & both B2 buckets.
  - Live `npm run email:test-gmail -- coloring.pikko@gmail.com`.
  - Live `npm run migrate:external -- --dry-run` (and gated live migration + `--verify-only`).
  - Live GitHub Actions `encrypted-db-backup.yml` run & scratch Neon `pg_restore` drill.
  - Render Free deployment & production URL smoke check.

