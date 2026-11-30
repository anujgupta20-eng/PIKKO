/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MusicPlayerProvider } from './context/MusicPlayerContext';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { HomeParentStudioSection } from './components/HomeParentStudioSection';
import { SafetySection } from './components/SafetySection';
import { ChildDashboard } from './components/ChildDashboard';
import { PlaygroundSection } from './components/PlaygroundSection';
import { BookCreatorSection } from './components/BookCreatorSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { PricingSection } from './components/PricingSection';
import { CartItem, MarketplaceSection } from './components/MarketplaceSection';
import { ParentAccountSection } from './components/ParentAccountSection';
import { ParentPinGateModal } from './components/ParentPinGateModal';
import { Footer } from './components/Footer';
import { PicoPlaySection } from './components/PicoPlaySection';
import { SignInModal, SignInPanel } from './components/SignInModal';
import { CreateAccountModal, CreateAccountPanel } from './components/CreateAccountModal';
import { AdminDashboard } from './components/AdminDashboard';
import { PrivacyNoticeBanner } from './components/PrivacyNoticeBanner';
import { PikkoOfficialMascot } from './components/PikkoBrandAssets';
import { PikkoMascotSvg } from './components/PikkoMascotSvg';
import { PikkoIcon } from './components/icons/PikkoIcon';
import { ArtworkSvgRenderer, CanvasAction, svgElementToPngBlob } from './components/ArtworkSvgRenderer';
import { resolveIllustrationMetadata, toIllustrationMetadata } from './data/illustrationLibrary';
import type { RieCategoryId, RieIllustration } from './data/rieEngine';
import { PikkoPage } from './data/phase1Data';
import { isFeatureVisible } from './config/features';

const VALID_PAGES: PikkoPage[] = [
  'home',
  'pico-play',
  'dashboard',
  'playground',
  'books',
  'how-it-works',
  'pricing',
  'safety',
  'shop',
  'account',
  'login',
  'register',
];

const PAGE_TO_PATH: Record<PikkoPage, string> = {
  home: '/',
  'pico-play': '/pico-play',
  dashboard: '/app',
  playground: '/app/studio',
  login: '/login',
  register: '/register',
  account: '/account/settings',
  'how-it-works': '/how-it-works',
  pricing: '/pricing',
  safety: '/safety',
  books: '/books',
  shop: '/shop',
};

const PATH_TO_PAGE: Record<string, PikkoPage> = Object.fromEntries(
  Object.entries(PAGE_TO_PATH).map(([page, path]) => [path, page as PikkoPage])
) as Record<string, PikkoPage>;

const PARENT_GATED_PAGES: PikkoPage[] = ['account', 'books', 'shop', 'pricing'];

const ANALYTICS_CONSENT_KEY = 'pikko_analytics_consent';
const ANALYTICS_VISITOR_ID_KEY = 'pikko_visitor_id';
const ANALYTICS_SESSION_ID_KEY = 'pikko_session_id';

type ConsentChoice = 'accepted' | 'essential' | null;

function generateRandomAnonId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

const EPHEMERAL_VISITOR_ID = generateRandomAnonId('anon');
const EPHEMERAL_SESSION_ID = generateRandomAnonId('sess');

function readStoredConsent(): ConsentChoice {
  try {
    const val = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (val === 'accepted' || val === 'essential') return val;
  } catch {
    // ignore storage errors
  }
  return null;
}

function getAnalyticsSessionId(): string {
  try {
    const existing = sessionStorage.getItem(ANALYTICS_SESSION_ID_KEY);
    if (existing && existing.trim()) return existing;
    const created = generateRandomAnonId('sess');
    sessionStorage.setItem(ANALYTICS_SESSION_ID_KEY, created);
    return created;
  } catch {
    return EPHEMERAL_SESSION_ID;
  }
}

function getAnalyticsVisitorId(consent: ConsentChoice): string {
  if (consent === 'accepted') {
    try {
      const existing = localStorage.getItem(ANALYTICS_VISITOR_ID_KEY);
      if (existing && existing.trim()) return existing;
      const created = generateRandomAnonId('vis');
      localStorage.setItem(ANALYTICS_VISITOR_ID_KEY, created);
      return created;
    } catch {
      return EPHEMERAL_VISITOR_ID;
    }
  }
  return EPHEMERAL_VISITOR_ID;
}

function getAdminRouteFromHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.replace('#', '') === 'admin';
}

function getPageFromLocation(): PikkoPage {
  if (typeof window === 'undefined') return 'home';
  const rawHash = window.location.hash.replace('#', '');
  if (
    rawHash === 'admin' ||
    rawHash.startsWith('shared=') ||
    rawHash.startsWith('pin-reset=') ||
    rawHash.startsWith('verify-email=') ||
    rawHash.startsWith('reset-password=')
  ) {
    return 'home';
  }
  if (rawHash === 'playground') {
    return 'pico-play';
  }
  if (rawHash && VALID_PAGES.includes(rawHash as PikkoPage)) {
    return rawHash as PikkoPage;
  }
  const cleanPath =
    window.location.pathname.length > 1
      ? window.location.pathname.replace(/\/+$/, '')
      : '/';
  return PATH_TO_PAGE[cleanPath] || 'home';
}

function getSharedTokenFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace('#', '');
  if (!raw.startsWith('shared=')) return null;
  const token = decodeURIComponent(raw.slice('shared='.length)).trim();
  return token || null;
}

function getPinResetTokenFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace('#', '');
  if (!raw.startsWith('pin-reset=')) return null;
  const token = decodeURIComponent(raw.slice('pin-reset='.length)).trim();
  return token || null;
}

function getVerifyEmailTokenFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace('#', '');
  if (!raw.startsWith('verify-email=')) return null;
  const token = decodeURIComponent(raw.slice('verify-email='.length)).trim();
  return token || null;
}

function getPasswordResetTokenFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace('#', '');
  if (!raw.startsWith('reset-password=')) return null;
  const token = decodeURIComponent(raw.slice('reset-password='.length)).trim();
  return token || null;
}

interface PublicSharedArtworkData {
  title: string;
  categoryId: RieCategoryId;
  categoryLabel: string;
  imageId: string;
  variantSeed: number;
  actions: CanvasAction[];
  illustration?: RieIllustration | null;
  createdAt: string;
}

function PublicSharedArtworkView({
  shareToken,
  onCloseToHome,
}: {
  shareToken: string;
  onCloseToHome: () => void;
}) {
  const [data, setData] = useState<PublicSharedArtworkData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/shared/${encodeURIComponent(shareToken)}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error((json as { error?: string }).error || 'Shared artwork is unavailable.');
        }
        return json as PublicSharedArtworkData;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Shared artwork not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shareToken]);

  const handleDownloadPng = async () => {
    if (!svgRef.current || !data) return;
    const blob = await svgElementToPngBlob(svgRef.current);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pikko-${data.categoryId}-shared.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="py-12 sm:py-16 bg-gradient-to-br from-sky-50 via-[#FFFDF7] to-amber-50 min-h-[calc(100vh-140px)]">
      <div className="max-w-3xl mx-auto px-4 space-y-6">
        <div className="bg-white rounded-3xl border-2 border-purple-200 p-6 sm:p-8 shadow-md space-y-5">
          {loading ? (
            <p className="text-center text-sm font-bold text-slate-600 py-12">
              Loading shared PIKKO artwork...
            </p>
          ) : error || !data ? (
            <div className="text-center space-y-4 py-8">
              <PikkoMascotSvg pose="coffee" className="w-20 h-24 mx-auto" />
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Shared Artwork Unavailable
              </h1>
              <p className="text-sm text-slate-600">{error || 'This share link is no longer active.'}</p>
              <button
                type="button"
                onClick={onCloseToHome}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                Visit PIKKO Home
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-900">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{data.categoryLabel} Artwork</span>
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
                    {data.title}
                  </h1>
                </div>
                <PikkoMascotSvg pose="jumping" className="w-16 h-18 shrink-0" />
              </div>

              <div className="aspect-[16/10] w-full bg-white rounded-2xl border-2 border-sky-200 overflow-hidden">
                <ArtworkSvgRenderer
                  svgRef={svgRef}
                  illustration={
                    data.illustration
                      ? toIllustrationMetadata(data.illustration)
                      : resolveIllustrationMetadata(
                          data.categoryId,
                          data.imageId,
                          data.variantSeed
                        )
                  }
                  actions={data.actions}
                  instancePrefix="public-shared"
                  className="w-full h-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  Shared privately via PIKKO Family Share · No personal child details included.
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-slate-800 bg-amber-100 hover:bg-amber-200 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCloseToHome}
                    className="px-5 py-2 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                  >
                    Explore PIKKO
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function PinResetView({
  resetToken,
  onFinished,
}: {
  resetToken: string;
  onFinished: (targetPage: PikkoPage) => void;
}) {
  const {
    parent,
    verifyPinResetToken,
    resetPinWithToken,
    notifyPinResetSuccessAndPromptPin,
  } = useAuth();

  const [checking, setChecking] = useState(true);
  const [validError, setValidError] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string>('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    setValidError(null);
    verifyPinResetToken(resetToken)
      .then((res) => {
        if (!cancelled) {
          setMaskedEmail(res.maskedEmail);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setValidError(
            err instanceof Error
              ? err.message
              : 'This PIN recovery link is invalid, expired, or already used.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resetToken, verifyPinResetToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!/^\d{6}$/.test(newPin) || !/^\d{6}$/.test(confirmPin)) {
      setSubmitError('Please enter two matching 6-digit numeric PINs.');
      return;
    }
    if (newPin !== confirmPin) {
      setSubmitError('New PIN and Confirm PIN do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await resetPinWithToken({
        token: resetToken,
        newPin,
        confirmPin,
      });
      onFinished(parent ? 'dashboard' : 'home');
      notifyPinResetSuccessAndPromptPin(res.message);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to reset Parent PIN right now.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="py-14 sm:py-18 bg-gradient-to-br from-indigo-50 via-[#FFFDF7] to-purple-50 min-h-[calc(100vh-120px)] flex items-center">
      <div className="max-w-md w-full mx-auto px-4">
        <div className="bg-white rounded-3xl border-2 border-purple-300 p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center gap-3.5 border-b border-purple-100 pb-4">
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-amber-300 p-0.5 shrink-0 overflow-hidden">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <div>
              <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Single-Use PIN Recovery</span>
              </p>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Set New 6-Digit Parent PIN
              </h1>
            </div>
          </div>

          {checking ? (
            <p className="text-sm font-semibold text-slate-600 text-center py-8">
              Verifying recovery link...
            </p>
          ) : validError ? (
            <div className="space-y-4 text-center py-4">
              <p className="text-sm font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl p-4">
                {validError}
              </p>
              <button
                type="button"
                onClick={() => onFinished(parent ? 'dashboard' : 'home')}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                {parent ? 'Return to Child Activity' : 'Return to PIKKO Home'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 text-xs text-slate-700">
                Resetting Parent PIN for{' '}
                <strong className="font-mono text-slate-900">{maskedEmail}</strong>. Your previous PIN will immediately stop working.
              </div>

              <div>
                <label htmlFor="reset-new-pin" className="block text-xs font-bold text-slate-800 mb-1">
                  New 6-Digit PIN
                </label>
                <div className="relative">
                  <input
                    id="reset-new-pin"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="• • • • • •"
                    className="w-full px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.4em] rounded-2xl border-2 border-purple-200 focus:outline-none focus:border-purple-600 bg-purple-50/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPins((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    aria-label={showPins ? 'Hide PIN digits' : 'Show PIN digits'}
                  >
                    {showPins ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-pin" className="block text-xs font-bold text-slate-800 mb-1">
                  Confirm New 6-Digit PIN
                </label>
                <input
                  id="reset-confirm-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="• • • • • •"
                  className="w-full px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.4em] rounded-2xl border-2 border-purple-200 focus:outline-none focus:border-purple-600 bg-purple-50/40"
                />
              </div>

              {submitError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {submitError}
                </p>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onFinished(parent ? 'dashboard' : 'home')}
                  className="flex-1 py-2.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || newPin.length !== 6 || confirmPin.length !== 6}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{busy ? 'Saving PIN...' : 'Save New PIN'}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Single-use link expires automatically once saved.</span>
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

function EmailVerificationView({
  verifyToken,
  onFinished,
}: {
  verifyToken: string;
  onFinished: (targetPage: PikkoPage) => void;
}) {
  const { parent, verifyEmail, openSignInModal } = useAuth();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStatus('verifying');
    setErrorMessage(null);
    verifyEmail(verifyToken)
      .then(() => {
        if (!cancelled) setStatus('success');
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'This verification link is invalid or has expired.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [verifyToken, verifyEmail]);

  return (
    <section className="py-14 sm:py-18 bg-gradient-to-br from-emerald-50 via-[#FFFDF7] to-sky-50 min-h-[calc(100vh-120px)] flex items-center">
      <div className="max-w-md w-full mx-auto px-4">
        <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 sm:p-8 shadow-xl space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden">
            <PikkoOfficialMascot className="w-full h-full" />
          </div>
          {status === 'verifying' ? (
            <div className="space-y-2 py-4">
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Verifying your email...
              </h1>
              <p className="text-sm text-slate-600">
                Confirming your email address with PIKKO.
              </p>
            </div>
          ) : status === 'success' ? (
            <div className="space-y-4 py-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Email Verified</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Your PIKKO email is verified!
              </h1>
              <p className="text-sm text-slate-600">
                Your Free family account is confirmed. Need help anytime? Contact{' '}
                <a
                  href="mailto:coloring.pikko@gmail.com"
                  className="font-bold text-purple-700 hover:underline"
                >
                  coloring.pikko@gmail.com
                </a>
                .
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                {parent ? (
                  <button
                    type="button"
                    onClick={() => onFinished('dashboard')}
                    className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                  >
                    Open Child Activity
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onFinished('home');
                        openSignInModal();
                      }}
                      className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => onFinished('home')}
                      className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                    >
                      Back to Home
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Verification Link Expired or Invalid
              </h1>
              <p className="text-sm font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl p-4">
                {errorMessage || 'This verification link is invalid or has expired.'}
              </p>
              <p className="text-xs text-slate-500">
                Sign in and request a fresh confirmation email, or reach out to{' '}
                <a
                  href="mailto:coloring.pikko@gmail.com"
                  className="font-bold text-purple-700 hover:underline"
                >
                  coloring.pikko@gmail.com
                </a>
                .
              </p>
              <button
                type="button"
                onClick={() => onFinished(parent ? 'dashboard' : 'home')}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                {parent ? 'Return to Child Activity' : 'Return to PIKKO Home'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function PasswordResetView({
  resetToken,
  onFinished,
}: {
  resetToken: string;
  onFinished: (targetPage: PikkoPage) => void;
}) {
  const { verifyPasswordResetToken, resetPassword, openSignInModal } = useAuth();
  const [checking, setChecking] = useState(true);
  const [validError, setValidError] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    setValidError(null);
    verifyPasswordResetToken(resetToken)
      .then((res) => {
        if (!cancelled) setMaskedEmail(res.maskedEmail);
      })
      .catch((err) => {
        if (!cancelled) {
          setValidError(
            err instanceof Error
              ? err.message
              : 'This password-reset link is invalid or has expired.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resetToken, verifyPasswordResetToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (newPassword.length < 8) {
      setSubmitError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError('New password and Confirm password do not match.');
      return;
    }
    setBusy(true);
    try {
      const msg = await resetPassword(resetToken, newPassword);
      setSuccessMsg(msg);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to reset password right now.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="py-14 sm:py-18 bg-gradient-to-br from-sky-50 via-[#FFFDF7] to-purple-50 min-h-[calc(100vh-120px)] flex items-center">
      <div className="max-w-md w-full mx-auto px-4">
        <div className="bg-white rounded-3xl border-2 border-sky-200 p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center gap-3.5 border-b border-sky-100 pb-4">
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-amber-300 p-0.5 shrink-0 overflow-hidden">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <div>
              <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Account Password Recovery</span>
              </p>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Choose a New Password
              </h1>
            </div>
          </div>

          {checking ? (
            <p className="text-sm font-semibold text-slate-600 text-center py-8">
              Verifying reset link...
            </p>
          ) : validError ? (
            <div className="space-y-4 text-center py-4">
              <p className="text-sm font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl p-4">
                {validError}
              </p>
              <button
                type="button"
                onClick={() => onFinished('home')}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                Return to PIKKO Home
              </button>
            </div>
          ) : successMsg ? (
            <div className="space-y-4 text-center py-3">
              <p className="text-sm font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                {successMsg}
              </p>
              <button
                type="button"
                onClick={() => {
                  onFinished('home');
                  openSignInModal();
                }}
                className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                Sign In With New Password
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 text-xs text-slate-700">
                Resetting parent password for{' '}
                <strong className="font-mono text-slate-900">{maskedEmail}</strong>.
              </div>

              <div>
                <label htmlFor="pw-reset-new" className="block text-xs font-bold text-slate-800 mb-1">
                  New Password (8+ characters)
                </label>
                <div className="relative">
                  <input
                    id="pw-reset-new"
                    type={showPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-purple-600 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="pw-reset-confirm" className="block text-xs font-bold text-slate-800 mb-1">
                  Confirm New Password
                </label>
                <input
                  id="pw-reset-confirm"
                  type={showPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-purple-600"
                />
              </div>

              {submitError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                  {submitError}
                </p>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onFinished('home')}
                  className="flex-1 py-2.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Updating...' : 'Save New Password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

function ParentLockedPlaceholder({
  targetPage,
  childName,
  isShortcutSession,
  onUnlock,
  onBackToChild,
}: {
  targetPage: PikkoPage;
  childName?: string;
  isShortcutSession: boolean;
  onUnlock: () => void;
  onBackToChild: () => void;
}) {
  const childActivityLabel = childName ? `${childName}'s Activity` : 'Child Activity';
  return (
    <section className="py-16 bg-gradient-to-br from-indigo-50 via-[#FFFDF7] to-purple-50 min-h-[calc(100vh-140px)] flex items-center">
      <div className="max-w-lg mx-auto px-4 text-center space-y-5 bg-white rounded-3xl border-2 border-purple-300 p-8 shadow-sm">
        <div className="w-24 h-24 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
          <PikkoOfficialMascot className="w-full h-full" />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-900">
          <Lock className="w-3.5 h-3.5" />
          <span>{isShortcutSession ? 'Parent Sign-In Required' : 'Parent PIN Protected Area'}</span>
        </div>
        <h2 className="font-display text-3xl font-bold text-slate-900">
          {targetPage === 'books'
            ? 'Colouring Book Studio is Locked'
            : targetPage === 'shop'
            ? 'PIKKO Marketplace is Locked'
            : 'Parent Plans & Controls Locked'}
        </h2>
        <p className="text-sm text-slate-600">
          {isShortcutSession
            ? `Sign in with your parent email and password to view parent controls, or return to ${childActivityLabel}.`
            : `Enter your 6-digit Parent PIN to open parent-only tools, or return to ${childActivityLabel}.`}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onBackToChild}
            className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
          >
            ← Back to {childActivityLabel}
          </button>
          <button
            type="button"
            onClick={onUnlock}
            className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
          >
            {isShortcutSession ? 'Parent Sign In' : 'Enter 6-Digit Parent PIN'}
          </button>
        </div>
      </div>
    </section>
  );
}

function PikkoShell({
  activePage,
  sharedToken,
  pinResetToken,
  verifyEmailToken,
  passwordResetToken,
  onNavigate,
  onClearShared,
  onClearPinReset,
  onClearVerifyEmail,
  onClearPasswordReset,
}: {
  activePage: PikkoPage;
  sharedToken: string | null;
  pinResetToken: string | null;
  verifyEmailToken: string | null;
  passwordResetToken: string | null;
  onNavigate: (page: PikkoPage) => void;
  onClearShared: () => void;
  onClearPinReset: () => void;
  onClearVerifyEmail: () => void;
  onClearPasswordReset: () => void;
}) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [consentChoice, setConsentChoice] = useState<ConsentChoice>(() => readStoredConsent());
  const lastTrackedVisitRef = useRef<string | null>(null);
  const {
    parent,
    activeChild,
    parentUnlocked,
    registrationOnboardingPending,
    deviceShortcutBooting,
    isDeviceShortcutSession,
    requestParentAccess,
    openSignInModal,
    openCreateAccountModal,
  } = useAuth();

  const booksVisible = isFeatureVisible('bookCreator', parent);
  const shopVisible = isFeatureVisible('marketplace', parent);

  const effectivePage: PikkoPage =
    activePage === 'books' && !booksVisible
      ? parent
        ? 'dashboard'
        : 'home'
      : activePage === 'shop' && !shopVisible
      ? parent
        ? 'dashboard'
        : 'home'
      : activePage;

  const handleGuardedNavigate = (page: PikkoPage) => {
    if (sharedToken) {
      onClearShared();
    }
    if (pinResetToken) {
      onClearPinReset();
    }
    if (verifyEmailToken) {
      onClearVerifyEmail();
    }
    if (passwordResetToken) {
      onClearPasswordReset();
    }
    if (page === 'books' && !isFeatureVisible('bookCreator', parent)) {
      onNavigate(parent ? 'dashboard' : 'home');
      return;
    }
    if (page === 'shop' && !isFeatureVisible('marketplace', parent)) {
      onNavigate(parent ? 'dashboard' : 'home');
      return;
    }
    if (parent && !parentUnlocked && PARENT_GATED_PAGES.includes(page)) {
      requestParentAccess(page);
      return;
    }
    onNavigate(page);
  };

  const isLockedParentPage =
    Boolean(parent && !parentUnlocked && PARENT_GATED_PAGES.includes(effectivePage));

  const addItemToCart = (item: Omit<CartItem, 'quantity'>) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.key === item.key);
      if (existing) {
        return prev.map((c) => (c.key === item.key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const handleBuyNow = (item: Omit<CartItem, 'quantity'>) => {
    addItemToCart(item);
    setCartOpen(true);
  };

  const removeItem = (key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  };

  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  const hasTokenOverlay = Boolean(pinResetToken || verifyEmailToken || passwordResetToken);

  const isFullScreenPlayground =
    effectivePage === 'playground' && !sharedToken && !hasTokenOverlay;

  const handleConsentChoice = (acceptedAnalytics: boolean) => {
    const next: ConsentChoice = acceptedAnalytics ? 'accepted' : 'essential';
    setConsentChoice(next);
    try {
      localStorage.setItem(ANALYTICS_CONSENT_KEY, next);
      if (!acceptedAnalytics) {
        localStorage.removeItem(ANALYTICS_VISITOR_ID_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  // Enforce route separation: signed-in users visiting /login or completed /register redirect to /app
  useEffect(() => {
    if (
      parent &&
      (effectivePage === 'login' || (effectivePage === 'register' && !registrationOnboardingPending))
    ) {
      onNavigate('dashboard');
    }
  }, [parent, effectivePage, registrationOnboardingPending, onNavigate]);

  // Track anonymous public route views only (skips child workspace /app, /app/studio & #admin)
  useEffect(() => {
    if (hasTokenOverlay) return;

    let trackedPage: string | null = null;
    if (sharedToken) {
      trackedPage = 'shared-preview';
    } else if (
      effectivePage === 'home' ||
      effectivePage === 'pico-play' ||
      effectivePage === 'how-it-works' ||
      effectivePage === 'pricing' ||
      effectivePage === 'safety' ||
      effectivePage === 'login' ||
      effectivePage === 'register'
    ) {
      trackedPage = effectivePage;
    } else if (effectivePage === 'account' && !parent) {
      trackedPage = 'account-entry';
    }

    if (!trackedPage) return;
    const visitKey = `${trackedPage}:${consentChoice ?? 'pending'}`;
    if (lastTrackedVisitRef.current === visitKey) return;
    lastTrackedVisitRef.current = visitKey;

    const payload = {
      visitorId: getAnalyticsVisitorId(consentChoice),
      sessionId: getAnalyticsSessionId(),
      page: trackedPage,
      consentGranted: consentChoice === 'accepted',
      referrer: typeof document !== 'undefined' ? document.referrer : '',
    };

    fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Ignore analytics network errors cleanly
    });
  }, [effectivePage, sharedToken, hasTokenOverlay, consentChoice, parent]);

  const showPrivacyBanner =
    !parent && !isFullScreenPlayground && !hasTokenOverlay && consentChoice === null;

  return (
    <div
      className={
        isFullScreenPlayground
          ? 'h-[100dvh] overflow-hidden print:h-auto print:overflow-visible flex flex-col bg-[#FFFDF7] text-slate-900'
          : 'min-h-screen flex flex-col bg-[#FFFDF7] text-slate-900'
      }
    >
      {!isFullScreenPlayground && (
        <div className="print:hidden">
          <Navbar
            activePage={effectivePage}
            onNavigate={handleGuardedNavigate}
            cartCount={totalItems}
            onOpenCart={() => setCartOpen(true)}
          />
        </div>
      )}

      <main
        className={
          isFullScreenPlayground
            ? 'flex-1 min-h-0 flex flex-col overflow-hidden print:overflow-visible'
            : 'flex-1'
        }
      >
        {verifyEmailToken ? (
          <EmailVerificationView
            verifyToken={verifyEmailToken}
            onFinished={(targetPage) => {
              onClearVerifyEmail();
              onNavigate(targetPage);
            }}
          />
        ) : passwordResetToken ? (
          <PasswordResetView
            resetToken={passwordResetToken}
            onFinished={(targetPage) => {
              onClearPasswordReset();
              onNavigate(targetPage);
            }}
          />
        ) : pinResetToken ? (
          <PinResetView
            resetToken={pinResetToken}
            onFinished={(targetPage) => {
              onClearPinReset();
              onNavigate(targetPage);
            }}
          />
        ) : sharedToken ? (
          <PublicSharedArtworkView
            shareToken={sharedToken}
            onCloseToHome={() => {
              onClearShared();
              onNavigate('home');
            }}
          />
        ) : isLockedParentPage && effectivePage !== 'account' ? (
          <ParentLockedPlaceholder
            targetPage={effectivePage}
            childName={activeChild?.childName}
            isShortcutSession={isDeviceShortcutSession}
            onUnlock={() => requestParentAccess(effectivePage)}
            onBackToChild={() => onNavigate('dashboard')}
          />
        ) : deviceShortcutBooting &&
          (effectivePage === 'dashboard' || effectivePage === 'playground') ? (
          <section className="py-20 text-center">
            <div className="inline-flex flex-col items-center gap-3 bg-white rounded-3xl border-2 border-amber-200 px-8 py-6 shadow-xs">
              <div className="w-16 h-16 rounded-2xl border-2 border-amber-300 p-1 overflow-hidden">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
              <p className="font-display text-lg font-bold text-slate-900">
                Opening My PIKKO...
              </p>
            </div>
          </section>
        ) : (
          <>
            {effectivePage === 'home' && (
              <>
                <HeroSection onNavigate={handleGuardedNavigate} />
                <HomeParentStudioSection onNavigate={handleGuardedNavigate} />
              </>
            )}
            {effectivePage === 'pico-play' && (
              <PicoPlaySection onNavigate={handleGuardedNavigate} />
            )}
            {effectivePage === 'dashboard' && <ChildDashboard onNavigate={handleGuardedNavigate} />}
            {effectivePage === 'playground' && (
              <PlaygroundSection onNavigate={handleGuardedNavigate} />
            )}
            {effectivePage === 'login' && (
              <section className="py-12 sm:py-16 px-4 bg-gradient-to-br from-sky-50 via-[#FFFDF7] to-purple-50">
                <SignInPanel
                  mode="page"
                  onSwitchToCreateAccount={() => handleGuardedNavigate('register')}
                />
              </section>
            )}
            {effectivePage === 'register' && (
              <section className="py-10 sm:py-14 px-4 bg-gradient-to-br from-purple-50 via-[#FFFDF7] to-sky-50">
                <CreateAccountPanel
                  mode="page"
                  onSuccessToDashboard={() => handleGuardedNavigate('dashboard')}
                  onSwitchToSignIn={() => handleGuardedNavigate('login')}
                />
              </section>
            )}
            {effectivePage === 'books' && booksVisible && <BookCreatorSection />}
            {effectivePage === 'how-it-works' && (
              <HowItWorksSection onNavigate={handleGuardedNavigate} />
            )}
            {effectivePage === 'pricing' && <PricingSection onNavigate={handleGuardedNavigate} />}
            {effectivePage === 'safety' && <SafetySection onNavigate={handleGuardedNavigate} />}
            {effectivePage === 'shop' && shopVisible && (
              <MarketplaceSection onAddToCart={addItemToCart} onBuyNow={handleBuyNow} />
            )}
            {effectivePage === 'account' && (
              <ParentAccountSection onNavigate={handleGuardedNavigate} />
            )}
          </>
        )}
      </main>

      {/* Phase 2: Remove public footer completely across ALL authenticated views */}
      {!parent && !hasTokenOverlay && effectivePage !== 'playground' && (
        <div className="print:hidden">
          <Footer onNavigate={handleGuardedNavigate} />
        </div>
      )}

      <div className="print:hidden">
        <PrivacyNoticeBanner visible={showPrivacyBanner} onChoice={handleConsentChoice} />
      </div>

      <SignInModal onSwitchToCreateAccount={openCreateAccountModal} />
      <CreateAccountModal
        onSuccessToDashboard={() => onNavigate('dashboard')}
        onSwitchToSignIn={openSignInModal}
      />
      <ParentPinGateModal />

      {/* Shopping Bag Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-sky-900/25 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
        >
          <div className="bg-white w-full max-w-md h-full flex flex-col justify-between p-6 shadow-2xl">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2.5">
                  <PikkoIcon name="cart" className="w-8 h-8" />
                  <div>
                    <p className="text-xs font-bold text-purple-700">PIKKO Bag Preview</p>
                    <h2 id="cart-drawer-title" className="font-display text-2xl font-bold text-slate-900">
                      Your PIKKO Bag
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                  aria-label="Close shopping bag"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="py-10 px-4 text-center flex flex-col items-center space-y-3">
                  <div className="w-28 h-28 rounded-3xl bg-white border-2 border-amber-200 p-1.5 flex items-center justify-center overflow-hidden">
                    {parent ? (
                      <PikkoOfficialMascot className="w-full h-full" />
                    ) : (
                      <PikkoMascotSvg pose="birthday" className="w-24 h-24" />
                    )}
                  </div>
                  <p className="font-display text-lg font-bold text-slate-900">
                    Your PIKKO bag is empty!
                  </p>
                  <p className="text-sm text-slate-600">
                    Explore our T-shirts, hoodies, backpacks, and sticker sets to fill it up.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {cart.map((item) => (
                    <li
                      key={item.key}
                      className="rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <PikkoIcon name={item.product.icon} className="w-8 h-8 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-bold text-sm text-slate-900">{item.product.name}</p>
                          <p className="text-xs text-slate-600">
                            {item.colorName} · Size {item.size} ·{' '}
                            {item.pose === 'smiling' ? 'Official Logo' : 'Mascot Edition'}
                          </p>
                          <p className="text-xs font-bold text-slate-800 tabular-nums">
                            Qty {item.quantity} · ${(item.product.price * item.quantity).toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        className="p-2 text-slate-500 hover:text-rose-600 rounded-lg cursor-pointer"
                        aria-label={`Remove ${item.product.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-base font-bold text-slate-900 tabular-nums">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)} USD</span>
              </div>
              <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2.5">
                <PikkoIcon name="delivery" className="w-6 h-6" />
                <span>
                  Marketplace Preview: Print-on-demand checkout &amp; parent approval workflow are part of our Print to Products release.
                </span>
              </p>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="w-full py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                Continue Exploring PIKKO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => getAdminRouteFromHash());
  const [activePage, setActivePage] = useState<PikkoPage>(() => getPageFromLocation());
  const [sharedToken, setSharedToken] = useState<string | null>(() => getSharedTokenFromHash());
  const [pinResetToken, setPinResetToken] = useState<string | null>(() =>
    getPinResetTokenFromHash()
  );
  const [verifyEmailToken, setVerifyEmailToken] = useState<string | null>(() =>
    getVerifyEmailTokenFromHash()
  );
  const [passwordResetToken, setPasswordResetToken] = useState<string | null>(() =>
    getPasswordResetTokenFromHash()
  );

  useEffect(() => {
    const syncFromLocation = () => {
      setIsAdminRoute(getAdminRouteFromHash());
      setSharedToken(getSharedTokenFromHash());
      setPinResetToken(getPinResetTokenFromHash());
      setVerifyEmailToken(getVerifyEmailTokenFromHash());
      setPasswordResetToken(getPasswordResetTokenFromHash());
      setActivePage(getPageFromLocation());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  const navigateTo = useCallback((page: PikkoPage) => {
    setIsAdminRoute(false);
    setSharedToken(null);
    setPinResetToken(null);
    setVerifyEmailToken(null);
    setPasswordResetToken(null);
    setActivePage(page);
    const targetPath = PAGE_TO_PATH[page] || '/';
    const targetUrl = `${targetPath}${window.location.search}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentUrl !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    window.scrollTo({ top: 0 });
  }, []);

  const navigateDashboard = useCallback(() => navigateTo('dashboard'), [navigateTo]);
  const navigateHome = useCallback(() => navigateTo('home'), [navigateTo]);

  return (
    <AuthProvider
      onNavigateDashboard={navigateDashboard}
      onNavigateHome={navigateHome}
      onNavigatePage={navigateTo}
    >
      <MusicPlayerProvider>
        {isAdminRoute ? (
          <AdminDashboard onExitToHome={() => navigateTo('home')} />
        ) : (
          <PikkoShell
            activePage={activePage}
            sharedToken={sharedToken}
            pinResetToken={pinResetToken}
            verifyEmailToken={verifyEmailToken}
            passwordResetToken={passwordResetToken}
            onNavigate={navigateTo}
            onClearShared={() => setSharedToken(null)}
            onClearPinReset={() => setPinResetToken(null)}
            onClearVerifyEmail={() => setVerifyEmailToken(null)}
            onClearPasswordReset={() => setPasswordResetToken(null)}
          />
        )}
      </MusicPlayerProvider>
    </AuthProvider>
  );
}
