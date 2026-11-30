import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  FlaskConical,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { SubscriptionPlanId, useAuth } from '../context/AuthContext';
import { toIllustrationMetadata } from '../data/illustrationLibrary';
import {
  AGE_COMPLEXITY_LEVELS,
  AgeComplexityLevel,
  ALL_RIE_CATEGORIES,
  RieCategoryId,
  RieDetail,
  RieRegion,
} from '../data/rieEngine';
import { ArtworkSvgRenderer } from './ArtworkSvgRenderer';
import { PikkoOfficialMascot } from './PikkoBrandAssets';

interface AdminDashboardProps {
  onExitToHome: () => void;
}

type DatePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';
type AdminTab = 'overview' | 'countries' | 'registrations' | 'logins' | 'activity' | 'engine';

interface AdminEngineLibraryItem {
  imageId: string;
  subjectKey: string;
  variantSeed: number;
  fingerprint: string;
  imageName: string;
  mainCategory: RieCategoryId;
  categoryLabel: string;
  subcategory: string;
  tags: string[];
  imageLocation: string;
  approvalStatus: 'approved' | 'pending' | 'rejected';
  actionDescription: string;
  ageComplexity?: AgeComplexityLevel;
  recommendedOutlineWidth?: number;
  source?: 'original-svg' | 'procedural-rie' | 'ai-assisted';
  regions: RieRegion[];
  details: RieDetail[];
  generationReason: string;
  createdAt: string;
  assignedCount: number;
}

interface AdminEngineStatusResponse {
  summary: {
    totalItems: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    activeCategories: number;
    understockedCategories: number;
    maxLibraryItems: number;
    factoryConfig: {
      paused: boolean;
      maxPerTick: number;
      intervalSeconds: number;
    };
    metrics: {
      generatedToday: number;
      generatedTodayDate: string;
      generatedThisMonth: number;
      generatedMonthKey: string;
      duplicatesRejected: number;
      safetyRejected: number;
      failedAttempts: number;
      lastRunAt: string | null;
      lastRunCategory: RieCategoryId | null;
      lastRunNote: string | null;
    };
    bgDisabledByEnv: boolean;
    freeHostingNote: string;
  };
  categories: {
    categoryId: RieCategoryId;
    label: string;
    enabled: boolean;
    targetSize: number;
    approved: number;
    pending: number;
    rejected: number;
    understocked: boolean;
    ageBreakdown: Record<AgeComplexityLevel, number>;
  }[];
  items: AdminEngineLibraryItem[];
}

interface AdminAuthStatus {
  envConfigured: boolean;
  storeConfigured: boolean;
  needsFirstRunSetup: boolean;
  configured: boolean;
}

interface AdminAnalyticsResponse {
  dateRange: {
    rangeKey: DatePreset;
    fromDayKey: string;
    toDayKey: string;
  };
  overview: {
    visitorsToday: number;
    visitors7d: number;
    visitors30d: number;
    visitorsAllTime: number;
    visitorsInRange: number;
    returningVisitorsInRange: number;
    pageViewsInRange: number;
    totalRegisteredParents: number;
    activeParents: number;
    newRegistrationsInRange: number;
    signInsInRange: number;
    failedSignInsInRange: number;
    planSummary: {
      free: number;
      basic: number;
      creativePlus: number;
    };
  };
  countriesBreakdown: {
    countryCode: string;
    countryName: string;
    visits: number;
    uniqueVisitors: number;
    registrations: number;
    percentShare: number;
  }[];
  registrationReport: {
    parentId: string;
    parentName: string;
    email: string;
    registeredAt: string;
    dayKey: string;
    countryCode: string;
    countryName: string;
    initialPlan: SubscriptionPlanId;
    currentPlan: SubscriptionPlanId;
    emailVerified: boolean;
    accountStatus: 'active' | 'suspended' | 'deleted';
    isTestAccount: boolean;
    lastLoginAt: string | null;
    childCount: number;
  }[];
  signInReport: {
    id: string;
    signedInAt: string;
    parentId: string;
    parentName: string;
    email: string;
    countryCode: string;
    countryName: string;
    deviceCategory: string;
    browserCategory: string;
    subscriptionPlan: SubscriptionPlanId;
    sessionId: string;
  }[];
  failedSignInReport: {
    id: string;
    attemptedAt: string;
    emailMasked: string;
    reason: string;
    countryCode: string;
    countryName: string;
    deviceCategory: string;
  }[];
  activityBreakdown: {
    pages: { page: string; views: number }[];
    devices: { device: string; count: number }[];
    browsers: { browser: string; count: number }[];
    referrers: { source: string; count: number }[];
  };
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onExitToHome }) => {
  const { refreshAccount } = useAuth();
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Analytics & Filter State
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dateRange, setDateRange] = useState<DatePreset>('30d');
  const [customFrom, setCustomFrom] = useState(() =>
    new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10)
  );
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [engineData, setEngineData] = useState<AdminEngineStatusResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Engine Batch Form & Filter State
  const [genCategory, setGenCategory] = useState<RieCategoryId | 'all'>('all');
  const [genCount, setGenCount] = useState<number>(4);
  const [genAge, setGenAge] = useState<AgeComplexityLevel | 'rotate'>('rotate');
  const [genCustomPrompt, setGenCustomPrompt] = useState<string>('');
  const [genRequireApproval, setGenRequireApproval] = useState<boolean>(false);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');
  const [reviewCatFilter, setReviewCatFilter] = useState<RieCategoryId | 'all'>('all');

  useEffect(() => {
    setStatusLoading(true);
    fetch('/api/admin/auth/status')
      .then((res) => res.json() as Promise<AdminAuthStatus>)
      .then(setAuthStatus)
      .catch(() => setAuthError('Unable to check admin status.'))
      .finally(() => setStatusLoading(false));
  }, []);

  const fetchEngineStatus = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/engine/status', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as AdminEngineStatusResponse;
      setEngineData(json);
    } catch {
      // ignore transient error
    }
  }, [adminToken]);

  const fetchAnalytics = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({
        range: dateRange,
        plan: planFilter,
        country: countryFilter,
        status: statusFilter,
      });
      if (dateRange === 'custom') {
        params.set('from', customFrom);
        params.set('to', customTo);
      }
      if (searchQuery.trim()) {
        params.set('search', searchQuery.trim());
      }

      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403) {
        setAdminToken(null);
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        throw new Error((json as { error?: string }).error || 'Failed to load analytics.');
      }
      setData(json as AdminAnalyticsResponse);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoadingData(false);
    }
  }, [
    adminToken,
    dateRange,
    customFrom,
    customTo,
    searchQuery,
    planFilter,
    countryFilter,
    statusFilter,
  ]);

  useEffect(() => {
    if (adminToken) {
      void fetchAnalytics();
      void fetchEngineStatus();
    }
  }, [adminToken, fetchAnalytics, fetchEngineStatus]);

  const handleFirstRunClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.length < 10) {
      setAuthError('Admin passcode must be at least 10 characters long.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        adminToken?: string;
        error?: string;
      };
      if (!res.ok || !json.adminToken) {
        throw new Error(json.error || 'Could not claim admin setup.');
      }
      setPasscode('');
      setConfirmPasscode('');
      setAdminToken(json.adminToken);
      setAuthStatus({
        envConfigured: false,
        storeConfigured: true,
        needsFirstRunSetup: false,
        configured: true,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        adminToken?: string;
        error?: string;
      };
      if (!res.ok || !json.adminToken) {
        throw new Error(json.error || 'Invalid admin passcode.');
      }
      setPasscode('');
      setAdminToken(json.adminToken);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleTestAccount = async (parentId: string, nextValue: boolean) => {
    if (!adminToken) return;
    setActionBusy(parentId);
    setFeedback(null);
    setActionError(null);
    try {
      const res = await fetch('/api/admin/test-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          parentId,
          isTestAccount: nextValue,
          subscriptionPlan: nextValue ? undefined : 'free',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || 'Update failed.');
      setFeedback(json.message || 'Test account flag updated.');
      await fetchAnalytics();
      await refreshAccount();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update test flag.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleToggleAccountStatus = async (
    parentId: string,
    nextStatus: 'active' | 'suspended'
  ) => {
    if (!adminToken) return;
    setActionBusy(`status-${parentId}`);
    setFeedback(null);
    setActionError(null);
    try {
      const res = await fetch('/api/admin/account-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ parentId, accountStatus: nextStatus }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Could not update status.');
      setFeedback(`Account status set to ${nextStatus}.`);
      await fetchAnalytics();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setActionBusy(null);
    }
  };

  if (!adminToken) {
    return (
      <section className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white py-12 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl border-2 border-purple-300 p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border-2 border-amber-300 p-1 overflow-hidden">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
              <div>
                <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Private Admin Console</span>
                </p>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  {authStatus?.needsFirstRunSetup ? 'Set Admin Passcode' : 'Admin Sign In'}
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={onExitToHome}
              className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Exit
            </button>
          </div>

          {statusLoading ? (
            <p className="text-sm text-slate-600 text-center py-6">Checking admin security status...</p>
          ) : authStatus?.needsFirstRunSetup ? (
            <form onSubmit={handleFirstRunClaim} className="space-y-4">
              <p className="text-xs text-slate-700 bg-sky-50 border border-sky-200 rounded-2xl p-3.5 leading-relaxed">
                <strong>One-Time Setup:</strong> No <code>PIKKO_ADMIN_PASSCODE</code> environment variable is set yet. Create a private admin passcode (10+ characters) to lock this analytics &amp; testing console.
              </p>
              <div>
                <label htmlFor="admin-claim-pass" className="block text-xs font-bold text-slate-800 mb-1">
                  Choose Admin Passcode (min 10 characters)
                </label>
                <div className="relative">
                  <input
                    id="admin-claim-pass"
                    type={showPasscode ? 'text' : 'password'}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter strong passcode"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="admin-claim-confirm" className="block text-xs font-bold text-slate-800 mb-1">
                  Confirm Admin Passcode
                </label>
                <input
                  id="admin-claim-confirm"
                  type={showPasscode ? 'text' : 'password'}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                />
              </div>
              {authError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                {authBusy ? 'Saving...' : 'Save Passcode & Open Console'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <p className="text-xs text-slate-600">
                Enter your private PIKKO administrator passcode to view visitor analytics, parent registrations, and test-account subscription controls.
              </p>
              <div>
                <label htmlFor="admin-login-pass" className="block text-xs font-bold text-slate-800 mb-1">
                  Admin Passcode
                </label>
                <div className="relative">
                  <input
                    id="admin-login-pass"
                    type={showPasscode ? 'text' : 'password'}
                    autoFocus
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter admin passcode"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {authError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{authBusy ? 'Verifying...' : 'Unlock Admin Console'}</span>
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Admin Header */}
      <header className="bg-indigo-950 text-white border-b border-indigo-800 px-4 sm:px-6 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white border-2 border-amber-300 p-0.5 overflow-hidden">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>PIKKO Private Admin &amp; Analytics Console</span>
              </span>
              <h1 className="font-display text-xl sm:text-2xl font-bold">
                Soft Launch Insights &amp; Test Controls
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void fetchAnalytics()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-indigo-800 hover:bg-indigo-700 text-white cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onExitToHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-white text-indigo-950 hover:bg-amber-100 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Public Site</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-rose-900/70 hover:bg-rose-800 text-rose-100 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Global Filters Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Calendar className="w-4 h-4 text-purple-700 mr-1" />
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: '7d', label: 'Last 7d' },
                  { id: '30d', label: 'Last 30d' },
                  { id: '90d', label: 'Last 90d' },
                  { id: 'custom', label: 'Custom' },
                ] as { id: DatePreset; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDateRange(preset.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    dateRange === preset.id
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {dateRange === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search email, name, ID..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-300 focus:outline-none focus:border-purple-600"
                />
              </div>
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-full border border-slate-300 bg-white"
              >
                <option value="all">All Plans</option>
                <option value="free">Free ($0)</option>
                <option value="basic">Basic ($7.99)</option>
                <option value="creative-plus">Creative Plus ($10.99)</option>
              </select>
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-full border border-slate-300 bg-white"
              >
                <option value="ALL">All Countries</option>
                {(data?.countriesBreakdown || []).map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>
                    {c.countryName} ({c.countryCode})
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-full border border-slate-300 bg-white"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>
        </div>

        {feedback && (
          <p className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-2xl px-4 py-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </p>
        )}
        {actionError && (
          <p className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-300 rounded-2xl px-4 py-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </p>
        )}

        {/* Primary Analytics Sub-Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview', icon: Activity },
              { id: 'countries', label: 'Visitors by Country', icon: Globe },
              {
                id: 'registrations',
                label: `Registrations (${data?.registrationReport.length ?? 0})`,
                icon: Users,
              },
              {
                id: 'logins',
                label: `Sign-Ins & Failed (${data?.signInReport.length ?? 0}/${data?.failedSignInReport.length ?? 0})`,
                icon: KeyRound,
              },
              { id: 'activity', label: 'Website Activity', icon: FlaskConical },
              {
                id: 'engine',
                label: `Illustration Engine (${engineData?.summary.approvedCount ?? 0})`,
                icon: Cpu,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-purple-700 text-white border-purple-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-purple-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-2xl border border-sky-200 p-4 space-y-1">
                <p className="text-[11px] font-bold text-sky-700">Visitors Today</p>
                <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.overview.visitorsToday}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-sky-200 p-4 space-y-1">
                <p className="text-[11px] font-bold text-sky-700">Visitors (7 Days)</p>
                <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.overview.visitors7d}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-sky-200 p-4 space-y-1">
                <p className="text-[11px] font-bold text-sky-700">Visitors (30 Days)</p>
                <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.overview.visitors30d}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-purple-200 p-4 space-y-1">
                <p className="text-[11px] font-bold text-purple-700">Unique (All-Time)</p>
                <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.overview.visitorsAllTime}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-emerald-200 p-4 space-y-1">
                <p className="text-[11px] font-bold text-emerald-700">Returning (Range)</p>
                <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.overview.returningVisitorsInRange}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-xs font-bold text-slate-500">Registered Parents (Total)</p>
                <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {data.overview.totalRegisteredParents}
                </p>
                <p className="text-[11px] text-slate-600">
                  Active: {data.overview.activeParents} · New in range:{' '}
                  {data.overview.newRegistrationsInRange}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-xs font-bold text-slate-500">Plan Breakdown</p>
                <p className="text-xs font-bold text-slate-800 pt-1 tabular-nums">
                  Free: {data.overview.planSummary.free} · Basic: {data.overview.planSummary.basic}{' '}
                  · Creative+: {data.overview.planSummary.creativePlus}
                </p>
                <p className="text-[11px] text-slate-500">
                  Public launch is Free ($0); paid plans are Coming Soon.
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-xs font-bold text-slate-500">Sign-Ins (Range)</p>
                <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
                  {data.overview.signInsInRange}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-xs font-bold text-slate-500">Failed Attempts (Range)</p>
                <p className="font-display text-2xl font-bold text-rose-700 tabular-nums">
                  {data.overview.failedSignInsInRange}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                Showing real persisted counts for{' '}
                <strong>
                  {data.dateRange.fromDayKey} to {data.dateRange.toDayKey}
                </strong>{' '}
                ({data.overview.pageViewsInRange} page views). Stored separately in{' '}
                <code>data/pikko-analytics.json</code> with zero raw IPs and zero child PII.
              </span>
            </div>
          </div>
        )}

        {/* TAB 2: COUNTRIES */}
        {activeTab === 'countries' && data && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Visitors &amp; Registrations by Approximate Country
              </h2>
              <span className="text-xs text-slate-500">No raw IP addresses persisted</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Country</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Page Visits</th>
                    <th className="px-4 py-3">Unique Visitors</th>
                    <th className="px-4 py-3">Registrations</th>
                    <th className="px-4 py-3">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.countriesBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No country traffic recorded in this date range yet.
                      </td>
                    </tr>
                  ) : (
                    data.countriesBreakdown.map((row) => (
                      <tr key={row.countryCode} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-slate-900">{row.countryName}</td>
                        <td className="px-4 py-3 font-mono text-slate-600">{row.countryCode}</td>
                        <td className="px-4 py-3 tabular-nums font-semibold">{row.visits}</td>
                        <td className="px-4 py-3 tabular-nums">{row.uniqueVisitors}</td>
                        <td className="px-4 py-3 tabular-nums">{row.registrations}</td>
                        <td className="px-4 py-3 tabular-nums font-semibold text-purple-700">
                          {row.percentShare}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: REGISTRATIONS & ACCOUNT CONTROLS */}
        {activeTab === 'registrations' && data && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Parent Registration Report &amp; Account Controls
                </h2>
                <p className="text-xs text-slate-500">
                  Email addresses are shown strictly inside this authenticated admin view. All public accounts remain Free ($0).
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Parent / ID</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Registered / Country</th>
                    <th className="px-4 py-3">Status &amp; Verified</th>
                    <th className="px-4 py-3">Plan &amp; Account Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.registrationReport.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No parent accounts match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    data.registrationReport.map((row) => (
                      <tr key={row.parentId} className="hover:bg-slate-50 align-top">
                        <td className="px-4 py-3 space-y-0.5">
                          <p className="font-bold text-slate-900">{row.parentName}</p>
                          <p className="font-mono text-[10px] text-slate-500">{row.parentId}</p>
                          <p className="text-[11px] text-slate-500">
                            Children: {row.childCount}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{row.email}</p>
                          {row.lastLoginAt && (
                            <p className="text-[11px] text-slate-500">
                              Last login: {new Date(row.lastLoginAt).toLocaleString()}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 space-y-0.5">
                          <p>{new Date(row.registeredAt).toLocaleString()}</p>
                          <p className="text-[11px] text-slate-600">
                            {row.countryName} ({row.countryCode})
                          </p>
                        </td>
                        <td className="px-4 py-3 space-y-1.5">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                row.accountStatus === 'active'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-rose-100 text-rose-900'
                              }`}
                            >
                              {row.accountStatus}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                row.emailVerified
                                  ? 'bg-sky-100 text-sky-900'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {row.emailVerified ? 'Verified' : 'Unverified'}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusy !== null}
                            onClick={() =>
                              handleToggleAccountStatus(
                                row.parentId,
                                row.accountStatus === 'active' ? 'suspended' : 'active'
                              )
                            }
                            className="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer"
                          >
                            {row.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                        <td className="px-4 py-3 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 font-bold text-[10px] uppercase">
                              {row.currentPlan}
                            </span>
                            <button
                              type="button"
                              disabled={actionBusy !== null}
                              onClick={() =>
                                handleToggleTestAccount(row.parentId, !row.isTestAccount)
                              }
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                row.isTestAccount
                                  ? 'bg-amber-200 border-amber-400 text-amber-950'
                                  : 'bg-slate-100 border-slate-300 text-slate-700'
                              }`}
                            >
                              {row.isTestAccount ? '✓ Test Account' : 'Enable Test Mode'}
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-500">
                            Free-only launch active; paid tiers remain disabled (Coming Soon).
                          </p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: SIGN-INS & FAILED ATTEMPTS */}
        {activeTab === 'logins' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-100">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Successful Parent Sign-Ins ({data.signInReport.length})
                </h2>
              </div>
              <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Date / Time</th>
                      <th className="px-3.5 py-2.5">Account</th>
                      <th className="px-3.5 py-2.5">Country / Device</th>
                      <th className="px-3.5 py-2.5">Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.signInReport.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                          No sign-ins recorded in this date range.
                        </td>
                      </tr>
                    ) : (
                      data.signInReport.map((ev) => (
                        <tr key={ev.id}>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {new Date(ev.signedInAt).toLocaleString()}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <p className="font-bold text-slate-900">{ev.email}</p>
                            <p className="text-[10px] font-mono text-slate-400">{ev.sessionId}</p>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <p>{ev.countryName}</p>
                            <p className="text-[11px] text-slate-500">
                              {ev.deviceCategory} · {ev.browserCategory}
                            </p>
                          </td>
                          <td className="px-3.5 py-2.5 uppercase font-bold text-purple-700">
                            {ev.subscriptionPlan}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-100">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Failed Sign-In Attempts ({data.failedSignInReport.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Passwords are never logged; emails are masked safely.
                </p>
              </div>
              <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Date / Time</th>
                      <th className="px-3.5 py-2.5">Masked Email</th>
                      <th className="px-3.5 py-2.5">Reason</th>
                      <th className="px-3.5 py-2.5">Country / Device</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.failedSignInReport.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                          No failed sign-in attempts in this range.
                        </td>
                      </tr>
                    ) : (
                      data.failedSignInReport.map((ev) => (
                        <tr key={ev.id}>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {new Date(ev.attemptedAt).toLocaleString()}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono">{ev.emailMasked}</td>
                          <td className="px-3.5 py-2.5 text-rose-700 font-semibold">{ev.reason}</td>
                          <td className="px-3.5 py-2.5">
                            {ev.countryName} · {ev.deviceCategory}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: WEBSITE ACTIVITY */}
        {activeTab === 'activity' && data && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900">Pages Visited</h3>
              <ul className="space-y-2 text-xs">
                {data.activityBreakdown.pages.length === 0 ? (
                  <li className="text-slate-500">No page views yet.</li>
                ) : (
                  data.activityBreakdown.pages.map((p) => (
                    <li key={p.page} className="flex items-center justify-between">
                      <span className="font-semibold capitalize">{p.page}</span>
                      <span className="font-mono font-bold text-purple-700">{p.views}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900">Device Types</h3>
              <ul className="space-y-2 text-xs">
                {data.activityBreakdown.devices.length === 0 ? (
                  <li className="text-slate-500">No device data yet.</li>
                ) : (
                  data.activityBreakdown.devices.map((d) => (
                    <li key={d.device} className="flex items-center justify-between">
                      <span className="font-semibold">{d.device}</span>
                      <span className="font-mono font-bold text-sky-700">{d.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900">Browsers</h3>
              <ul className="space-y-2 text-xs">
                {data.activityBreakdown.browsers.length === 0 ? (
                  <li className="text-slate-500">No browser data yet.</li>
                ) : (
                  data.activityBreakdown.browsers.map((b) => (
                    <li key={b.browser} className="flex items-center justify-between">
                      <span className="font-semibold">{b.browser}</span>
                      <span className="font-mono font-bold text-emerald-700">{b.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900">Traffic Sources</h3>
              <ul className="space-y-2 text-xs">
                {data.activityBreakdown.referrers.length === 0 ? (
                  <li className="text-slate-500">No source data yet.</li>
                ) : (
                  data.activityBreakdown.referrers.map((r) => (
                    <li key={r.source} className="flex items-center justify-between">
                      <span className="font-semibold">{r.source}</span>
                      <span className="font-mono font-bold text-amber-700">{r.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        )}

        {/* TAB 6: AUTOMATIC ILLUSTRATION ENGINE & CENTRAL LIBRARY */}
        {activeTab === 'engine' && engineData && (
          <div className="space-y-6">
            {/* Engine Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Central Library Sketches
                </p>
                <p className="text-2xl font-display font-bold text-slate-900 tabular-nums">
                  {engineData.summary.approvedCount}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    approved / {engineData.summary.totalItems} total
                  </span>
                </p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  Storage cap: {engineData.summary.maxLibraryItems} · Pending:{' '}
                  {engineData.summary.pendingCount}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Engine Generation Rate
                </p>
                <p className="text-2xl font-display font-bold text-purple-800 tabular-nums">
                  {engineData.summary.metrics.generatedToday}{' '}
                  <span className="text-xs font-normal text-slate-500">today</span>
                </p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  This month: {engineData.summary.metrics.generatedThisMonth} · Understocked:{' '}
                  {engineData.summary.understockedCategories}/14
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Dedupe &amp; Child Safety
                </p>
                <p className="text-2xl font-display font-bold text-emerald-700 tabular-nums">
                  {engineData.summary.metrics.safetyRejected}{' '}
                  <span className="text-xs font-normal text-slate-500">safety blocked</span>
                </p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  Duplicates skipped: {engineData.summary.metrics.duplicatesRejected} · Failed:{' '}
                  {engineData.summary.metrics.failedAttempts}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Background Factory
                  </p>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      engineData.summary.factoryConfig.paused || engineData.summary.bgDisabledByEnv
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {engineData.summary.bgDisabledByEnv
                      ? 'Manual Only'
                      : engineData.summary.factoryConfig.paused
                      ? 'Paused'
                      : 'Active'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={async () => {
                      if (!adminToken) return;
                      setActionBusy('toggle-factory');
                      setActionError(null);
                      try {
                        const res = await fetch('/api/admin/engine/factory-control', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${adminToken}`,
                          },
                          body: JSON.stringify({
                            paused: !engineData.summary.factoryConfig.paused,
                          }),
                        });
                        const json = (await res.json()) as {
                          message?: string;
                          status?: AdminEngineStatusResponse;
                          error?: string;
                        };
                        if (!res.ok) throw new Error(json.error || 'Failed to update factory.');
                        if (json.status) setEngineData(json.status);
                        setFeedback(json.message || 'Factory updated.');
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : 'Unable to toggle factory.'
                        );
                      } finally {
                        setActionBusy(null);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      engineData.summary.factoryConfig.paused
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-800 hover:bg-slate-900 text-white'
                    }`}
                  >
                    {engineData.summary.factoryConfig.paused ? (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume Auto-Factory</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause Auto-Factory</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Max {engineData.summary.factoryConfig.maxPerTick}/tick · Every{' '}
                  {engineData.summary.factoryConfig.intervalSeconds}s
                </p>
              </div>
            </div>

            {/* Free Hosting Note */}
            <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-950 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Bounded Background Generation &amp; Hosting Note</p>
                <p className="text-sky-900/90 mt-0.5">{engineData.summary.freeHostingNote}</p>
                {engineData.summary.metrics.lastRunNote && (
                  <p className="text-[11px] text-sky-800 mt-1">
                    Last run: {engineData.summary.metrics.lastRunNote}
                    {engineData.summary.metrics.lastRunAt
                      ? ` (${new Date(engineData.summary.metrics.lastRunAt).toLocaleString()})`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            {/* Manual Batch Generator */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!adminToken) return;
                setActionBusy('manual-generate');
                setFeedback(null);
                setActionError(null);
                try {
                  const res = await fetch('/api/admin/engine/generate', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${adminToken}`,
                    },
                    body: JSON.stringify({
                      categoryId: genCategory,
                      count: genCount,
                      ageComplexity: genAge === 'rotate' ? undefined : genAge,
                      requireApproval: genRequireApproval,
                      customPrompt: genCustomPrompt.trim() || undefined,
                    }),
                  });
                  const json = (await res.json().catch(() => ({}))) as {
                    message?: string;
                    error?: string;
                    status?: AdminEngineStatusResponse;
                  };
                  if (json.status) setEngineData(json.status);
                  if (!res.ok) {
                    throw new Error(json.error || 'Batch generation failed.');
                  }
                  setFeedback(json.message || 'Sketches generated.');
                  setGenCustomPrompt('');
                } catch (err) {
                  setActionError(err instanceof Error ? err.message : 'Batch generation failed.');
                } finally {
                  setActionBusy(null);
                }
              }}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Wand2 className="w-4 h-4 text-purple-700" />
                    <span>Manual Batch Sketch Generator</span>
                  </h2>
                  <p className="text-xs text-slate-600">
                    Generate child-safe black-and-white enclosed colouring sketches directly into{' '}
                    <code>data/pikko-library.json</code>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={genCategory}
                    onChange={(e) => setGenCategory(e.target.value as RieCategoryId | 'all')}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="all">All 14 Categories (Rotate)</option>
                    {ALL_RIE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Age Complexity
                  </label>
                  <select
                    value={genAge}
                    onChange={(e) => setGenAge(e.target.value as AgeComplexityLevel | 'rotate')}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="rotate">Rotate All Age Tiers</option>
                    {AGE_COMPLEXITY_LEVELS.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Count (1–20)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={genCount}
                    onChange={(e) =>
                      setGenCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                    }
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Optional Safe Theme Note
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={genCustomPrompt}
                    onChange={(e) => setGenCustomPrompt(e.target.value)}
                    placeholder="e.g., Sunny picnic"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genRequireApproval}
                      onChange={(e) => setGenRequireApproval(e.target.checked)}
                      className="accent-purple-600"
                    />
                    <span>Queue as Pending Review</span>
                  </label>
                  <button
                    type="submit"
                    disabled={actionBusy !== null}
                    className="w-full px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 cursor-pointer disabled:opacity-50"
                  >
                    {actionBusy === 'manual-generate' ? 'Generating...' : 'Generate Sketches'}
                  </button>
                </div>
              </div>
            </form>

            {/* Category Stock & Target Controls */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Category Library Stock &amp; Targets (14 Categories)
                </h3>
                <button
                  type="button"
                  onClick={() => void fetchEngineStatus()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Approved</th>
                      <th className="px-4 py-2.5 text-right">Target</th>
                      <th className="px-4 py-2.5 text-right">Pending</th>
                      <th className="px-4 py-2.5">Age Distribution (3–4 / 5–6 / 7–8 / 9–10 / 11+)</th>
                      <th className="px-4 py-2.5 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {engineData.categories.map((cat) => (
                      <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-bold text-slate-900">{cat.label}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              !cat.enabled
                                ? 'bg-slate-200 text-slate-700'
                                : cat.understocked
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {!cat.enabled ? 'Disabled' : cat.understocked ? 'Understocked' : 'Stocked'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                          {cat.approved}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {cat.targetSize}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {cat.pending}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 tabular-nums">
                          {cat.ageBreakdown['3-4']} / {cat.ageBreakdown['5-6']} /{' '}
                          {cat.ageBreakdown['7-8']} / {cat.ageBreakdown['9-10']} /{' '}
                          {cat.ageBreakdown['11+']}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={actionBusy !== null}
                              onClick={async () => {
                                if (!adminToken) return;
                                setActionBusy(`cat-${cat.categoryId}`);
                                try {
                                  const res = await fetch('/api/admin/engine/factory-control', {
                                    method: 'POST',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      Authorization: `Bearer ${adminToken}`,
                                    },
                                    body: JSON.stringify({
                                      categoryUpdates: [
                                        {
                                          categoryId: cat.categoryId,
                                          enabled: !cat.enabled,
                                        },
                                      ],
                                    }),
                                  });
                                  const json = (await res.json()) as {
                                    status?: AdminEngineStatusResponse;
                                    message?: string;
                                  };
                                  if (json.status) setEngineData(json.status);
                                  if (json.message) setFeedback(json.message);
                                } finally {
                                  setActionBusy(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold cursor-pointer"
                            >
                              {cat.enabled ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy !== null}
                              onClick={async () => {
                                if (!adminToken) return;
                                setActionBusy(`boost-${cat.categoryId}`);
                                try {
                                  const res = await fetch('/api/admin/engine/generate', {
                                    method: 'POST',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      Authorization: `Bearer ${adminToken}`,
                                    },
                                    body: JSON.stringify({
                                      categoryId: cat.categoryId,
                                      count: 3,
                                    }),
                                  });
                                  const json = (await res.json()) as {
                                    status?: AdminEngineStatusResponse;
                                    message?: string;
                                  };
                                  if (json.status) setEngineData(json.status);
                                  if (json.message) setFeedback(json.message);
                                } finally {
                                  setActionBusy(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-bold cursor-pointer"
                            >
                              +3 Sketches
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Central Library Review Grid */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Central Sketch Review Grid (Latest {engineData.items.length} Stored)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Inspect, approve, reject, or delete generated blank colouring sketches.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reviewStatusFilter}
                    onChange={(e) =>
                      setReviewStatusFilter(
                        e.target.value as 'all' | 'approved' | 'pending' | 'rejected'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending Review</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <select
                    value={reviewCatFilter}
                    onChange={(e) => setReviewCatFilter(e.target.value as RieCategoryId | 'all')}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="all">All Categories</option>
                    {ALL_RIE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {engineData.items
                  .filter(
                    (it) =>
                      (reviewStatusFilter === 'all' || it.approvalStatus === reviewStatusFilter) &&
                      (reviewCatFilter === 'all' || it.mainCategory === reviewCatFilter)
                  )
                  .slice(0, 24)
                  .map((item) => (
                    <div
                      key={item.imageId}
                      className="rounded-2xl border border-slate-200 bg-slate-50/40 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-purple-800">{item.categoryLabel}</span>
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              item.approvalStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-900'
                                : item.approvalStatus === 'pending'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                          >
                            {item.approvalStatus}
                          </span>
                        </div>
                        <div className="aspect-[16/10] bg-white rounded-xl border border-slate-200 overflow-hidden">
                          <ArtworkSvgRenderer
                            illustration={toIllustrationMetadata({
                              ...item,
                              approvalStatus: 'approved',
                            })}
                            instancePrefix={`admin-lib-${item.imageId}`}
                            className="w-full h-full"
                          />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {item.imageName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Age {item.ageComplexity || '5-6'} · {item.generationReason} · Used{' '}
                            {item.assignedCount}×
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200">
                        <button
                          type="button"
                          disabled={actionBusy !== null || item.approvalStatus === 'approved'}
                          onClick={async () => {
                            if (!adminToken) return;
                            setActionBusy(`rev-${item.imageId}`);
                            try {
                              const res = await fetch('/api/admin/engine/item-review', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${adminToken}`,
                                },
                                body: JSON.stringify({
                                  imageId: item.imageId,
                                  action: 'approve',
                                }),
                              });
                              const json = (await res.json()) as {
                                status?: AdminEngineStatusResponse;
                              };
                              if (json.status) setEngineData(json.status);
                            } finally {
                              setActionBusy(null);
                            }
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy !== null || item.approvalStatus === 'rejected'}
                          onClick={async () => {
                            if (!adminToken) return;
                            setActionBusy(`rev-${item.imageId}`);
                            try {
                              const res = await fetch('/api/admin/engine/item-review', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${adminToken}`,
                                },
                                body: JSON.stringify({
                                  imageId: item.imageId,
                                  action: 'reject',
                                }),
                              });
                              const json = (await res.json()) as {
                                status?: AdminEngineStatusResponse;
                              };
                              if (json.status) setEngineData(json.status);
                            } finally {
                              setActionBusy(null);
                            }
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 text-[11px] font-bold cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.imageName}`}
                          disabled={actionBusy !== null}
                          onClick={async () => {
                            if (!adminToken) return;
                            setActionBusy(`rev-${item.imageId}`);
                            try {
                              const res = await fetch('/api/admin/engine/item-review', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${adminToken}`,
                                },
                                body: JSON.stringify({
                                  imageId: item.imageId,
                                  action: 'delete',
                                }),
                              });
                              const json = (await res.json()) as {
                                status?: AdminEngineStatusResponse;
                              };
                              if (json.status) setEngineData(json.status);
                            } finally {
                              setActionBusy(null);
                            }
                          }}
                          className="p-1.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

