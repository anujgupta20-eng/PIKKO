# PROJECT_STATUS.md — PIKKO

## Current Phase
- **Completed Scope**: **Phase 16 — Free Infrastructure Migration & Integration** (Render Free Node.js 22 + Neon PostgreSQL Free + Backblaze B2 Free + Gmail API over HTTPS + GitHub Actions GPG Encrypted Backups).
- **Local Verification Status**: Passed `npm run build` (`vite build`), `npm run lint` (`tsc --noEmit`), Node.js v22 native syntax checks (`node --check`), native `NODE_ENV=production node server.ts` fail-closed DB rejection & `PIKKO_ALLOW_LOCAL_STORAGE_DEV=1` HTTP `200` boot smoke check, and our 6-part infrastructure verification suite: (1) fail-closed startup guards, (2) JSON E2E flow + admin brute-force lockout fix, (3) PostgreSQL composite FK `(parent_id, child_id)` enforcement + single-use PIN token replay guard + `503` DB outage fail-closed handling + Neon idle-friendly library lifecycle, (4) Backblaze B2 `@aws-sdk/client-s3` upload/head/get/delete + SHA-256 tamper & outage `503` checks, (5) Gmail API HTTPS OAuth2 caching + RFC 2822 MIME + `401`/`503`/`429` retry handling, and (6) `scripts/migrate-to-external.ts` snapshot manifest + idempotency + discrepancy-abort (`data/` preserved untouched).
- **Pending Live External Provisioning (`NOT TESTED` without live credentials)**:
  - Live Neon PostgreSQL database execution of `server/storage/schema.sql`, `npm run migrate:external`, and `pg_dump` / `npm run backup:verify` (PostgreSQL server & `pg_dump`/`gpg` live host credentials not present in sandbox).
  - Live Backblaze B2 `b2_private` bucket upload/head/get verification (`caps & alerts` set in dashboard).
  - Live Gmail API OAuth2 delivery via `npm run email:test-gmail -- <recipient>` after setting Google Cloud OAuth Consent Screen to **In Production** and adding `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET` / `GMAIL_REFRESH_TOKEN`.
  - Render Free deployment via `render.yaml` (`GET /api/health` check) and live visual Playwright browser QA across desktop/tablet/mobile.
- **Future Product Releases (Preserved & Gated)**:
  - **Real Payment Checkout & Webhooks (`paymentsCheckout`)**: Enable `$7.99` (`basic`) and `$10.99` (`creative-plus`) checkout/webhooks cleanly when ready.
  - **Public Book Creator (`bookCreator`) & Merchandise (`marketplace`)**: Feature flags in `src/config/features.ts` remain hidden cleanly until launch.

## Implemented in Latest Milestone (Phase 14)
- **Children's Paintbook Visual System & Decorations (`src/index.css`, `src/components/PaintbookDecorations.tsx`)**:
  - Added `.pikko-paper-dots` craft canvas texture, `.pikko-paintbook-card` tactile cutout drop shadows, `overflow-x: clip` horizontal overflow protection, and `#1E1B4B` ink-outlined SVG doodles (`PaintSplashDoodle`, `PlayfulCrayonDoodle`, `RainbowArcDoodle`, `SparkleStarDoodle`).
- **Full-Width Multi-Page Redesign & Content Deduplication (`Navbar.tsx`, `HeroSection.tsx`, `HomeParentStudioSection.tsx`, `PicoPlaySection.tsx`, `HowItWorksSection.tsx`, `PricingSection.tsx`, `SafetySection.tsx`, `Footer.tsx`, `App.tsx`)**:
  - Expanded public desktop containers to `max-w-[1400px]` (`px-4 sm:px-8 lg:px-10`) with multi-column compositions: asymmetrical Paintbook Desk Hero (Logo 3 + Mascot artists + swatches), 6 interactive theme shortcuts, 3-step How It Works preview, single-ownership `/pico-play`, `/how-it-works`, `/pricing`, and `/safety` pages, and preserved full `Parent Studio` and 6-commitment Safety copy without cross-page CTA clutter.
- **Restored Core Shared Data Modules (`src/data/phase1Data.ts`, `src/data/contentSafety.ts`, `src/data/rieEngine.ts`, `src/data/illustrationLibrary.ts`, `src/data/bookLibrary.ts`)**:
  - Recreated and verified all shared TS data definitions powering RIE procedural illustrations (`14` categories × `5` age tiers), child-safety prompt/SVG guards, pricing plans, and printable book templates.

## Implemented in Latest Milestone (Phase 13)
- **Authenticated Background Music Player (`src/audio/pikkoMusicLibrary.ts`, `src/context/MusicPlayerContext.tsx`, `src/components/BackgroundMusicPlayer.tsx`, `server.ts`)**:
  - Added 14 original, vocal-free instrumental compositions (glockenspiel, xylophone, soft piano, ukulele, marimba, flute, music box) synthesized cleanly via single-instance Web Audio API with smooth fade transitions, non-repeating track shuffle progression, Play / Pause / Mute-Unmute controls, and full audio teardown on logout.
  - Never auto-starts playback on login; persists per-child `muted` / `paused` preferences (`PUT /api/account/child-music-preferences`) for both parent and desktop-shortcut sessions; strictly hidden on public pages and `Pico Play`.
- **Child Profile Image Integration (`src/components/ChildAvatar.tsx`, `src/context/AuthContext.tsx`, `ChildDashboard.tsx`, `PlaygroundSection.tsx`, `ParentAccountSection.tsx`, `Navbar.tsx`)**:
  - Replaced `activeChildAvatarUrl`-only loading with multi-child authenticated Bearer ObjectURL fetching (`childAvatarUrls`) and consistent `ChildAvatar` rendering (`object-cover` with PIKKO mascot fallback) across multi-child pickers, Welcome banner, `Navbar`, `PlaygroundSection` bar, Parent Studio header, `[Child Name]'s Activity`, and artwork attribution chips.
- **Website Navigation, Concise Homepage, Parent Studio & Dedicated `Safety` Page (`Navbar.tsx`, `HeroSection.tsx`, `HomeParentStudioSection.tsx`, `SafetySection.tsx`, `Footer.tsx`, `App.tsx`, `server/analyticsStore.ts`)**:
  - Updated top nav to `Home | Pico Play | How It Works | Plans & Soft Launch | Safety` with right-side `Sign In | Create Free Account`.
  - Kept homepage concise (Hero, Key Features Strip, `Hi, I'm PIKKO!`, separate-page quick links, and preserved verbatim `Parent Studio` section) while moving detailed sections cleanly to `/how-it-works`, `/pricing`, and `/safety`.
  - Added dedicated `/safety` (`SafetySection.tsx`) with verified claims matching runtime behavior, clickable `coloring.pikko@gmail.com`, `Create Free Account` CTA, and consistent `Footer` links.

## Implemented in Prior Milestone (Phase 10 & 11)
- **PIKKO Print Watermark for Free Accounts (`src/components/PikkoPrintWatermark.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/BookCreatorSection.tsx`, `src/index.css`)**:
  - Added discreet bottom-footer watermark (`PikkoOfficialLogo` + `"Printed with PIKKO · Free Edition"` + `coloring.pikko@gmail.com` + optional `Page X of Y`) rendered outside SVG colouring boundaries in both on-screen **Print Preview** and `@media print` browser print output, including every page of multi-page colouring books.
  - Preserved entitlement structure (`entitlements.watermarkOnPrint`) so future paid subscriptions print without watermarks automatically.
- **Free-Only Subscription Visibility (`src/components/PricingSection.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/AdminDashboard.tsx`, `src/data/phase1Data.ts`, `server.ts`)**:
  - Kept Free ($0/mo) exclusively active and selectable while clearly greying out Standard ($7.99/mo) and Premium ($10.99/mo) cards as disabled, non-clickable `Coming Soon` previews; removed hardcoded tester tier switchers from Admin.
- **Free Daily Image Allowance Temporarily Increased from 2 to 5 (`server.ts`, `server/illustrationFactory.ts`, `src/context/AuthContext.tsx`, `src/components/ChildDashboard.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/ParentAccountSection.tsx`)**:
  - Configured via `PIKKO_FREE_DAILY_ALLOWANCE` (default `5`); selects 5 varied prepared-library images across categories daily (zero AI calls), upgrades existing 2-slot daily allocations non-destructively, persists `accessedImageIds` + remaining usage counters via `POST /api/account/daily-usage`, and fixes `PlaygroundSection` slot rendering (`Boolean(dailyAllocation?.items?.length)`).
- **Contact & Transactional Email Configuration (`server/emailService.ts`, `server.ts`, `src/components/Footer.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksSection.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/SignInModal.tsx`, `src/components/ParentPinGateModal.tsx`, `src/App.tsx`)**:
  - Displayed clickable `mailto:coloring.pikko@gmail.com` across Website Footer, Hero/How It Works Contact cards, Parent Account Help & Support, and auth/recovery modals.
  - Implemented `nodemailer` SMTP transport and 7 escaped HTML/text templates (Welcome/Verify, Email Verified Confirmation, Resend Verification, Password Reset Link, Forgot PIN Link, Password Changed Alert, Parent PIN Changed Alert) with `#verify-email=` and `#reset-password=` hash handlers and transparent `emailDelivery` status reporting.
