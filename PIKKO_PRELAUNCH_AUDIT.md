# PIKKO Pre-Launch Audit

This document records the codebase, data inventory, security posture, and free-tier capacity assessment completed prior to PIKKO's controlled Soft Launch on the approved free-tier infrastructure (`Render Free`, `Neon PostgreSQL Free`, `Backblaze B2 Free`, `Gmail API over HTTPS` via `coloring.pikko@gmail.com`, and `GitHub Actions` encrypted backups).

---

## 1. Phase 1 Application & Infrastructure Readiness Matrix

| Area | Primary File(s) | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| Frontend Build & Typecheck | `src/**/*`, `package.json`, `vite.config.ts` | Ready | `vite build` (`npm run build`) and `tsc --noEmit` (`npm run lint`) pass with exit code `0`. |
| Core Engine & Content Libraries | `src/data/rieEngine.ts`, `contentSafety.ts`, `illustrationLibrary.ts`, `phase1Data.ts`, `bookLibrary.ts` | Ready | All 14 RIE categories, 5 age complexity tiers, safety filters, Soft Launch plan metadata, and book definitions restored and typechecked. |
| Playground Daily Usage Guard | `src/components/PlaygroundSection.tsx` | Ready | `recordDailyImageUsage` guards on `if (actionCount <= 0) return;` so viewing/browsing never consumes a daily free slot. |
| Soft Launch Free-Only UI & API | `PricingSection.tsx`, `CreateAccountModal.tsx`, `ParentAccountSection.tsx`, `ChildDashboard.tsx`, `BookCreatorSection.tsx`, `RegisteredDevicesPanel.tsx`, `server.ts` | Ready | Public and Parent UI show only Free (`$0/month`) with paid tiers marked coming soon; `POST /api/auth/register` returns HTTP `403` (`PAYMENT_REQUIRED`) for `basic` or `creative-plus`. (`AdminDashboard.tsx` retains internal `#admin` option labels only.) |
| PostgreSQL Schema & Adapter | `server/storage/schema.sql`, `server/storage/postgresAdapter.ts` | Ready | Schema defines `uq_children_parent_id_id` and composite FKs (`fk_child_daily_owner`, `fk_saved_artworks_owner`, `fk_shared_artworks_owner`, `fk_registered_devices_owner`). Live Neon connectivity blocked locally pending owner `DATABASE_URL`. |
| Private Object Storage (`B2`) | `server/storage/objectStorage.ts` | Ready (Hardened) | Hardened `sanitizeObjectKey()` to throw `INVALID_OBJECT_KEY` explicitly on path traversal (`/`, `\`, `..`, leading `.`). S3 client round-trip and SHA-256 verification passed against mocks; live B2 upload pending owner credentials. |
| Transactional Email (`Gmail API`) | `server/emailService.ts`, `scripts/test-gmail-delivery.ts` | Ready | HTTPS delivery, token caching, `401` refresh retry, `503` transient retry, `429` rate-limit handling, and `invalid_grant` abort verified with `fetchOverride`. Live send pending owner Google OAuth credentials. |
| External Migration Script | `scripts/migrate-to-external.ts` | Ready | `dryRun`, pre-migration `manifest.json` snapshot, transactional SQL inserts, SHA-256 B2 verification, and idempotent re-run verified on an isolated copy of `./data/`. |
| Encrypted DB Backups & Restore Drill | `.github/workflows/encrypted-db-backup.yml`, `scripts/verify-backup-restore.ts` | Ready | Scheduled daily `03:00 UTC` GitHub Action with `pg_dump`, `AES-256` GPG encryption, round-trip decrypt check, private B2 upload, and 30-day pruning. Local `gpg 2.2.27` round-trip passed; live `pg_dump`/`pg_restore` pending owner DB URL. |
| Render Blueprint & Health Check | `render.yaml`, `server.ts` (`/api/health`) | Ready | Configured for Render `free` Node web service (`NODE_VERSION=22.23.5`, `node server.ts`, `/api/health`). |

---

## 2. Phase 2 `./data/` Baseline Inventory (Read-Only Verified)

All verification scripts copied `./data/` to isolated `/tmp` directories and confirmed exact SHA-256 integrity before and after execution. Zero bytes in `./data/` were modified.

| File / Directory | Size (Bytes) | SHA-256 Checksum | Contents Summary |
| :--- | :---: | :--- | :--- |
| `data/pikko-store.json` | `111` | `cb8c9159c1cb824d83da6f049442bfa6a6f41cef46eb35c5eb7a9fd3f74f3926` | Clean launch state: `0` parents, `0` children, `0` saved artworks, `0` shared artworks, `0` registered devices. |
| `data/pikko-analytics.json` | `1199` | `a3f10a7def857b423085502c34991317e551d7c942485e0a1c39ebd27bd6175c` | Aggregate anonymous visitor sessions & pre-launch event counters (migrated cleanly into `analytics_visitor_sessions` and `analytics_events`). |
| `data/pikko-library.json` | `167701` | `18e6ab74a3ac99994b63979932dad5e442a26cd53a76e6d93d65b0bfae90a8d6` | `44` approved RIE colouring illustrations across 14 categories, with unique `fingerprint` and `geometryHash` constraints. |
| `data/private-uploads/` | `0` files | Empty directory | Zero legacy avatar uploads currently on disk (`private-uploads/` ready for empty migration skip). |

---

## 3. Phase 6 Security, Privacy & Dependency Findings

### 3.1 Resolved During Pre-Launch Audit
- **Object Key Path Traversal Hardening (`server/storage/objectStorage.ts`)**: `sanitizeObjectKey()` previously used `path.basename()`, which normalized `../etc/passwd` to `'passwd'` instead of rejecting traversal characters. Updated to reject `/`, `\`, `..`, leading `.`, whitespace, and any non-allowlisted character with `INVALID_OBJECT_KEY`.

### 3.2 Active Controls Verified
- **Fail-Closed Production Startup**: Under `NODE_ENV=production`, startup aborts if `PIKKO_SESSION_SECRET`, `DATABASE_URL`, or Backblaze B2 env vars (`B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APP_KEY`) are omitted (unless `PIKKO_ALLOW_LOCAL_STORAGE_DEV=1` is explicitly enabled).
- **Child Privacy & Cross-Parent Isolation**: Child profile images are stored only in private B2 objects served behind authenticated parent/device checks; database composite foreign keys reject orphaned or cross-parent references; rate limiting (`429`) protects registration, PIN verification, and shared-link lookups.
- **Transport & Browser Headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, production `HSTS`, and disabled `X-Powered-By` are active (`X-Frame-Options` is omitted intentionally for embedded preview compatibility).

### 3.3 Dependency Audit (`bun audit v1.4.4`)
- **Production Runtime Dependencies**: **0 vulnerabilities** (`express`, `pg`, `@aws-sdk/client-s3`, `nodemailer`, `dotenv`, `react`, `react-dom`, `lucide-react`, `motion`).
- **Build-Time Dev Dependencies (2 Moderate Advisories)**:
  - `glob@11.1.0` (`vite-plugin-pwa > workbox-build > glob`) — moderate AbortSignal timeout traversal advisory.
  - `minimatch@10.2.6, 5.1.9` (`vite-plugin-pwa > workbox-build > glob > minimatch`) — moderate ReDoS/amplification advisory.
  - *Assessment*: Build-time only during `vite build`; neither package executes on untrusted runtime requests in production. Upgrade `vite-plugin-pwa` in a planned post-launch maintenance window.

---

## 4. Phase 7 Free-Tier Capacity Sizing (~1,500 Soft Launch Free Accounts)

Target assumption for initial Soft Launch validation: **1,500 free family accounts**, averaging **1.5 children per family (~2,250 child profiles)**, **10 saved vector/action artworks per child (~22,500 artworks)**, **2 shared links per family (~3,000 shared artworks)**, **2 registered devices per family (~3,000 devices)**, and **~40% child avatar upload adoption (~900 private images @ ~150 KB avg)**.

| Stack Component | Estimated Soft Launch Usage | Free-Tier Allowance | Headroom & Operational Notes |
| :--- | :--- | :--- | :--- |
| **Neon PostgreSQL Free** | ~45–90 MB (tables, JSONB stroke actions, 44+ library items, indexes, 180-day analytics) | `0.5 GB` (`512 MB`) storage per project, pooled connections supported (`-pooler`) | **~82–91% storage headroom**. Uses pooled `DATABASE_URL` in Express and unpooled `MIGRATION_DATABASE_URL` for schema/migration/`pg_dump`. Watch compute-hour limits if background library factory runs aggressively (`PIKKO_DISABLE_BG_FACTORY` available if needed). |
| **Backblaze B2 Free (App + Backup Buckets)** | ~135 MB private child avatars (`~900 x 150 KB`) + ~30 days encrypted `pg_dump` backups (~150–300 MB compressed+GPG total) | `10 GB` free storage; daily free egress allowance (`3x` stored volume / `1 GB`+ Class B free tier caps) | **>95% storage headroom**. Always configure a Backblaze B2 **Caps & Alerts** hard limit (e.g. `$0` billing cap / `1 GB` daily download cap) on a no-card or zero-spend configuration. |
| **Render Free Web Service** | Single Node `22.23.5` web process (~120–180 MB RAM steady state), serves static `dist/` + API | `512 MB` RAM, `750` free instance hours/month, auto-sleeps after 15 min inactivity (~30–60s cold start) | Fits well inside `512 MB` RAM. Expect cold-start wake delay after idle periods during Soft Launch; health checks hit `/api/health`. |
| **Gmail API over HTTPS (`coloring.pikko@gmail.com`)** | Verification + occasional password/PIN reset emails (~50–150 emails/day peak during invite waves) | Standard consumer `@gmail.com` API limits (~500 recipients/day UI/consumer cap; internal `250 units/sec` quota) | Stays safely below daily consumer send limits if invitations are staggered in batches of ~100–200 parents/day. Requires OAuth consent screen set to **Production** (otherwise `refresh_token` expires every 7 days). |
| **GitHub Actions Backups** | 1 daily run x ~2 min (`03:00 UTC`) = ~60 min/month | `2,000` free minutes/month (private repos) or unlimited (public repos; secrets stay private) | **~97% CI minutes headroom**. Stores AES-256 encrypted `.dump.gpg` archives in a dedicated private B2 backup bucket and prunes archives older than the newest 30 backups. |
