# PIKKO Deployment Checklist

Tracks ownership boundaries, approval gates, and exact completion status before going live with Soft Launch.

---

## Current Status Summary
- **Application Code & Soft Launch Enforcement:** **COMPLETE & VERIFIED** (`vite build` + `tsc --noEmit` + 7/7 isolated security/storage/migration/email/API checks pass).
- **Local `./data/` Baseline:** **INTACT & UNMODIFIED** (SHA-256 verified before and after all tests).
- **External Cloud Resources (Neon, Backblaze B2, Google OAuth, GitHub Secrets, Render):** **PENDING OWNER PROVISIONING & APPROVAL** (Zero live external accounts, secrets, or deployments have been created).

---

## 1. Developer Actions (Code & Preparation)

| Task | Owner | Approval Required | Current Status |
| :--- | :---: | :---: | :--- |
| Restore modular `src/data/*.ts` engine, safety, library, book, and pricing modules | Developer | No | **Completed** |
| Fix `PlaygroundSection.tsx` daily allowance check (`actionCount <= 0` guard) | Developer | No | **Completed** |
| Enforce Free-only (`$0`) Soft Launch across public UI, Parent Settings, and `POST /api/auth/register` (`403 PAYMENT_REQUIRED`) | Developer | No | **Completed** |
| Harden `server/storage/objectStorage.ts` (`sanitizeObjectKey`) against traversal keys | Developer | No | **Completed** |
| Verify `npm run build` and `npm run lint` (`tsc --noEmit`) with zero errors | Developer | No | **Completed** |
| Execute isolated `/tmp` verification suite (B2 mocks, Postgres composite FKs, Gmail API HTTPS cases, migration idempotency, GPG AES-256 round-trip, Express HTTP checks) | Developer | No | **Completed (7/7 Passed)** |
| Run `bun audit` dependency vulnerability review | Developer | No | **Completed (0 runtime, 2 dev-only)** |
| Support live migration dry-run & post-launch smoke checks after owner sets credentials | Developer | After creds set | **Ready / Standby** |

---

## 2. Owner Actions (External Account Setup & Secret Custody)

| Task | Owner | Current Status |
| :--- | :---: | :--- |
| Create Neon Free PostgreSQL project (`pikko`) and copy pooled (`DATABASE_URL`) + direct (`MIGRATION_DATABASE_URL`) URLs | Owner | **Pending** |
| Create Backblaze B2 private app bucket (`pikko-private-avatars`) + scoped key + `$0` / free-tier Caps & Alerts | Owner | **Pending** |
| Create Backblaze B2 private backup bucket (`pikko-db-backups-enc`) + separate scoped key | Owner | **Pending** |
| Enable Gmail API in Google Cloud Console, set OAuth Consent Screen to **In Production** (`gmail.send`), and generate `GMAIL_REFRESH_TOKEN` as `coloring.pikko@gmail.com` | Owner | **Pending** |
| Generate strong `PIKKO_ADMIN_PASSCODE` and `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE` (and optionally `PIKKO_SESSION_SECRET`) in password manager | Owner | **Pending** |
| Add 7 encrypted backup secrets to GitHub repository Actions Secrets | Owner | **Pending** |
| Verify `npm run email:test-gmail -- coloring.pikko@gmail.com` delivers live test emails | Owner + Dev | **Blocked by Missing Credentials** |

---

## 3. Approval-Required Actions (Hard Stop Until Owner Approves)

| Action | Risk / Boundary | Current Status |
| :--- | :--- | :--- |
| **Live Schema Init & Initial Data Migration** (`npm run migrate:external` against live Neon `MIGRATION_DATABASE_URL` and live B2 `B2_BUCKET_NAME`) | Creates remote production tables, inserts 44 initial library items + analytics baseline into live Neon Free | **Requires Owner Approval** |
| **Manual Backup Action Trigger & Restore Drill** (`workflow_dispatch` on `encrypted-db-backup.yml` + `verify-backup-restore.ts`) | Executes live `pg_dump` and writes encrypted archive to live `B2_BACKUP_BUCKET_NAME` | **Requires Owner Approval** |
| **Render Free Blueprint Deploy & Public DNS / `APP_URL` Activation** | Makes PIKKO publicly reachable on `https://<service>.onrender.com` for real parent sign-ups | **Requires Owner Approval** |
| **Future Paid Plan Activation** (Post-Soft Launch `$7.99` / `$10.99` billing integration) | Introduces payment collection and paid entitlements; explicitly out of scope for Soft Launch | **Requires Owner Approval (Deferred)** |
