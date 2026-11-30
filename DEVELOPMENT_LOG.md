# DEVELOPMENT_LOG.md — PIKKO

## 2026-11-23 — Phase 1 Initial Build, Branding, Playground & Book Creator Updates
- Completed multi-page PIKKO web app with official Pikko Logo 3, distributed PIKKO pencil mascot activity poses, 51 custom cartoon icons, cheerful pastel theme, freehand Playground colouring engine, and 14-category Book Creator.

## 2026-11-23 — Account Registration, Sign-In Modal, Child Dashboard & PIKKO DOODLE TOOLS
- Added Express + Vite middleware backend (`server.ts`), salted `scrypt` auth, email verification, password reset, private child photo storage, Child Dashboard, and left-side `PIKKO DOODLE TOOLS` with 12 basic + up to 20 custom child palette colours.

## 2026-11-23 — Dashboard Refinements, Parent PIN, Full-Screen Canvas, RIE & Daily 2-Picture Allocation
- **Child & Parent Separation (`src/components/ChildDashboard.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/Navbar.tsx`, `src/App.tsx`)**:
  - Simplified Child Dashboard to 4 child-focused cards (`Start Colouring`, `Available Daily Pictures`, `Saved Artwork`, `Share My Artwork`).
  - Added route-level and header-level Parent PIN guards (`books`, `shop`, `pricing`, `account` locked in Child Mode) and clean switch back to Child Dashboard via `lockParentMode()`.
- **6-Digit Parent PIN (`server.ts`, `src/components/ParentPinGateModal.tsx`, `src/components/CreateAccountModal.tsx`)**:
  - Generated unique random 6-digit PINs per account using `crypto.randomInt(100000, 1000000)`, hashed with salted `scrypt`, verified with 5-attempt lockout protection, and issued short-lived HMAC-signed `X-Parent-Pin-Token` headers for parent APIs.
- **Code-Based RIE & Fullscreen Colouring (`src/data/rieEngine.ts`, `src/data/illustrationLibrary.ts`, `src/components/PlaygroundSection.tsx`, `src/components/ArtworkSvgRenderer.tsx`)**:
  - Built pure TypeScript procedural RIE engine spanning 14 categories × 6 unique subjects × 4 scenic backdrop layers; exposed 8 unique illustrations per category with **Previous Image** / **Next Image** cycling and maximised responsive SVG colouring canvas.
- **Favourite Categories, Daily 2-Picture Allocation & Two-Tier Sharing (`server.ts`, `src/context/AuthContext.tsx`)**:
  - Added `PUT /api/account/child-preferences` (max 2 favourites + timezone) and `GET /api/account/daily-allocation` enforcing Scenarios A, B, and C persisted per child per date (`Asia/Kolkata` default) with zero Creative Plus credit cost.
  - Added saved artwork persistence (`GET/POST/DELETE /api/artwork/saved`), child-to-parent inbox (`POST /api/artwork/share-to-parent`, `GET /api/artwork/parent-shared`), and anonymous `#shared=<token>` / `GET /api/shared/:shareToken` viewer with zero child PII.
- **Verification**:
  - Verified all 14 RIE category galleries (560 generated checks across 5 seeds), Scenarios A/B/C, backend HTTP PIN guards (`403`/`429`), daily persistence, sharing isolation, `vite build`, and `tsc --noEmit` (`ALL_BACKEND_AND_RIE_TESTS_PASSED`).

## 2026-11-23 — Subscription-Based Image Access, Footer Removal, Parent PIN Recovery & Mascot/Logo Updates
- **Subscription Enforcement (`server.ts`, `src/context/AuthContext.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/BookCreatorSection.tsx`)**:
  - Added `/api/account/entitlements`, `/api/illustrations/gallery`, `/api/illustrations/navigate`, `/api/ai/generate-illustration`, and `/api/ai/generate-book-page` enforcing Free (2 daily pictures only, no category/navigation/AI), Basic (category/navigation without AI), and Creative Plus (category/navigation + 60/month AI credit limit).
  - Preserved per-image session stroke drafts & saved artworks when navigating between illustrations.
- **Footer Removal After Login (`src/App.tsx`)**:
  - Guarded `<Footer />` on `!parent` so logged-in child and parent sessions have a clean, focused app layout across all views while unauthenticated visitors keep the public footer.
- **Parent PIN Forgot & Single-Use Recovery (`server.ts`, `src/components/ParentPinGateModal.tsx`, `src/App.tsx`)**:
  - Added `POST /api/auth/forgot-pin`, `GET /api/auth/verify-pin-reset-token`, and `POST /api/auth/reset-pin-with-token` with masked registered email display, ownership confirmation, 3-per-15-minute request rate limiting, 15-minute single-use SHA-256 token hashing, immediate invalidation of old PINs, and dedicated `#pin-reset=<token>` view.
- **Public Logo & Authenticated Mascot Polish (`src/components/Navbar.tsx`, `src/components/Footer.tsx`, `src/components/HeroSection.tsx`, `src/components/ChildDashboard.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/PlaygroundSection.tsx`)**:
  - Enlarged `Pikko_Logo_3_e144d991.png` across the public website header, hero, and footer; standardized all logged-in screens on `Pikko_ed861a6a.jpg` (`PikkoOfficialMascot`) in crisp white rounded frames.
- **Verification**:
  - Ran `vite build`, `tsc --noEmit`, and end-to-end Express integration tests verifying Free/Basic/Creative Plus `403`/`429` rules, 60-credit ceiling, PIN recovery rate limits, single-use token replay rejection, and old PIN invalidation (`ALL_SUBSCRIPTION_AND_PIN_RECOVERY_TESTS_PASSED`).

## 2026-11-23 — Full-Screen Colouring Playground UI Optimisation
- **Header Removal & Zero-Scroll Viewport (`src/App.tsx`, `src/components/PlaygroundSection.tsx`)**:
  - Removed `<Navbar />` exclusively when `activePage === 'playground'` (`!sharedToken && !pinResetToken`), keeping public and dashboard headers unchanged, and added a compact `← Dashboard` / `← Home` navigation control in the workspace bar.
  - Constrained the Playground shell to `h-[100dvh] overflow-hidden` (`print:h-auto print:overflow-visible`) so desktop, tablet, and mobile layouts remain scroll-free while printing stays crisp.
- **Proportional Auto-Fit Canvas (`src/components/PlaygroundSection.tsx`)**:
  - Integrated a `ResizeObserver` on the canvas stage to calculate the largest centred `16:10` container matching available width and height without cropping, stretching, or distortion across browser resizes.
- **Compact Grouped Left Toolbar & Mobile/Tablet Dock (`src/components/PlaygroundSection.tsx`)**:
  - Organised the desktop sidebar into 4 tight sections: Drawing Tools (`Crayon`, `Brush`, `Bucket`, `Eraser`, `Size`, `Stay inside lines`, `Outline`), Colour Palette (12 basic grid + collapsible custom colours up to 20 + `Add Colour`), Editing Controls (`Undo`, `Redo`, `Erase All`), and Artwork Actions (`Save`, `Download`, `Print`, `Print to Products`).
  - Added a responsive `< lg` horizontal tool + swatch strip with a non-displacing collapsible `Tools` drawer for tablet and mobile touch play.
- **Verification**:
  - Verified clean compilation (`vite build`), TypeScript type checking (`tsc --noEmit`), and dev server reload.

## 2026-11-23 — Website Polishing, Feature Gating, Test Accounts, Analytics & Free Soft Launch
- **Website Text, Theme & Visual Polish (`index.html`, `metadata.json`, `src/data/phase1Data.ts`, `src/components/HeroSection.tsx`, `src/components/HowItWorksSection.tsx`, `src/components/PricingSection.tsx`, `src/components/Navbar.tsx`, `src/components/Footer.tsx`)**:
  - Updated all public headlines and descriptions for an honest Free Soft Launch (`Free ($0)` active today; upcoming plans clearly labeled `Coming Soon` with fake progress bars removed), preserving `"Little hands. BIG imagination!"`, Logo 3, and the official Library Mascot.
  - Enriched Hero and How It Works with colourful pastel gradients and crisp vector star/cloud accents.
- **Central Feature Registry & Unfinished Feature Hiding (`src/config/features.ts`, `src/App.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/CreateAccountModal.tsx`)**:
  - Preserved `BookCreatorSection`, `MarketplaceSection`, and checkout code cleanly while hiding unfinished sections (`Books`, `Marketplace`, `Print to Products`) from public and ordinary parent navigation and guarding `#books`/`#shop` direct URLs.
- **Test Account Controls & Billing Guard (`server.ts`, `src/context/AuthContext.tsx`, `src/components/AdminDashboard.tsx`)**:
  - Enforced server-side `403 PAYMENTS_NOT_LAUNCHED` when ordinary accounts attempt to switch to paid plans; added Admin-only `isTestAccount` toggling and `Free` / `Basic` / `Creative Plus` tier switching (unlocking gallery browsing and internal `AI Scene` testing on marked test accounts).
  - Preserved unrelated `anuj.gupta20@gmail.com` intact (confirming `anuj.gup20@gmail.com` did not exist).
- **Separate Privacy-First Analytics & Private `#admin` Console (`server/analyticsStore.ts`, `server.ts`, `src/components/PrivacyNoticeBanner.tsx`, `src/components/AdminDashboard.tsx`)**:
  - Stored anonymous public visit, country, device/browser, referrer, registration, sign-in, and masked failed sign-in events in `data/pikko-analytics.json` separate from `data/pikko-store.json` with zero raw IPs and zero child PII.
  - Added server-authenticated `#admin` console (`PIKKO_ADMIN_PASSCODE` env or one-time `scrypt` first-run setup) with Overview KPIs, Country breakdown, Registrations, Sign-Ins & Failed Sign-Ins, Activity breakdown, and date/search filters.
## 2026-11-23 — Free Public Hosting Preparation (`HOSTING_AND_DEPLOYMENT.md`, `.env.example`)
- **Free Public Hosting Preparation (`HOSTING_AND_DEPLOYMENT.md`, `.env.example`)**:
  - Documented Render Free Web Service, Cloud Run Free Tier, and Railway/Fly.io deployment workflows and production secrets.

## 2026-11-24 — Automatic Colouring Sketch Generation Engine & Child-Safety Guardrails
- **Procedural RIE Age Complexity & Pose Scaling (`src/data/rieEngine.ts`, `src/data/illustrationLibrary.ts`, `src/components/ArtworkSvgRenderer.tsx`)**:
  - Added 5 age complexity tiers (`3-4`, `5-6`, `7-8`, `9-10`, `11+`), dynamic outline thickness (`recommendedOutlineWidth`), toddler-friendly 3-pose + clean sky rotation (72+ unique `3-4` sketches per category, 1,008+ across all 14 categories), story props, accessories, mood details, Big & Little companion poses, and client `registerDynamicIllustrations` registry.
- **Child-Safety Filtering (`src/data/contentSafety.ts`)**:
  - Built shared pure-TS `validatePromptSafety` & `validateIllustrationSafety` blocking unsafe words/themes, watermarks/script elements, and solid-fill grey shading while preserving wholesome phrases (`shooting star`, `shooting comet`).
- **Central Sketch Library & Bounded Background Factory (`server/illustrationFactory.ts`, `server.ts`, `data/pikko-library.json`)**:
  - Implemented isolated atomic central library store (`data/pikko-library.json`) with SHA-256 geometry & fingerprint dedupe, 42 seeded baseline sketches across 14 categories, daily 2-picture assignment + auto-fill matching `child.ageGroup`, bounded background generation ticks (`maxPerTick=2`, pause/resume, `PIKKO_DISABLE_BG_FACTORY=1`), and strict prompt safety before Creative Plus credit deduction.
- **Parent, Child & `#admin` Controls (`src/components/CreateAccountModal.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/AdminDashboard.tsx`)**:
  - Added child age complexity selection on signup & unified Manage Child Profile update, Playground outline syncing, and `#admin` **Illustration Engine** tab for KPI monitoring, manual batch generation, category stock controls, factory pause/resume, and visual sketch moderation (`Approve` / `Reject` / `Delete`).
- **Verification**:
  - Passed `vite build`, `tsc --noEmit`, 1,680-illustration procedural & safety sweep (all 14 categories × 6 subjects × 4 poses × 5 age tiers), and full isolated Express HTTP integration suite testing auth, Free Soft Launch billing blocks, daily idempotency, admin RBAC, safety-before-credit enforcement, and store isolation.

## 2026-11-24 — Desktop Shortcut (`My PIKKO` PWA) & Registered Device Management
- **Subscription Device Limits & Non-Destructive Downgrades (`server.ts`, `src/data/phase1Data.ts`)**:
  - Added per-plan device slot limits (`free`: 1, `basic`: 2, `creative-plus`: 3), persistent `registeredDevices` storage in `data/pikko-store.json`, repeat browser-installation slot reuse via `pikko_install_id`, and downgrade handling marking excess devices `selection-required` instead of silently deleting them.
- **Installable `My PIKKO` PWA & Official Mascot Icons (`vite.config.ts`, `index.html`, `tsconfig.json`, `public/`, `src/hooks/usePWAInstall.ts`)**:
  - Generated PNG icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`) directly from `/public/assets/aistudio/Pikko_ed861a6a.jpg` using ImageMagick (zero AI mascot alterations).
  - Configured `vite-plugin-pwa` (`My PIKKO`, `#7C3AED` theme color, `#FFFDF7` background, `standalone` mode, `/api/` excluded from SW navigation fallback & cached as `NetworkOnly`) and created `usePWAInstall` handling `beforeinstallprompt`, `appinstalled`, standalone detection, and OS/browser shortcut guidance.
- **Parent Device Management & Child-Safe One-Click Shortcut (`src/components/RegisteredDevicesPanel.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/ChildDashboard.tsx`, `src/components/Navbar.tsx`, `src/context/AuthContext.tsx`, `src/App.tsx`, `server.ts`)**:
  - Added **Parent Dashboard → Settings → Registered Devices** (`Registered Devices: X of Y`, `Register This Device`, `Keep Active` swap, `Rename`, `Replace`, `Sign Out`, `Remove`), enforcing `requireParentSession` + 6-digit Parent PIN (`X-Parent-Pin-Token`), friendly limit messaging, and registration rate limiting (`429`).
  - Added `GET /api/device-shortcut/session` issuing `HttpOnly` signed device session cookies (`SameSite=None; Secure; Partitioned` on HTTPS, `SameSite=Lax` on local HTTP) and scoped `child-device` Bearer tokens landing directly on Child Dashboard (`"Welcome back! Let's colour something wonderful today!"`) with zero parent PII, zero sibling cross-access, and CSRF Origin verification on cookie sign-out.
- **Verification**:
  - Passed `npm run build` (`dist/manifest.webmanifest` + SW bundle), `npm run lint` (`tsc --noEmit`), and an isolated 17-scenario Express HTTP integration test verifying plan limits (`1/2/3`), PIN enforcement, session version rotation on repeat registration, copied shortcut rejection without cookies, child-device RBAC & sibling isolation, downgrade `selection-required` swap/recovery, remote sign-out + replace, CSRF Origin checks, and rate limiting (`ALL_17_DEVICE_AND_SECURITY_SCENARIOS_PASSED`).

## 2026-11-24 — Public Playground (`Pico Play`), Route & Workspace Separation, 3-Tier Registration & Allowlisted Testing
- **Public Playground (`Pico Play`) & SPA Routing (`src/components/PicoPlaySection.tsx`, `src/App.tsx`, `src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/Footer.tsx`, `src/context/AuthContext.tsx`)**:
  - Renamed public navigation `"Playground"` to **`Pico Play`** (`/pico-play`) and implemented `PicoPlaySection` across all 14 `CATEGORY_LIST` categories (up to 4 sample illustrations per category, interactive drawing canvas, PNG download, and Sign In / Create Account / Return to My Workspace actions).
  - Implemented SPA path routing (`/`, `/pico-play`, `/app`, `/app/studio`, `/login`, `/register`, `/account/settings`, `/how-it-works`, `/pricing`, `/books`, `/shop`) preserving query strings and existing hash routes (`#admin`, `#shared=`, `#pin-reset=`), with strict auth separation on `/app` and `/app/studio` and preservation of explicit `/pico-play` visits during device-shortcut boot.
- **3-Tier Registration Without Payment Gateway (`src/components/CreateAccountModal.tsx`, `src/components/SignInModal.tsx`, `src/components/PricingSection.tsx`, `server.ts`)**:
  - Added full-page `/login` (`SignInPanel`) and `/register` (`CreateAccountPanel`) alongside modal entry points, offering **Free (`$0/mo`)**, **Standard (`$7.99/mo`)**, and **Premium (`$10.99/mo`)** plan cards during signup.
  - Stored `selectedPlan` and `subscriptionStatus` (`'active'` for Free; `'awaiting-payment'` for Standard/Premium while enforcing Free capabilities until live payment checkout), preserving case-insensitive duplicate email checks (`409`).
- **Allowlisted Testing (`anuj.gupta20@gmail.com`) & Account Settings (`server.ts`, `src/components/ParentAccountSection.tsx`, `src/components/ChildDashboard.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/RegisteredDevicesPanel.tsx`, `src/config/features.ts`)**:
  - Enforced server-side `AUTHORIZED_SUBSCRIPTION_TESTER_EMAILS` (`anuj.gupta20@gmail.com`) with `403 PAYMENT_REQUIRED` for ordinary paid-plan attempts and PIN-protected tier switching (`Free` <-> `Standard $7.99` <-> `Premium $10.99`) with confirmation modal and non-destructive device recalculation for the allowlisted tester.
  - Added Account & Subscription Status Summary card in `/account/settings`, plan/device/status badges on `ChildDashboard`, and `+ Theme` (`customThemePrompt`) custom AI scene input in `PlaygroundSection` for Creative Plus (`$10.99`).
- **Verification**:
  - Passed `vite build`, `tsc --noEmit`, and live Express E2E verification across SPA routes, Free (`$0`) entitlements, ordinary Standard (`$7.99`) / Premium (`$10.99`) awaiting-payment restrictions, and allowlisted tester `Free -> Standard -> Premium -> Free` transitions preserving saved artworks (`data/pikko-store.json` & `data/pikko-analytics.json` restored untouched).

## 2026-11-25 — Consolidated Application Audit, Free Account Activation ($0 Only), `[Child Name]'s Activity`, Shortcut Download & User-Chosen PINs
- **Canvas & Dashboard Bug Fixes (`src/components/PlaygroundSection.tsx`, `src/components/ChildDashboard.tsx`)**:
  - Fixed Free-plan canvas state-wipe bug by guarding `launchPlaygroundTarget` sync via `lastHandledLaunchNonceRef` and checking both `customIllustration?.imageId` and `categoryGallery[galleryIndex]?.imageId` + `Boolean(activeSavedArtworkId)`.
  - Fixed empty Saved Artwork `"Start Colouring"` card button in `ChildDashboard` so it launches `resolvedDailyPictures[0]` directly into the studio.
- **Free Accounts Activated Exclusively (`server.ts`, `src/components/PricingSection.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/ParentAccountSection.tsx`, `src/data/phase1Data.ts`)**:
  - Disabled `isAuthorisedTesterEmail` / `canSwitchTiersWithoutPayment` payment bypasses so every signup receives `free` (`$0/mo`, 2 daily pictures, 1 registered device), while `$7.99` and `$10.99` plans remain visible as inactive `Coming Soon · Future Plan` previews (`403 PAYMENT_REQUIRED` on upgrade endpoints).
- **Dynamic `[Child Name]'s Activity` & `Colouring Studio` Removal (`src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/SignInModal.tsx`, `src/components/PicoPlaySection.tsx`, `src/components/ParentAccountSection.tsx`, `server.ts`)**:
  - Removed `"Colouring Studio"` / `"Coloring Studio"` links from top/parent navigation and dynamically renamed `"My Workspace"` references to `[Child Name]'s Activity` (`Child Activity` fallback).
  - Added PIN-protected `GET /api/account/child-activity` (with cross-account `404` isolation) and made `[Child Name]'s Activity` the default active tab in Parent Dashboard featuring SVG artwork thumbnails, `Recently Saved` vs `Previously Saved` filter pills, `Created`/`Last Updated` timestamps, Artwork Viewer modal (Download PNG + Copy Safe Family Link), and chronological Activity Timeline.
- **Windows `.url` Shortcut & My Registered Devices (`public/favicon.ico`, `index.html`, `vite.config.ts`, `server.ts`, `src/components/RegisteredDevicesPanel.tsx`, `src/context/AuthContext.tsx`)**:
  - Added multi-size `public/favicon.ico` (64/48/32/16px) and PIN-protected `GET /api/devices/shortcut-file` returning credential-free `[InternetShortcut]` `My PIKKO.url` pointing to `${origin}/app` + `${origin}/favicon.ico`, paired with **Download Desktop Shortcut**, exact `"Your PIKKO shortcut is ready! Move it to your desktop. Your child can now click the PIKKO icon to start colouring."` banner, and **My Registered Devices** table (`Registration Date`, `Last Active Date`, `Rename`, `Replace`, `Sign Out`, `Remove`).
- **User-Chosen 6-Digit Parent PIN (`server.ts`, `src/components/CreateAccountModal.tsx`, `src/components/ParentPinGateModal.tsx`, `src/App.tsx`)**:
  - Eliminated random auto-generated PINs; parents now create & confirm their own 6-digit numeric PIN (`scrypt`-hashed, Show/Hide toggles, match validation) during registration and legacy PIN setup while retaining `#pin-reset=<token>` recovery.
- **Verification**:
  - Passed `vite build` (`compile_applet`), `tsc --noEmit` (`lint_applet`), and live isolated E2E Express tests verifying `PORT` startup, `/favicon.ico`, user-chosen PIN hashing/validation, `403 PAYMENT_REQUIRED` on paid plans, 2-picture daily allocation, artwork save & re-login persistence, `GET /api/account/child-activity` isolation, Free=1 device cap, credential-free `My PIKKO.url`, `child-device` auto-login isolation, and device revocation (`ALL_E2E_CHECKS_PASSED`).

## 2026-11-25 — Phase 10 & 11: Free Print Watermarking, 5 Daily Images, Coming-Soon Paid Tiers, `coloring.pikko@gmail.com` Email Service & Pre-Launch Audit
- **Free Account Print Watermarking (`src/components/PikkoPrintWatermark.tsx`, `src/index.css`, `src/components/PlaygroundSection.tsx`, `src/components/BookCreatorSection.tsx`, `src/App.tsx`)**:
  - Added `PikkoPrintWatermark` displaying `PikkoOfficialLogo`, `"Printed with PIKKO · Free Edition"`, optional `Page X of Y`, and `coloring.pikko@gmail.com` outside SVG drawing bounds.
  - Added Print Preview modal in `PlaygroundSection`, `@media print` page-break/color rules, `print:hidden` navigation/chrome, and `data-testid="book-print-pages"` rendering a discreet footer watermark on every single printed page of multi-page colouring books while keeping `entitlements.watermarkOnPrint` configurable per plan.
- **5 Daily Images Allowance & Usage Persistence (`server.ts`, `server/illustrationFactory.ts`, `src/context/AuthContext.tsx`, `src/components/ChildDashboard.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/ParentAccountSection.tsx`)**:
  - Configurable via `PIKKO_FREE_DAILY_ALLOWANCE` (default `5`), picking 5 unique library illustrations across categories per day (zero AI calls), upgrading older 2-slot day entries non-destructively, persisting `accessedImageIds` + remaining usage counts via `POST /api/account/daily-usage`, and updating `PlaygroundSection` daily slot rendering (`Boolean(dailyAllocation?.items?.length)`).
- **Free-Only Subscriptions & UI Cleanup (`src/components/PricingSection.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/AdminDashboard.tsx`, `src/data/phase1Data.ts`)**:
  - Locked Free ($0/mo) as the only active/selectable plan; greyed out and disabled Standard ($7.99/mo) & Premium ($10.99/mo) cards as non-clickable `Coming Soon` previews; removed tester plan-switch shortcuts from `AdminDashboard.tsx`.
- **Contact & Transactional Email Configuration (`server/emailService.ts`, `.env.example`, `server.ts`, `src/components/Footer.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksSection.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/SignInModal.tsx`, `src/components/ParentPinGateModal.tsx`, `src/App.tsx`)**:
  - Exposed `coloring.pikko@gmail.com` (`mailto:coloring.pikko@gmail.com`) across footer, contact/support sections, and auth modals.
  - Added `nodemailer` transport and 7 escaped HTML/plain-text email templates with `From: PIKKO <coloring.pikko@gmail.com>`, `Reply-To: coloring.pikko@gmail.com`, `#verify-email=` & `#reset-password=` hash handlers, `GET /api/auth/verify-password-reset-token`, and honest `emailDelivery` status reporting when SMTP credentials are absent or fail.

## 2026-11-25 — Phase 12: Homepage Refinement & Soft Launch Communication
- **Navigation & Homepage Flow (`src/components/Navbar.tsx`, `src/App.tsx`, `src/components/HeroSection.tsx`)**:
  - Updated top public navigation to `Home | Pico Play | How It Works | Plans & Soft Launch` paired with `Sign In | Create Free Account`.
  - Added visible **PIKKO SOFT LAUNCH – NOW OPEN!** announcement banner near the top of the homepage communicating immediate free tryout, open Free family accounts, 5 daily pictures, future paid tiers, and parent feedback (`coloring.pikko@gmail.com`).
  - Refined Hero copy and kept strictly two hero CTA buttons (`Explore Pico Play` and `Create Free Family Account`), followed by the 4-item Key Features Strip and `Hi, I'm PIKKO!` mascot introduction without repeated CTA buttons.
- **How PIKKO Works, Plans, Parent Studio, Safety & Footer (`src/components/HowItWorksSection.tsx`, `src/components/PricingSection.tsx`, `src/components/HomeParentAndSafetySections.tsx`, `src/components/Footer.tsx`, `src/data/phase1Data.ts`)**:
  - Updated `How PIKKO Works` to the 5-step actual user journey with visual icons/mascots and removed duplicated CTA, privacy, and contact blocks.
  - Updated `Plans & Soft Launch` to cleanly display `Free – $0` (active), `Standard – $7.99` (Coming Soon, greyed out, disabled), and `Premium – $10.99` (Coming Soon, greyed out, disabled).
  - Added dedicated `Parent Studio` and `Child Privacy & Parent Safety` homepage sections matching implemented capabilities and streamlined `Footer.tsx` into 3 concise sections (`Explore PIKKO`, `Child Privacy & Parent Control`, `Connect With Us`).

## 2026-11-26 — Phase 13: Background Music Player, Child Profile Image Integration, Concise Homepage, Parent Studio Preservation & Dedicated Safety Page
- **Authenticated Background Music Player (`src/audio/pikkoMusicLibrary.ts`, `src/context/MusicPlayerContext.tsx`, `src/components/BackgroundMusicPlayer.tsx`, `server.ts`)**:
  - Created 14 original vocal-free child-friendly instrumental compositions (glockenspiel, xylophone, piano, ukulele, marimba, flute, music box) with single-instance Web Audio synthesis, smooth fade transitions, non-repeating track progression, Play/Pause/Mute-Unmute controls, and full teardown on sign-out.
  - Enforced zero auto-start on login/session load, persisted per-child `muted` & `paused` preferences (`PUT /api/account/child-music-preferences`) for both parent and `child-device` shortcut sessions, preserved continuous playback across authenticated routes, and kept the player excluded from public pages and `Pico Play`.
- **Child Profile Image Integration (`src/components/ChildAvatar.tsx`, `src/context/AuthContext.tsx`, `src/components/ChildDashboard.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/ParentAccountSection.tsx`, `src/components/Navbar.tsx`)**:
  - Added `childAvatarUrls` multi-child Bearer photo fetching with revocable ObjectURL cleanup and rendered `ChildAvatar` (`object-cover` with PIKKO mascot fallback) across multi-child pickers, Welcome banner, `Navbar`, `PlaygroundSection`, Parent Studio header, `[Child Name]'s Activity`, and artwork cards.
- **Website Navigation, Concise Homepage, Parent Studio & Dedicated `Safety` Page (`src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/HomeParentStudioSection.tsx`, `src/components/SafetySection.tsx`, `src/components/Footer.tsx`, `src/App.tsx`, `server/analyticsStore.ts`)**:
  - Added `'safety'` (`/safety`) to routing, navigation (`Home | Pico Play | How It Works | Plans & Soft Launch | Safety`), Footer links, and public analytics allowlist.
  - Restored a concise non-repetitive homepage featuring the preserved `Parent Studio` section alongside summary links to dedicated `/how-it-works`, `/pricing`, and `/safety` pages.
- **Verification**:
  - Passed `vite build`, `tsc --noEmit`, unit checks for the 14-track music controller, live Express HTTP E2E tests (child avatar privacy `401`/`404`/`200`, `PUT /api/account/child-music-preferences` for parent and `child-device` sessions, `/safety` SPA & analytics routes), and React SSR markup verification (`UNIT MUSIC TESTS: PASS`, `API E2E TESTS: PASS`, `SSR COPY & NAVIGATION CHECKS: PASS`).

## 2026-11-27 — Phase 14: Website Paintbook Visual Redesign, Content Cleanup, Screen-Width Upgrade & Shared Data Restoration
- **Restored Shared Data Modules (`src/data/phase1Data.ts`, `src/data/contentSafety.ts`, `src/data/rieEngine.ts`, `src/data/illustrationLibrary.ts`, `src/data/bookLibrary.ts`)**:
  - Recreated all shared TypeScript illustration, pricing, safety, and book-creator definitions required across frontend and Express backend (`resolveIllustration`, `composeRieVariation`, `validatePromptSafety`, `validateIllustrationSafety`, `PRICING_PLANS`, `BOOK_CATEGORY_DEFINITIONS`, `buildBookPages`).
- **Children's Paintbook Visual Language & Layout (`src/index.css`, `src/components/PaintbookDecorations.tsx`, `Navbar.tsx`, `HeroSection.tsx`, `HomeParentStudioSection.tsx`, `PicoPlaySection.tsx`, `HowItWorksSection.tsx`, `PricingSection.tsx`, `SafetySection.tsx`, `Footer.tsx`, `App.tsx`)**:
  - Added `.pikko-paper-dots`, `.pikko-paintbook-card`, `overflow-x: clip`, and ink-outlined vector doodles (`PaintSplashDoodle`, `PlayfulCrayonDoodle`, `RainbowArcDoodle`, `SparkleStarDoodle`).
  - Expanded public layouts to `max-w-[1400px]` (`px-4 sm:px-8 lg:px-10`), crafted the asymmetrical Paintbook Desk Hero collage, deduplicated cross-page repetition & redundant top CTAs, linked `HowItWorksSection` closing CTAs via `App.tsx`, and preserved 100% of approved `Parent Studio` and `Safety` copy alongside authenticated features (`BackgroundMusicPlayer` strictly excluded from public views).
- **Verification**:
  - Passed `compile_applet` (`vite build`), `lint_applet` (`tsc --noEmit`), live Express port 3000 HTTP `200` checks (`/`, `/pico-play`, `/how-it-works`, `/pricing`, `/safety`, `/login`, `/register`, `/api/health`), and RIE/contentSafety/bookLibrary smoke validation (`14` categories, `5` age complexity levels, `safetyOk: true`). Live visual desktop/tablet/mobile browser rendering was not tested in Playwright (no browser binary in sandbox).

## 2026-11-27 — Phase 15: Final Pre-Deployment Audit, Security Hardening & Hosting Readiness
- **Backend Hardening & Production Boot Fix (`server.ts`, `server/illustrationFactory.ts`)**:
  - Added configurable `PIKKO_DATA_DIR` and `createPikkoApp({ dataDir })` injection for persistent volume mounting and isolated test runs.
  - Added server-side session & PIN `jti` revocation (`POST /api/auth/logout`), `sessionVersion` invalidation on password reset and suspension, inactive-account checks across verification/recovery routes, bounded IP rate limiting on auth/share routes, orphan avatar file cleanup on failed registration persistence, HTTP security headers (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, conditional `HSTS`), explicit same-origin/`APP_URL` CORS allowlist, `/api` 404/error sanitization, lazy dev-only `vite` import, and `import type` separation in `server/illustrationFactory.ts` so native `NODE_ENV=production node server.ts` boots cleanly on Node.js v22.
- **Frontend Bug Fixes & Deployment Documentation (`src/context/AuthContext.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/ChildDashboard.tsx`, `src/components/PlaygroundSection.tsx`, `.env.example`, `HOSTING_AND_DEPLOYMENT.md`, `walkthrough.md`)**:
  - Wired `signOut` to revoke active server session/PIN tokens via `POST /api/auth/logout`, fixed `CreateAccountModal` `X` close action on `verify-plan` to run `handleCloseAndFinish`, added inline two-step delete confirmation + error feedback in `ChildDashboard`, and cleared stale `activeSavedArtworkId` in `PlaygroundSection` on deletion.
  - Fixed `HOSTING_AND_DEPLOYMENT.md` (replacing outdated `RESEND_API_KEY` note with real `nodemailer` Gmail SMTP vars and documenting `PIKKO_DATA_DIR` persistent storage notes) and `.env.example`.
- **Verification**:
  - Passed `compile_applet` (`npm run build`), `lint_applet` (`tsc --noEmit`), native production startup (`NODE_ENV=production node server.ts` -> `/api/health` `200`, `/` `200`), and full isolated HTTP E2E suite covering Scenarios A–E (`ALL_SCENARIOS_A_TO_E_PASSED`), leaving `/app/applet/data/` untouched. Headless browser rendering checks were not run (Chromium absent in sandbox).

## 2026-11-27 — Phase 16: Free Infrastructure Migration (Neon PostgreSQL Free, Backblaze B2 Free, Gmail API HTTPS, Render Free & Encrypted Backups)
- **Neon PostgreSQL Free Storage & Composite Ownership Integrity (`server/storage/schema.sql`, `server/storage/postgresAdapter.ts`, `server/storage/jsonAdapter.ts`, `server/storage/types.ts`, `server/storage/index.ts`, `server/illustrationFactory.ts`)**:
  - Designed full PostgreSQL schema enforcing `CONSTRAINT uq_children_parent_id_id UNIQUE (parent_id, id)` and composite foreign keys `FOREIGN KEY (parent_id, child_id) REFERENCES children (parent_id, id) ON DELETE CASCADE` on `child_daily_allocations`, `saved_artworks`, `shared_artworks`, and `registered_devices`.
  - Implemented parameterized `PostgresStorageAdapter` with `SELECT ... FOR UPDATE` atomic PIN failure locking, PK-guarded single-use `used_pin_reset_tokens`, persistent `revoked_tokens` and `rate_limit_buckets`, `isRateLimited` / `clearRateLimit` admin lockout enforcement across both JSON & Postgres, and 6-hour on-demand library top-ups in Postgres mode (disabling the 90s background interval to preserve Neon Free's 100 CU-hrs/month & 5-min auto-suspend budget).
  - Enforced strict startup & runtime fail-closed guards (`StorageUnavailableError` -> HTTP `503`, rejecting `NODE_ENV=production` boot without `DATABASE_URL` or B2 config unless `PIKKO_ALLOW_LOCAL_STORAGE_DEV=1` explicitly).
- **Backblaze B2 Free Private Avatar Storage (`server/storage/objectStorage.ts`)**:
  - Implemented `B2ObjectStorage` using `@aws-sdk/client-s3` with `Cache-Control: private, no-store`, SHA-256 checksum validation (`x-amz-meta-sha256`), and fail-closed `ObjectStorageUnavailableError` (`503`) without local disk fallback.
- **Gmail API over HTTPS & Render Free Config (`server/emailService.ts`, `render.yaml`, `.env.example`, `package.json`, `server.ts`)**:
  - Added HTTPS OAuth2 Gmail delivery (`oauth2.googleapis.com/token` caching + RFC 2822 UTF-8 MIME build + `gmail.googleapis.com/gmail/v1/users/me/messages/send` + `401` token refresh retry + single `5xx`/network retry + clean `429` handling) using `coloring.pikko@gmail.com` cleanly on Render Free (where outbound SMTP ports 25/465/587 are blocked).
  - Added `render.yaml` Free Web Service blueprint (`NODE_VERSION: 22.23.5`, `healthCheckPath: /api/health` returning live storage/object/email modes).
- **Migration Tooling & Automated Encrypted Backups (`scripts/migrate-to-external.ts`, `.github/workflows/encrypted-db-backup.yml`, `scripts/verify-backup-restore.ts`, `scripts/test-gmail-delivery.ts`, `HOSTING_AND_DEPLOYMENT.md`, `TECHNICAL_NOTES.md`, `PROJECT_STATUS.md`, `FEATURE_CHECKLIST.md`)**:
  - Built idempotent external migration utility creating timestamped pre-migration backup snapshots + SHA-256 `manifest.json`, validating composite ownership, checking field-level conflict discrepancies (aborting instead of silently skipping via `ON CONFLICT DO NOTHING`), uploading `private-uploads/*` to B2 with SHA-256 verification, and preserving original `/app/applet/data/` untouched.
  - Added daily GitHub Actions encrypted `pg_dump` + GPG AES-256 backup workflow to a separate private B2 bucket, plus `scripts/verify-backup-restore.ts` and `scripts/test-gmail-delivery.ts`.
- **Verification**:
  - Passed `compile_applet` (`vite build`), `lint_applet` (`tsc --noEmit`), Node v22 `node --check` across all server & script modules, native `NODE_ENV=production node server.ts` fail-closed DB rejection & `PIKKO_ALLOW_LOCAL_STORAGE_DEV=1` HTTP `200` boot check, and the 6-part local infrastructure verification suite (`ALL_INFRASTRUCTURE_AND_MIGRATION_TESTS_PASSED`). Live Neon, Backblaze B2, Gmail API OAuth inbox delivery, Render Free deployment, and Playwright browser checks remain pending live external account credentials.

