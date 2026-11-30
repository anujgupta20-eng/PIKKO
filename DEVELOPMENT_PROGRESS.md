# DEVELOPMENT_PROGRESS.md — PIKKO / PICO

## Current Milestone: Public Playground (`Pico Play`), Route & Workspace Separation, 3-Tier Registration & Allowlisted Subscription Testing

### 1. Summary of Completed Phases (1–6)
- **Phase 1 — Public Website Playground (`Pico Play`) vs Logged-In Workspace & SPA Routes**:
  - Renamed public navigation `"Playground"` to **`Pico Play`** (`/pico-play`) across `Navbar.tsx`, `HeroSection.tsx`, and `Footer.tsx`.
  - Built dedicated public sample prototype `src/components/PicoPlaySection.tsx` featuring all 14 `CATEGORY_LIST` categories, up to 4 curated sample sketches per category, interactive drawing canvas (Crayon, Brush, Bucket, Eraser, 12 colours, S/M/L, Stay Inside Lines, Undo/Redo, Reset, PNG download), and clear Sign In / Create Account / Return to My Workspace actions.
  - Enforced authenticated workspace separation via `App.tsx`, `ChildDashboard.tsx`, and `PlaygroundSection.tsx`: logged-in sessions use `/app` (Child Dashboard) and `/app/studio` (Full Colouring Studio), while unauthenticated access to `/app` or `/app/studio` renders an explicit auth guard rather than leaking authenticated state.
  - Added real SPA path routing in `src/App.tsx` (`/`, `/pico-play`, `/app`, `/app/studio`, `/login`, `/register`, `/account/settings`, `/how-it-works`, `/pricing`, `/books`, `/shop`), preserving `window.location.search` (such as `?showPreview=true&appParams=books`), `popstate`/`hashchange` support, and existing `#admin`, `#shared=<token>`, and `#pin-reset=<token>` flows.
  - Updated device-shortcut bootstrap in `src/context/AuthContext.tsx` so explicit `/pico-play` visits stay on `Pico Play` rather than redirecting away to `/app`.

- **Phase 2 — Registration with 3 Subscription Plans (No Payment Gateway)**:
  - Refactored `CreateAccountModal.tsx` and `SignInModal.tsx` to export both modal wrappers and reusable full-page panels (`CreateAccountPanel`, `SignInPanel`) for `/register` and `/login`.
  - Added selectable 3-plan cards in registration Step 1:
    - **Free (`$0/mo`, `free`)**: activates immediately (`subscriptionStatus: 'active'`, 1 device, 2 daily pictures).
    - **Standard (`$7.99/mo`, `basic`)**: saves `selectedPlan: 'basic'` and `subscriptionStatus: 'awaiting-payment'`, keeping Free restrictions active until future payment integration (`subscriptionPlan: 'free'`, `deviceLimit: 1`, `creditsAllowance: 0`).
    - **Premium (`$10.99/mo`, `creative-plus`)**: saves `selectedPlan: 'creative-plus'` and `subscriptionStatus: 'awaiting-payment'`, keeping Free restrictions active until future payment integration.
  - Preserved strict case-insensitive duplicate-email rejection (`409`) and added zero fake payment/checkout forms.

- **Phase 3 — Server-Side Allowlisted Testing (`anuj.gupta20@gmail.com` Only)**:
  - Added server-side normalized allowlist `AUTHORIZED_SUBSCRIPTION_TESTER_EMAILS = new Set(['anuj.gupta20@gmail.com'])` and helper `isAuthorisedTesterEmail(email)` in `server.ts`.
  - Rejected client-supplied elevation flags (`isTestAccount`, `canSwitchTiersWithoutPayment`); ordinary accounts switching to `$7.99` or `$10.99` receive `403 PAYMENT_REQUIRED`.
  - Allowed `anuj.gupta20@gmail.com` (`X-Parent-Pin-Token` verified) to switch seamlessly across `Free ($0)`, `Standard ($7.99)`, and `Premium ($10.99)` without payment, recalculating device limits non-destructively while keeping saved artworks, child profiles, and history intact.

- **Phase 4 — Account Settings (`/account/settings`) & Subscription Switching**:
  - Updated `ParentAccountSection.tsx` with an Account & Subscription Status Summary card displaying active tier, selected plan, subscription status (`Active` vs `Awaiting Payment Verification`), registered devices (`X / Y`), and AI Credits / daily picture allowance.
  - Gated the self-service tier switcher strictly on `Boolean(parent.canSwitchTiersWithoutPayment)` with an explicit confirmation prompt (`pendingPlanSwitch`) before applying any tier switch.
  - Updated `ChildDashboard.tsx` with plan badge, device counter, and non-intrusive `Awaiting Payment Verification` banner when applicable.
  - Updated `PlaygroundSection.tsx` with `+ Theme` (`customThemePrompt`) input on `AI Scene` for Creative Plus (`$10.99`), gated in `src/config/features.ts`, and auto-synced `RegisteredDevicesPanel.tsx` when plan or device limits change.

### 2. Schema / Store Updates (`data/pikko-store.json` via `server.ts`)
- Added persistent fields on `StoredParent`:
  - `selectedPlan?: SubscriptionPlan` (`'free' | 'basic' | 'creative-plus'`)
  - `subscriptionStatus?: SubscriptionStatus` (`'active' | 'awaiting-payment'`)
- Computed server-side and exposed via `sanitizeParent`:
  - `canSwitchTiersWithoutPayment: boolean` (derived strictly from normalized `AUTHORIZED_SUBSCRIPTION_TESTER_EMAILS` / `isTestAccount`)

### 3. Modified & Created Files
- **Created**: `src/components/PicoPlaySection.tsx`, `DEVELOPMENT_PROGRESS.md`
- **Modified**: `server.ts`, `src/config/features.ts`, `src/data/phase1Data.ts`, `src/context/AuthContext.tsx`, `src/components/CreateAccountModal.tsx`, `src/components/SignInModal.tsx`, `src/components/PricingSection.tsx`, `src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/Footer.tsx`, `src/components/ChildDashboard.tsx`, `src/components/PlaygroundSection.tsx`, `src/components/RegisteredDevicesPanel.tsx`, `src/components/ParentAccountSection.tsx`, `src/App.tsx`, `PROJECT_STATUS.md`, `DEVELOPMENT_LOG.md`, `FEATURE_CHECKLIST.md`, `TECHNICAL_NOTES.md`

### 4. Verification Results
- **Build & Type Check**: `npm run build` (`vite build`) and `npm run lint` (`tsc --noEmit`) passed cleanly.
- **Live Server E2E Verification (with `data/pikko-store.json` & `data/pikko-analytics.json` backed up & restored untouched)**:
  - **SPA Routes**: `/`, `/pico-play`, `/app`, `/app/studio`, `/login`, `/register`, `/account/settings`, and `/pico-play?showPreview=true&appParams=books` returned HTTP `200` with SPA HTML shell.
  - **Free (`$0`) Flow**: Immediate active Free account, `canSwitchTiersWithoutPayment: false`, client-injected elevation flags ignored, 2 daily pictures enforced, 1-device limit enforced (2nd rejected), category gallery / AI generation / paid tier switching blocked (`403 PAYMENT_REQUIRED`).
  - **Standard (`$7.99`) & Premium (`$10.99`) Ordinary Signups**: Stored `selectedPlan` (`basic` / `creative-plus`) and `subscriptionStatus: 'awaiting-payment'`, kept `subscriptionPlan: 'free'`, `deviceLimit: 1`, and `creditsAllowance: 0` strictly active, and enforced case-insensitive duplicate email rejection (`409`).
  - **Allowlisted Tester (`anuj.gupta20@gmail.com`) Flow** *(tested against isolated backed-up store copy so production password/PIN hashes remained untouched)*:
    - Case-insensitive `'Anuj.Gupta20@Gmail.com'` resolved `canSwitchTiersWithoutPayment: true`.
    - `Free ($0)` -> `Standard ($7.99)`: unlocked full category gallery & Next/Previous navigation, kept AI endpoints `403`, expanded registered device limit to `2`.
    - `Standard ($7.99)` -> `Premium ($10.99)`: unlocked `60` monthly AI credits (`59` after `customThemePrompt: 'Astronaut T-Rex'`), expanded device limit to `3`.
    - `Premium ($10.99)` -> `Free ($0)`: preserved saved artwork (`"Preserved Masterpiece"`), child profile, and non-destructively flagged excess devices (`activeDeviceCount: 3`, `deviceLimit: 1`, `deviceSelectionRequired: true`).

### 5. Security Notes Verified
- Allowlist checks run exclusively on the server against normalized email addresses (`AUTHORIZED_SUBSCRIPTION_TESTER_EMAILS`); ordinary users cannot unlock paid tiers or test flags via API tampering.
- Subscription switching requires both an active parent session token and verified 6-digit Parent PIN (`X-Parent-Pin-Token`).
- No payment card forms, mock billing endpoints, or synthetic checkout success flows exist.

### 6. Pending Future Payment Integration
- Real Stripe/payment checkout, webhook signature verification, and automatic `awaiting-payment` -> `active` transition upon confirmed payment.
- Customer billing portal, invoice history, and subscription cancellation webhooks.
