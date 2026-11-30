# PIKKO Free Infrastructure, Hosting & Deployment Guide

This guide documents how to run PIKKO on its **zero-cost free-tier production architecture**:

- **Application Hosting:** Render Free Node.js Web Service (`render.yaml`, Node v22+, `/api/health`)
- **Database:** Neon PostgreSQL Free (pooled `DATABASE_URL` for runtime + direct `MIGRATION_DATABASE_URL` for schema/migration/backups; 1 GB storage, 100 CU-hours/month, 5-minute idle scale-to-zero)
- **Private Child Avatar Storage:** Backblaze B2 Free (`b2_private` S3-compatible bucket via `@aws-sdk/client-s3`; 10 GB free storage, daily free egress = 3× stored volume)
- **Transactional Email:** Gmail API over HTTPS (`coloring.pikko@gmail.com` via `oauth2.googleapis.com` + `gmail.googleapis.com`, bypassing Render Free's outbound SMTP port 25/465/587 block)
- **Automated Backups:** GitHub Actions daily `pg_dump` encrypted with GPG AES-256 and stored in a separate private Backblaze B2 backup bucket (`.github/workflows/encrypted-db-backup.yml`)

> **Important Free-Tier Safety Rules:**
> - Production mode (`NODE_ENV=production`) **fails closed** on startup if `PIKKO_SESSION_SECRET`, `DATABASE_URL`, or Backblaze B2 credentials are missing. Never expect silent fallback to local JSON or `private-uploads/` in production (unless `PIKKO_ALLOW_LOCAL_STORAGE_DEV=1` is explicitly set for local smoke testing).
> - Never activate paid tiers (`$7.99` / `$10.99`) or paid hosting add-ons without explicit approval.

---

## 1. Provisioning Steps (Zero-Cost Accounts)

### Step A — Neon PostgreSQL Free
1. Create a Neon Free project (`1 GB` storage, `100 CU-hours/month`).
2. Copy **two** PostgreSQL connection strings (`sslmode=require`):
   - **Pooled connection string** (`...-pooler...neon.tech/...?sslmode=require`) → set as `DATABASE_URL` on Render.
   - **Direct unpooled connection string** (`...neon.tech/...?sslmode=require`) → set as `MIGRATION_DATABASE_URL` locally/GitHub Secrets for migrations & `pg_dump`.
3. *Compute-Hour Budget Protection:* When running on PostgreSQL (`storage.getMode() === 'postgres'`), PIKKO automatically disables the 90-second background illustration `setInterval` and uses 6-hour on-demand top-ups so Neon suspends cleanly after 5 minutes of inactivity.

### Step B — Backblaze B2 Free (Media & Separate Backup Bucket)
1. Sign up for Backblaze B2 and immediately open **Caps & Alerts** to set daily Storage/Bandwidth caps matching Free-tier limits so no unexpected charges can ever occur.
2. Create **two Private (`b2_private`) buckets**:
   - **Media bucket** (e.g., `pikko-private-media`) → stores private child avatars under `private-avatars/`.
   - **Backup bucket** (e.g., `pikko-encrypted-backups`) → stores daily encrypted `.dump.gpg` archives.
3. Create **two scoped Application Keys** (read/write limited strictly to each bucket) and record `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APP_KEY` (and `B2_BACKUP_*` equivalents).

### Step C — Gmail API over HTTPS (`coloring.pikko@gmail.com`)
Render Free blocks outbound SMTP ports (`25`, `465`, `587`), so production emails use HTTPS (`443`) exclusively:
1. Open Google Cloud Console under the Google account owning `coloring.pikko@gmail.com`.
2. Enable **Gmail API**.
3. Configure **OAuth Consent Screen**:
   - Add scope `https://www.googleapis.com/auth/gmail.send`.
   - Publish status to **In Production** (critical: **Testing** mode expires OAuth refresh tokens every 7 days!).
4. Create an **OAuth Client ID** (`Web application`), authorize `https://developers.google.com/oauthplayground` if generating a refresh token via OAuth Playground, and copy:
   - `GMAIL_CLIENT_ID`
   - `GMAIL_CLIENT_SECRET`
   - `GMAIL_REFRESH_TOKEN`
5. Test live delivery from `coloring.pikko@gmail.com`:
   ```bash
   npm run email:test-gmail -- your-test-inbox@example.com
   ```

---

## 2. Migrating Existing `./data` Before First Cutover

Original `./data/` files (`pikko-store.json`, `pikko-analytics.json`, `pikko-library.json`, `private-uploads/`) are **never modified or deleted** by migration. The script creates a timestamped snapshot + SHA-256 `manifest.json`, validates composite ownership (`(parent_id, child_id)`), aborts cleanly if any record conflict/discrepancy exists (zero silent skipping), uploads avatars to B2 with SHA-256 verification, and verifies DB row counts & public share links:

```bash
# 1. Dry-run count check
MIGRATION_DATABASE_URL="..." B2_ENDPOINT="..." B2_REGION="..." B2_BUCKET_NAME="..." B2_KEY_ID="..." B2_APP_KEY="..." \
  npm run migrate:external -- --dry-run

# 2. Execute migration + B2 upload + post-migration integrity check
npm run migrate:external

# 3. Verify-only mode at any time
npm run migrate:external -- --verify-only
```

---

## 3. Deploying on Render Free (`render.yaml`)

1. Push the repository to GitHub (verify `.env*`, `data/`, and `.migration-backups/` stay gitignored).
2. In Render Dashboard choose **New → Blueprint** (or **New → Web Service**) pointing at `render.yaml`.
3. Fill every secret variable marked `sync: false` in Render Environment:
   - `APP_URL`: `https://<your-render-service>.onrender.com`
   - `PIKKO_ADMIN_PASSCODE`: Private passphrase for `#admin`
   - `DATABASE_URL`: Neon pooled connection string
   - `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APP_KEY`
   - `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`
4. Verify deployment health at `GET https://<your-render-service>.onrender.com/api/health`:
   - Expected: `"ok": true`, `"storageMode": "postgres"`, `"objectStorageMode": "b2"`, `"emailProvider": "gmail-api"`, `"emailConfigured": true`.
5. *Note:* Render Free spins down after ~15 minutes of inactivity (~20–40s cold wake), while database/avatar/session revocations/rate-limits remain persisted in Neon + Backblaze B2.

---

## 4. Automated Encrypted Backups & Restore Drills

- **Daily Schedule:** `.github/workflows/encrypted-db-backup.yml` runs at `03:00 UTC` daily (plus manual `workflow_dispatch`), executes `pg_dump --format=custom`, encrypts symmetrically with GPG `AES256`, verifies decryption SHA-256 round-trip, uploads to `s3://$B2_BACKUP_BUCKET_NAME/postgres-backups/`, and prunes backups older than 30 days.
- **Required GitHub Repository Secrets:**
  - `MIGRATION_DATABASE_URL`, `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE`
  - `B2_BACKUP_BUCKET_NAME`, `B2_BACKUP_ENDPOINT`, `B2_BACKUP_REGION`, `B2_BACKUP_KEY_ID`, `B2_BACKUP_APP_KEY`
- **Restore Drill (`npm run backup:verify`):**
  ```bash
  # Decrypt & verify an encrypted archive (or dump + encrypt + restore into a separate staging DB URL)
  PIKKO_BACKUP_ENCRYPTION_PASSPHRASE="..." npm run backup:verify -- --file path/to/pikko.dump.gpg
  ```
