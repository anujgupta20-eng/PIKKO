# PIKKO Rollback and Recovery Procedures

This document defines recovery procedures for Soft Launch incidents across local JSON fallback, Neon PostgreSQL, Backblaze B2 private objects, GPG encrypted database backups, and credential rotation.

---

## 1. Pre-Migration Local JSON Safety Net
Every live execution of `npm run migrate:external` automatically creates an immutable pre-migration snapshot in `.migration-backups/<timestamp>/` containing:
- `pikko-store.json`
- `pikko-analytics.json`
- `pikko-library.json`
- `private-uploads/*`
- `manifest.json` (SHA-256 checksums + byte sizes)

### Controlled JSON Fallback Recovery (Emergency / Staging Only)
1. **Pause public traffic** or switch Render service maintenance / scale off before reverting storage modes.
2. Verify `manifest.json` SHA-256 hashes match the copied JSON/avatar files in `./data/`.
3. **Never** run production on Render Free ephemeral disk permanently (`PIKKO_ALLOW_LOCAL_STORAGE_DEV=1` is strictly for temporary emergency diagnostics on persistent local/VPS storage, not ephemeral container restarts).
4. If rolling back prior to live external sign-ups, restore the verified `.migration-backups/<timestamp>/` snapshot to a clean staging database instead of leaving ephemeral local JSON active on Render.

---

## 2. Neon PostgreSQL Rollback & Point-in-Time Recovery (PITR)
- **Migration Failure Mid-Run**: `scripts/migrate-to-external.ts` wraps all schema DDL and SQL inserts inside a single database transaction (`BEGIN` ... `COMMIT` / `ROLLBACK`). If any conflict or constraint check fails, SQL changes roll back automatically without partial writes.
- **Neon Instant Branching / History Recovery**:
  1. Neon Free keeps short-window history/snapshots depending on current Neon Free plan retention (typically 24 hours–7 days).
  2. In Neon Console -> **Branches -> Create Branch -> From Timestamp**, create a recovery branch just before the incident timestamp (`t - 5 minutes`).
  3. Inspect recovered row counts (`parents`, `children`, `saved_artworks`, `shared_artworks`, `registered_devices`) on the branch.
  4. Either promote/point `DATABASE_URL` to the clean recovery branch or dump selective records and reconcile forward.

---

## 3. Backblaze B2 Object Versioning & Recovery
1. Enable **Keep prior versions** (e.g., 30 days) lifecycle rule on both `pikko-private-avatars` and `pikko-db-backups-enc` inside Backblaze B2.
2. **Accidental Avatar Deletion (`pikko-private-avatars`)**:
   - Locate hidden/prior object version under `private-avatars/<filename>` in Backblaze B2 Console or via B2/S3 versioned list API and restore the prior version.
   - Verify SHA-256 integrity matches expected file content before serving.
3. **Corrupted Backup Upload (`pikko-db-backups-enc`)**:
   - Workflow retention preserves the newest `30` daily `.dump.gpg` archives under `postgres-backups/` and only uploads after verifying local `gpg --decrypt` SHA-256 matches the plaintext `pg_dump`. Previous daily archives remain intact.

---

## 4. GPG Decrypt & Restore from Encrypted B2 Backups
Use when recovering beyond Neon Free's short PITR window or restoring to a fresh PostgreSQL project.

1. Download target encrypted backup from Backblaze B2 (`postgres-backups/pikko_<STAMP>.dump.gpg`) using `B2_BACKUP_KEY_ID` / `B2_BACKUP_APP_KEY`.
2. Verify GPG integrity and restore to a **staging/scratch database first** (`VERIFY_RESTORE_DATABASE_URL`):
   ```bash
   PIKKO_BACKUP_ENCRYPTION_PASSPHRASE="..." \
   VERIFY_RESTORE_DATABASE_URL="postgresql://.../pikko_restore_check?sslmode=require" \
   npm run backup:verify -- --file ./pikko_<STAMP>.dump.gpg
   ```
   Confirm `sha256Match: true`, `restoredToDatabase: true`, and `compositeOwnershipViolations: 0`.
3. Once validated on the staging database, restore to the target unpooled PostgreSQL URL (`TARGET_DIRECT_DATABASE_URL`):
   ```bash
   gpg --batch --yes --pinentry-mode loopback --passphrase-fd 0 \
     --decrypt --output ./pikko_restored.dump ./pikko_<STAMP>.dump.gpg

   pg_restore --clean --if-exists --no-owner --no-acl \
     --dbname="${TARGET_DIRECT_DATABASE_URL}" ./pikko_restored.dump

   rm -f ./pikko_restored.dump
   ```
4. Never leave unencrypted `.dump` files on disk after restore completes.

---

## 5. Credential & Secret Rotation Runbook

| Compromised / Expiring Secret | Rotation Steps | Downtime / Side Effects |
| :--- | :--- | :--- |
| `PIKKO_SESSION_SECRET` | Generate `openssl rand -hex 32`, update in Render Dashboard -> Environment -> Save & Deploy. | Immediately invalidates all active parent/device sessions and unlock tokens (users simply sign in again). |
| `PIKKO_ADMIN_PASSCODE` | Update `PIKKO_ADMIN_PASSCODE` in Render Environment -> Redeploy, or update admin passcode hash in `app_config`. | Admins re-enter new passcode on `#admin`. |
| `DATABASE_URL` / `MIGRATION_DATABASE_URL` | Reset Neon database role password in Neon Console; update `DATABASE_URL` on Render and `MIGRATION_DATABASE_URL` in GitHub Secrets simultaneously. | Brief reconnect blip during Render deploy. |
| `B2_KEY_ID` / `B2_APP_KEY` (App or Backup) | Create a replacement scoped B2 Application Key first, update Render / GitHub Secrets, verify health/upload, then revoke the old B2 key. | **Zero downtime** when staged create -> swap -> revoke. |
| `GMAIL_REFRESH_TOKEN` / `GMAIL_CLIENT_SECRET` | If `invalid_grant` appears or client secret leaks: revoke compromised OAuth client/token in Google Cloud Console, create new secret, re-authorize `coloring.pikko@gmail.com` (`gmail.send`), update Render env vars. | Email sending pauses until token is updated; registration/app routes stay online. |
| `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE` | Generate new 32+ char passphrase, update GitHub Secret `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE`, keep old passphrase labeled by date in password manager to decrypt older `.dump.gpg` archives. | Zero downtime; old archives still require previous passphrase until aged out after 30 days. |
