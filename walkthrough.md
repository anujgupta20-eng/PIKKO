# Security Summary

During the Final Pre-Deployment Audit for PIKKO's Free Soft Launch, the backend API, authentication lifecycle, upload storage, HTTP headers, client state management, and deployment configuration were audited and hardened across the stack.

## Key Security Controls Implemented & Verified

1. **Configurable Data Isolation & Clean Production Startup (`server.ts`, `server/illustrationFactory.ts`)**
   - Added dynamic `PIKKO_DATA_DIR` support and injectable `createPikkoApp({ dataDir })` factory configuration so production deployments can mount persistent disks outside code directories and integration tests run cleanly in isolated temporary directories.
   - Deferred Vite dev middleware imports (`await import('vite')`) strictly behind `NODE_ENV !== 'production'` and separated type-only imports (`import type`) so native `NODE_ENV=production node server.ts` boots cleanly on Node.js v22 without dev tooling loaded.

2. **Server-Side Session Revocation, Token Versioning & Inactive-Account Blocking (`server.ts`, `src/context/AuthContext.tsx`)**
   - Embedded unique `jti` claims and `sessionVersion` (`ver`) into signed parent session tokens and Parent PIN unlock tokens (`signSessionToken`, `signParentUnlockToken`).
   - Added `POST /api/auth/logout` (called cleanly during `AuthContext.signOut`) to immediately revoke active session and PIN unlock `jti` values server-side.
   - Incremented `parent.sessionVersion` on password reset (`POST /api/auth/reset-password`) and account suspension (`POST /api/admin/account-status`), immediately invalidating previously issued session and Parent PIN tokens (`401`).
   - Blocked `suspended` and `deleted` accounts across verification and password-reset endpoints.

3. **Authentication & Endpoint Rate Limiting (`server.ts`)**
   - Added bounded-memory IP rate limiters (`createIpRateLimiter`) covering `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password` (paired with per-parent 15-minute cooldowns), `/api/shared/:shareToken`, and 30-second cooldowns on `/api/auth/resend-verification`.
   - Enforced 5-attempt failed Parent PIN brute-force lockouts (`429`) and device registration rate limits (`429`).

4. **Private Child Asset Protection & Registration Cleanup (`server.ts`)**
   - Child profile pictures are stored in `private-uploads/` outside static public folders, validated strictly via image magic bytes (`PNG`, `JPEG`, `WebP`, `GIF`), served exclusively through authenticated `GET /api/account/child-picture/:childId` (`Cache-Control: private, no-store`), and cleaned up automatically on replacement, deletion, or failed registration writes.

5. **HTTP Hardening, CORS Allowlist & Sanitized Error Handling (`server.ts`)**
   - Disabled `x-powered-by`, added `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `Strict-Transport-Security` when serving over HTTPS in production.
   - Enforced explicit same-origin / configured `APP_URL` CORS checks on `/api/*`, JSON `404` fallback for unknown API routes, and sanitized `/api/*` error responses (`400` malformed JSON, `413` oversized body, generic `500` message without stack trace leaks).

6. **Frontend Onboarding & Gallery Hygiene (`CreateAccountModal.tsx`, `ChildDashboard.tsx`, `PlaygroundSection.tsx`)**
   - Fixed closing the registration modal from `verify-plan` via the top-right `X` button so temporary registration Parent PIN unlock state is always finalized (`handleCloseAndFinish`).
   - Added two-step inline confirmation and error feedback for saved artwork deletion in `ChildDashboard`, and synchronized stale `activeSavedArtworkId` state in `PlaygroundSection`.

---

## PoC Verification

All checks below ran in isolated temporary directories (`PIKKO_DATA_DIR=/tmp/...`) without altering live `/app/applet/data/` stores.

### 1. Native Node v22 Production Server Boot & Security Headers
Executed:
```bash
NODE_ENV=production PORT=3199 PIKKO_DATA_DIR=/tmp/pikko-prod-smoke node server.ts
```
Observed results:
- `GET /api/health` -> `200 OK`: `{"ok":true,"service":"pikko-api","supportEmail":"coloring.pikko@gmail.com","emailConfigured":false,"freeDailyAllowance":5}`
- `GET /` -> `200 OK` (`2071` bytes serving compiled `dist/index.html`)
- Response headers verified: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `x-powered-by` absent.

### 2. End-to-End Integration Verification (Scenarios A–E)
Executed ephemeral HTTP integration suite against `createPikkoApp({ dataDir: tmpDir })`:
- **Scenario A (Free Registration, Verification & Daily 5 Allowance):** `POST /api/auth/register` created Free (`$0`) account (`dailyFreeLimit: 5`, `deviceLimit: 1`, `entitlements.watermarkOnPrint: true`), verified email via `POST /api/auth/verify-email`, signed in, and confirmed `GET /api/account/daily-allocation` persisted 5 varied pictures (`SCENARIO_A: PASS`).
- **Scenario B (Canvas Save Persistence & Paid Route Enforcement):** Saved and reloaded artwork via `/api/artwork/saved`, recorded daily usage via `POST /api/account/daily-usage` (`2/5`), and confirmed paid endpoints `/api/illustrations/gallery` (`403 SUBSCRIPTION_UPGRADE_REQUIRED`) and `/api/ai/generate-illustration` (`403 CREATIVE_PLUS_REQUIRED`) rejected Free accounts (`SCENARIO_B: PASS`).
- **Scenario C (Parent PIN Gate, Avatar Validation, PII-Free Share & 1-Device Shortcut):** Verified `403 PARENT_PIN_REQUIRED` without PIN token, `400` rejection on spoofed `<script>` PNG magic bytes, `401`/`200` private avatar access control + disk cleanup on delete, max-2 favorite categories & timezone updates, zero-PII public share output on `/api/shared/:shareToken`, 1-device limit enforcement (`403 DEVICE_LIMIT_REACHED`), credential-free `My PIKKO.url` download, and immediate `401` invalidation of both device cookie and `child-device` Bearer token upon `DELETE /api/devices/:deviceId` (`SCENARIO_C: PASS`).
- **Scenario D (Password Recovery & Token Invalidation):** Reset password via `/api/auth/reset-password`, verified both prior session token (`GET /api/auth/me` -> `401`) and prior Parent PIN token (`GET /api/devices` -> `401`) were immediately rejected, signed in with the new password, and confirmed saved artworks remained intact (`SCENARIO_D: PASS`).
- **Scenario E (Logout Revocation, Cross-Parent IDOR, PIN Lockout & API Hardening):** Verified `POST /api/auth/logout` revoked active Bearer & PIN tokens (`401`), cross-parent access to artworks/pictures failed (`403`/`404`), paid subscription attempt failed (`403 PAYMENT_REQUIRED`), 5 wrong PIN attempts triggered `429` lockout, unauthorized cross-origin `OPTIONS` returned `403`, and malformed JSON returned clean `400` without stack traces (`SCENARIO_E: PASS`).
