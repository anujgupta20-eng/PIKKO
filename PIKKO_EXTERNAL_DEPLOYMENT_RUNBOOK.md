# PIKKO External Deployment Runbook

This runbook documents the exact steps to provision free-tier external infrastructure (`Neon PostgreSQL Free`, `Backblaze B2 Free`, `Google Gmail API`, `GitHub Actions`, and `Render Free`) and execute a controlled, fail-safe Soft Launch without modifying or risking existing local `./data/` state.

> **Important Free-Tier & Billing Guardrail:** Stay strictly on free tiers. Do **not** upgrade Neon, Backblaze B2, GitHub, Google Cloud, or Render plans, and set spending caps/alerts where supported before inserting production credentials.

---

## 1. Account & Service Provisioning

### 1.1 Neon PostgreSQL Free
1. Create a free Neon project (select the region closest to your Render Free region, e.g., **US East (Ohio/N. Virginia)** or **EU Central (Frankfurt)**) and name the database `pikko`.
2. Verify **no payment method** is required on the Neon Free plan (`0.5 GB` storage).
3. Copy **two** connection strings for the `pikko` database (both must keep `?sslmode=require`):
   - **Pooled URL (`DATABASE_URL`)**: Host contains `-pooler.` (used by the Express web server on Render Free).
   - **Direct / Unpooled URL (`MIGRATION_DATABASE_URL`)**: Standard host **without** `-pooler.` (used once by `scripts/migrate-to-external.ts` and daily by `.github/workflows/encrypted-db-backup.yml` for `pg_dump`).

### 1.2 Backblaze B2 Free (Two Private Buckets)
Create **two** separate private buckets in the same B2 region to enforce least privilege:
1. **Application Private Avatar Bucket (`pikko-private-avatars`)**:
   - Visibility: **Private** (never Public).
   - Encryption: Default Server-Side Encryption enabled (`SSE-B2`).
   - Object Lock / Lifecycle: Keep default or retain current version only.
   - Generate an **Application Key** scoped strictly to this single bucket (`readFiles`, `writeFiles`, `deleteFiles`, `listFiles`).
   - Record: `B2_BUCKET_NAME`, `B2_ENDPOINT` (e.g., `s3.us-west-004.backblazeb2.com`), `B2_REGION` (e.g., `us-west-004`), `B2_KEY_ID`, `B2_APP_KEY`, and set `B2_KEY_PREFIX=private-avatars`.
2. **Encrypted Database Backup Bucket (`pikko-db-backups-enc`)**:
   - Visibility: **Private**.
   - Versioning: Enabled or retain latest 30+ daily snapshots.
   - Generate a **separate Application Key** scoped strictly to `pikko-db-backups-enc` (`readFiles`, `writeFiles`, `deleteFiles`, `listFiles`) for GitHub Actions.
   - Record: `B2_BACKUP_BUCKET_NAME`, `B2_BACKUP_ENDPOINT`, `B2_BACKUP_REGION`, `B2_BACKUP_KEY_ID`, `B2_BACKUP_APP_KEY`.
3. **Spending Caps & Alerts**:
   - In Backblaze B2 **Caps & Alerts**, confirm daily storage/download caps stay strictly within free limits (e.g., `10 GB` storage, `1 GB` Class B daily download cap, billing alerts at `$0` / free-tier threshold) so zero accidental charges occur.

### 1.3 Google Gmail API (`coloring.pikko@gmail.com`)
Render Free blocks outbound SMTP ports (`25`, `465`, `587`), so PIKKO sends email exclusively over **HTTPS** via `https://gmail.googleapis.com/gmail/v1/users/me/messages/send` (`EMAIL_PROVIDER=gmail-api`).

1. Sign in to Google Cloud Console with the project owner account and create/select a project (e.g., `pikko-soft-launch-mail`).
2. Enable the **Gmail API**.
3. Configure the **OAuth Consent Screen**:
   - User Type: **External**.
   - App Name: **PIKKO**, User Support Email & Developer Contact: `coloring.pikko@gmail.com`.
   - Scopes: Add `https://www.googleapis.com/auth/gmail.send` (minimal send-only scope).
   - **Publish App to Production**: Click **Publish App** so OAuth consent status is **In Production** (Testing status expires refresh tokens after 7 days!).
   - *Verification note*: For external apps requesting `gmail.send` (`Restricted` scope) with under 100 cumulative test users or internal testing, monitor Google's unverified-app user cap or complete Google OAuth app verification if general external third-party authorizations are used; because PIKKO authorizes **only** `coloring.pikko@gmail.com` once via the owner's refresh token, keep an extra eye on Google Cloud OAuth status emails and token validity (`invalid_grant` alerts).
4. Create an **OAuth 2.0 Client ID** (`Web application`), temporarily authorize `https://developers.google.com/oauthplayground` (or a local loopback redirect) to generate one offline `refresh_token` (`access_type=offline&prompt=consent`) logged in as **`coloring.pikko@gmail.com`**, then remove temporary playground redirect URIs.
5. Store `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REFRESH_TOKEN` securely in your password manager (never commit to Git).
6. Verify locally **before** deployment without mutating production DB:
   ```bash
   EMAIL_PROVIDER=gmail-api GMAIL_CLIENT_ID=... GMAIL_CLIENT_SECRET=... GMAIL_REFRESH_TOKEN=... npm run email:test-gmail -- coloring.pikko@gmail.com
   ```

### 1.4 GitHub Actions Encrypted Backup Workflow
In the GitHub repository -> **Settings -> Secrets and variables -> Actions -> Repository secrets**, add these 7 secrets:
- `MIGRATION_DATABASE_URL` (unpooled Neon URL)
- `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE` (high-entropy 32+ char passphrase stored offline in owner password manager)
- `B2_BACKUP_BUCKET_NAME`
- `B2_BACKUP_ENDPOINT`
- `B2_BACKUP_REGION`
- `B2_BACKUP_KEY_ID`
- `B2_BACKUP_APP_KEY`

Ensure repository workflow permissions allow read checkout (`contents: read`, already declared in `.github/workflows/encrypted-db-backup.yml`).

### 1.5 Render Free Blueprint Deployment
The repository root contains `render.yaml`:
- Service type: `web`, plan: `free`, runtime: `node` (`NODE_VERSION=22.23.5`).
- Build command: `npm install && npm run build`
- Start command: `NODE_ENV=production node server.ts`
- Health check path: `/api/health`
- `PIKKO_SESSION_SECRET` uses `generateValue: true` in `render.yaml`, or can be supplied explicitly (`openssl rand -hex 32`).
- Every `sync: false` environment variable (`APP_URL`, `PIKKO_ADMIN_PASSCODE`, `DATABASE_URL`, `B2_*`, `GMAIL_*`) must be entered in the Render Dashboard before the first live boot (`server.ts` fails closed if omitted).

---

## 2. Exact Controlled Launch Execution Order (20 Steps)

1. Confirm clean repository state and verify local `./data/*.json` checksums match baseline before touching any remote tool.
2. Run final local gate checks: `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`).
3. Provision Neon Free project and `pikko` database; save pooled `DATABASE_URL` and direct `MIGRATION_DATABASE_URL`.
4. Provision Backblaze B2 private bucket `pikko-private-avatars` + scoped app key (`OBJECT_STORAGE_PROVIDER=b2`).
5. Provision Backblaze B2 private bucket `pikko-db-backups-enc` + scoped backup app key.
6. Configure Backblaze B2 spending caps and alerts at free-tier boundaries.
7. Publish Google Cloud OAuth app (`gmail.send`) and generate offline `GMAIL_REFRESH_TOKEN` as `coloring.pikko@gmail.com`.
8. Run `npm run email:test-gmail -- coloring.pikko@gmail.com` locally and confirm verification + password reset emails arrive cleanly in `coloring.pikko@gmail.com`.
9. Test migration dry-run locally without touching Neon or B2 writes:
   `PIKKO_DATA_DIR=./data DATABASE_URL=... B2_... npm run migrate:external -- --dry-run`
10. **[Owner Approval Gate]** Obtain explicit owner approval before executing live schema creation and initial seed migration (`npm run migrate:external`).
11. Execute live migration from the unpooled `MIGRATION_DATABASE_URL`:
    `MIGRATION_DATABASE_URL=... B2_... npm run migrate:external`
    Verify `0` composite ownership violations and `44` library items migrated, plus automatic `.migration-backups/<timestamp>/manifest.json` snapshot.
12. Run idempotency verification check against live Neon/B2:
    `MIGRATION_DATABASE_URL=... B2_... npm run migrate:external -- --verify-only`
13. Add the 7 repository secrets to GitHub Actions and trigger `.github/workflows/encrypted-db-backup.yml` manually (`workflow_dispatch`); confirm encrypted `.dump.gpg` lands in `pikko-db-backups-enc`.
14. Download the first `.dump.gpg` artifact from `pikko-db-backups-enc` and verify decryption locally (and optionally restore to a temporary Neon branch) with `npm run backup:verify -- --file <downloaded.dump.gpg>`.
15. Connect the repository to Render via Blueprint (`render.yaml`) on the **Free** plan and populate all `sync: false` environment variables (set `APP_URL` to the assigned `https://<service>.onrender.com` URL).
16. Verify Render build succeeds and `/api/health` returns `HTTP 200` with:
    `ok: true`, `storageMode: "postgres"`, `objectStorageMode: "b2"`, `emailProvider: "gmail-api"`, `emailConfigured: true`, `freeDailyAllowance: 5`.
17. Perform live smoke tests on Render Free:
    - Confirm homepage, Pico Play, How It Works, Plans & Soft Launch (Free only), and Safety load cleanly.
    - Confirm `POST /api/auth/register` rejects `creative-plus` with HTTP `403` (`PAYMENT_REQUIRED`).
    - Create one Free (`$0`) test parent account, verify welcome email delivery from `coloring.pikko@gmail.com`, verify daily colouring allowance (`5`), watermarked print preview, child profile avatar upload/load from private B2, and artwork save/share.
18. Verify cross-parent authorization isolation and PIN rate limiting on the test account; delete or mark the smoke-test account via `#admin` if needed.
19. Monitor Render logs, Neon compute/storage meter, B2 Caps & Alerts, and Gmail send quota for the first 24 hours with an initial small batch of invited families.
20. Keep local pre-migration `./data/` snapshot archived securely offline until 7+ days of clean Neon + B2 + encrypted backup operation are confirmed.
