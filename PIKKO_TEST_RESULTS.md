# PIKKO Test Results

All verification runs below were recorded on the current workspace state (`Node v22.23.5`, `GnuPG 2.2.27`, `bun audit v1.4.4`). No unexecuted live external tests are marked as passed, and local `./data/` files remained byte-identical across every run.

---

## 1. Automated Test Passed

| Test / Check | Execution Method | Verified Outcome |
| :--- | :--- | :--- |
| TypeScript Check (`npm run lint`) | `tsc --noEmit` | **PASSED** (`exit code 0`, zero errors) |
| Production Frontend Bundle (`npm run build`) | `vite build` | **PASSED** (clean bundle output) |
| Object Storage Traversal & Integrity (`server/storage/objectStorage.ts`) | Isolated Node test against `B2ObjectStorage` (`s3ClientOverride`) & `LocalObjectStorage` | **PASSED** — explicitly rejects `../etc/passwd`, `..\etc\passwd`, `/etc/passwd`, `.hidden`, `sub/file.png`, `''`, and `..` with `INVALID_OBJECT_KEY`; verifies SHA-256 on `putObject`/`headObject`/`getObject` and clean `deleteObject`. |
| Production Fail-Closed Guards (`server/storage/index.ts`, `objectStorage.ts`) | Isolated Node unit test (`NODE_ENV=production`) | **PASSED** — throws immediately on missing `DATABASE_URL` and missing B2 variables (`B2_ENDPOINT`, etc.). |
| PostgreSQL Schema & Composite FK Error Handling (`schema.sql`, `postgresAdapter.ts`) | Schema parse + mocked `PgPoolLike` transaction & `23503` FK error injection | **PASSED** — verified `uq_children_parent_id_id` and composite FKs (`fk_child_daily_owner`, `fk_saved_artworks_owner`, `fk_shared_artworks_owner`, `fk_registered_devices_owner`), and confirmed cross-parent `upsertSavedArtwork` FK violation throws cleanly. |
| Gmail API over HTTPS (`server/emailService.ts`) | Isolated test with `fetchOverride` across templates | **PASSED** — normal send (`coloring.pikko@gmail.com`), `401` token cache invalidation + retry, `503` single transient retry, `429` clean failure (`GMAIL_API_FAILED`), and immediate `invalid_grant` abort. |
| External Migration & Idempotency (`scripts/migrate-to-external.ts`) | Copied `./data/` + synthetic fixture parent/child/artwork/device/avatar in `/tmp` against stateful Postgres & B2 mocks | **PASSED** — `dryRun` reported exact counts (`44` library items, `1` parent, `1` child, `1` file), first run created `manifest.json` snapshot & migrated cleanly (`0` composite FK violations), second run inserted `0` duplicates and verified existing records. |
| Encrypted Backup GPG AES-256 Round-Trip (`scripts/verify-backup-restore.ts`) | Real `gpg --symmetric --cipher-algo AES256` + `runBackupRestoreDrill()` | **PASSED** — decrypted byte length and SHA-256 match verified. |
| Express HTTP Security, Soft Launch & Isolation (`server.ts`) | Live ephemeral HTTP server on `127.0.0.1` against temp `./data/` copy | **PASSED** — `/api/health` (`200`, `ok: true`), security headers (`nosniff`, `strict-origin-when-cross-origin`, no `x-powered-by`, no `x-frame-options`), paid registration (`creative-plus`) rejected with `403 PAYMENT_REQUIRED`, Free (`$0`) registration `201`, cross-parent artwork save rejected (`403`/`404`), PIN brute-force locked at `429`. |
| Dependency Security Scan (`bun audit`) | `bun audit` | **PASSED (Runtime)** — `0` runtime vulnerabilities; `2` moderate dev-only advisories in `vite-plugin-pwa > workbox-build > glob` / `minimatch`. |
| `./data/` Read-Only Integrity Check | `sha256sum data/*.json` before and after tests | **PASSED** — exact checksums preserved (`pikko-store.json`, `pikko-analytics.json`, `pikko-library.json`). |

---

## 2. Not Tested (Manual / Browser / Pending Execution)

- Live desktop & mobile browser print preview visual inspection on the Soft Launch pricing/registration screens after final copy adjustments (build and component TS types verified, interactive browser visual check deferred until Render staging/preview check).
- Full `pg_dump` -> `gpg` -> `pg_restore` against a live PostgreSQL server (no local `pg_dump`/`pg_restore` PostgreSQL instance installed in sandbox).

---

## 3. Blocked by Missing Credentials

- **Live Neon PostgreSQL Connection & Schema Execution**: Requires owner `DATABASE_URL` and `MIGRATION_DATABASE_URL`.
- **Live Backblaze B2 Private Bucket Upload / Download / Delete**: Requires owner `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, and `B2_APP_KEY`.
- **Live Gmail API OAuth Delivery (`npm run email:test-gmail`)**: Requires owner `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REFRESH_TOKEN` authorized by `coloring.pikko@gmail.com`.
- **Live GitHub Actions Encrypted Backup Run**: Requires owner repository secrets (`MIGRATION_DATABASE_URL`, `PIKKO_BACKUP_ENCRYPTION_PASSPHRASE`, `B2_BACKUP_*`).

---

## 4. Requires Owner Approval

- Initial execution of `npm run migrate:external` against the live Neon Free database and live Backblaze B2 private bucket.
- Live triggering of `.github/workflows/encrypted-db-backup.yml` (`workflow_dispatch`) against production Neon.
- Live Blueprint deployment and public traffic opening on Render Free (`render.yaml`).
