import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { CanvasAction } from '../components/ArtworkSvgRenderer';
import { registerDynamicIllustrations } from '../data/illustrationLibrary';
import type { DailyAllocationItem, RieCategoryId, RieIllustration } from '../data/rieEngine';
import type { PikkoPage } from '../data/phase1Data';

export type SubscriptionPlanId = 'free' | 'basic' | 'creative-plus';
export type SubscriptionStatus = 'active' | 'awaiting-payment';
export type ChildAgeGroup = '3-4' | '5-6' | '7-8' | '9-10' | '11+';

export type DeviceTypeOption = 'Desktop' | 'Laptop' | 'Other';
export type RegisteredDeviceStatus = 'active' | 'revoked' | 'selection-required';

export interface RegisteredDeviceRecord {
  id: string;
  childId: string;
  childName: string;
  deviceName: string;
  deviceType: DeviceTypeOption;
  registeredAt: string;
  lastUsedAt: string;
  status: RegisteredDeviceStatus;
  revokedAt: string | null;
  isCurrentDevice: boolean;
  hasActiveShortcutSession: boolean;
}

export interface DevicesOverviewResponse {
  maxDevices: number;
  activeCount: number;
  selectionRequired: boolean;
  currentInstallDeviceId: string | null;
  devices: RegisteredDeviceRecord[];
  parent?: AuthParent;
}

export interface EmailDeliveryMeta {
  attempted: boolean;
  sent: boolean;
  provider: 'gmail-api' | 'smtp' | 'none';
  fromAddress: string;
  replyTo: string;
  reason?: 'MISSING_SMTP_CONFIG' | 'SMTP_DELIVERY_FAILED' | 'SMTP_SEND_FAILED' | 'GMAIL_API_FAILED';
  missingEnvVars?: string[];
  error?: string;
}

export interface SubscriptionEntitlements {
  canSelectCategories: boolean;
  canNavigateGallery: boolean;
  canUseAiGeneration: boolean;
  canUseAiBooks: boolean;
  watermarkOnPrint?: boolean;
  dailyPictureLimit: number | null;
  monthlyAiLimit: number;
  maxDevices?: number;
}

export interface AuthParent {
  id: string;
  parentName: string;
  email: string;
  emailVerified: boolean;
  hasParentPin: boolean;
  pinConfirmed: boolean;
  timezone: string;
  subscriptionPlan: SubscriptionPlanId;
  selectedPlan?: SubscriptionPlanId;
  subscriptionStatus?: SubscriptionStatus;
  canSwitchTiersWithoutPayment?: boolean;
  entitlements?: SubscriptionEntitlements;
  creditsAllowance: number;
  creditsUsedThisMonth: number;
  creditsRemaining: number;
  creditsResetDate: string;
  dailyFreeLimit: number | null;
  deviceLimit?: number;
  activeDeviceCount?: number;
  deviceSelectionRequired?: boolean;
  isTestAccount?: boolean;
  accountStatus?: 'active' | 'suspended' | 'deleted';
  createdAt: string;
}

export interface AuthChildProfile {
  id: string;
  parentId: string;
  childName: string;
  ageGroup: ChildAgeGroup;
  hasPicture: boolean;
  pictureUrl: string | null;
  customColors: string[];
  interests: string[];
  favoriteCategories: RieCategoryId[];
  musicPreferences?: {
    muted: boolean;
    paused: boolean;
  };
}

export interface DailyAllocationState {
  dateKey: string;
  timezone: string;
  items: DailyAllocationItem[];
  accessedImageIds?: string[];
}

export interface SavedArtworkRecord {
  id: string;
  parentId: string;
  childId: string;
  title: string;
  imageId: string;
  categoryId: RieCategoryId;
  variantSeed: number;
  actions: CanvasAction[];
  createdAt: string;
  updatedAt: string;
}

export interface ChildActivityArtwork extends SavedArtworkRecord {
  categoryLabel: string;
  actionCount: number;
  completionStatus: 'recently-saved' | 'previously-saved';
}

export interface ChildActivityHistoryItem {
  id: string;
  type: 'artwork-saved' | 'artwork-shared' | 'daily-allocation' | 'device-activity';
  title: string;
  categoryLabel?: string;
  timestamp: string;
  detail: string;
}

export interface ChildActivityResponse {
  child: AuthChildProfile;
  savedArtworks: ChildActivityArtwork[];
  dailyAllocation: DailyAllocationState;
  dailyAllowance?: number | null;
  dailyUsedCount?: number;
  dailyRemainingCount?: number | null;
  resolvedIllustrations?: RieIllustration[];
  activityHistory: ChildActivityHistoryItem[];
}

export interface SharedArtworkInboxItem {
  id: string;
  title: string;
  imageId: string;
  categoryId: RieCategoryId;
  categoryLabel: string;
  variantSeed: number;
  actions: CanvasAction[];
  externalShareEnabled: boolean;
  shareToken: string | null;
  createdAt: string;
}

export interface PlaygroundLaunchTarget {
  categoryId: RieCategoryId;
  imageId?: string;
  variantSeed?: number;
  actions?: CanvasAction[];
  savedArtworkId?: string;
  title?: string;
  nonce: number;
}

export interface RegisterPayload {
  parentName: string;
  email: string;
  password: string;
  parentPin: string;
  confirmParentPin: string;
  childName: string;
  ageGroup?: ChildAgeGroup;
  consentAccepted: boolean;
  childPictureDataUrl?: string | null;
  subscriptionPlan?: SubscriptionPlanId;
}

interface AuthContextValue {
  token: string | null;
  parent: AuthParent | null;
  childrenProfiles: AuthChildProfile[];
  activeChild: AuthChildProfile | null;
  activeChildAvatarUrl: string | null;
  childAvatarUrls: Record<string, string>;
  needsChildSelection: boolean;
  pendingVerificationToken: string | null;
  parentUnlockToken: string | null;
  parentUnlocked: boolean;
  registrationOnboardingPending: boolean;
  pinModalOpen: boolean;
  pendingParentPage: PikkoPage | null;
  signInModalOpen: boolean;
  createAccountModalOpen: boolean;
  preselectedRegistrationPlan: SubscriptionPlanId;
  dailyAllocation: DailyAllocationState | null;
  dailyAllowance: number | null;
  dailyUsedCount: number;
  dailyRemainingCount: number | null;
  savedArtworks: SavedArtworkRecord[];
  playgroundLaunchTarget: PlaygroundLaunchTarget | null;
  pinResetNotice: string | null;
  isDeviceShortcutSession: boolean;
  deviceShortcutBooting: boolean;
  deviceWelcomeMessage: string | null;
  registeredDeviceInfo: { id: string; deviceName: string; deviceType: DeviceTypeOption } | null;
  openSignInModal: () => void;
  closeSignInModal: () => void;
  openCreateAccountModal: (plan?: SubscriptionPlanId) => void;
  closeCreateAccountModal: () => void;
  setPreselectedRegistrationPlan: (plan: SubscriptionPlanId) => void;
  requestParentAccess: (targetPage?: PikkoPage) => void;
  closePinModal: () => void;
  clearPendingParentPage: () => void;
  clearPinResetNotice: () => void;
  notifyPinResetSuccessAndPromptPin: (message: string) => void;
  lockParentMode: () => void;
  finishRegistrationOnboarding: () => void;
  register: (payload: RegisterPayload) => Promise<{
    verificationPreviewToken?: string;
    emailDelivery?: EmailDeliveryMeta;
    message?: string;
  }>;
  verifyParentPin: (pin: string) => Promise<void>;
  setupLegacyPin: (password: string, newPin: string, confirmPin: string) => Promise<void>;
  changeParentPin: (payload: {
    currentPin?: string;
    currentPassword?: string;
    newPin: string;
  }) => Promise<string>;
  requestPinRecovery: () => Promise<{
    maskedEmail: string;
    expiresInMinutes: number;
    emailDeliveryMode: 'smtp' | 'development-preview';
    emailDelivery?: EmailDeliveryMeta;
    pinRecoveryPreviewToken?: string;
    message: string;
  }>;
  verifyPinResetToken: (resetToken: string) => Promise<{
    valid: boolean;
    maskedEmail: string;
  }>;
  resetPinWithToken: (payload: {
    token: string;
    newPin: string;
    confirmPin: string;
  }) => Promise<{
    ok: boolean;
    maskedEmail: string;
    emailDeliveryMode: 'smtp' | 'development-preview';
    emailDelivery?: EmailDeliveryMeta;
    message: string;
  }>;
  verifyEmail: (verificationToken: string) => Promise<void>;
  resendVerification: () => Promise<{
    verificationPreviewToken?: string;
    emailDelivery?: EmailDeliveryMeta;
    message?: string;
  }>;
  signIn: (email: string, password: string) => Promise<{ multipleChildren: boolean }>;
  refreshAccount: () => Promise<void>;
  signOut: () => void;
  selectChild: (childId: string) => void;
  requestPasswordReset: (email: string) => Promise<{
    message: string;
    resetPreviewToken?: string;
    emailDelivery?: EmailDeliveryMeta;
  }>;
  verifyPasswordResetToken: (resetToken: string) => Promise<{
    valid: boolean;
    maskedEmail: string;
  }>;
  resetPassword: (token: string, newPassword: string) => Promise<string>;
  updateSubscription: (plan: SubscriptionPlanId) => Promise<string>;
  recordDailyImageUsage: (imageId: string) => Promise<void>;
  updateChildProfile: (patch: {
    childId: string;
    childName?: string;
    ageGroup?: ChildAgeGroup;
    childPictureDataUrl?: string;
    removePicture?: boolean;
  }) => Promise<void>;
  updateChildPreferences: (patch: {
    childId: string;
    favoriteCategories: RieCategoryId[];
    timezone?: string;
  }) => Promise<string>;
  updateChildMusicPreferences: (patch: {
    childId: string;
    muted?: boolean;
    paused?: boolean;
  }) => Promise<void>;
  saveChildPalette: (childId: string, customColors: string[]) => Promise<void>;
  refreshDailyAllocation: () => Promise<void>;
  refreshSavedArtworks: () => Promise<void>;
  fetchCategoryGallery: (
    categoryId: RieCategoryId,
    seed?: number,
    avoidIds?: string[]
  ) => Promise<RieIllustration[]>;
  navigateCategoryGallery: (payload: {
    categoryId: RieCategoryId;
    currentImageId: string;
    direction: 'next' | 'prev';
    seed?: number;
    recentIds?: string[];
  }) => Promise<{ illustration: RieIllustration; index: number; total: number }>;
  generateAiIllustration: (payload: {
    categoryId: RieCategoryId;
    customThemePrompt?: string;
    recentIds?: string[];
  }) => Promise<{ illustration: RieIllustration; parent: AuthParent; message: string }>;
  consumeAiBookCredit: () => Promise<{
    variantSeed: number;
    parent: AuthParent;
    message: string;
  }>;
  saveChildArtwork: (payload: {
    childId: string;
    title: string;
    imageId: string;
    categoryId: RieCategoryId;
    variantSeed: number;
    actions: CanvasAction[];
    artworkId?: string;
  }) => Promise<SavedArtworkRecord>;
  deleteSavedArtwork: (artworkId: string) => Promise<void>;
  shareArtworkToParent: (payload: {
    childId: string;
    title: string;
    imageId: string;
    categoryId: RieCategoryId;
    variantSeed: number;
    actions: CanvasAction[];
  }) => Promise<string>;
  fetchParentSharedArtworks: () => Promise<SharedArtworkInboxItem[]>;
  createExternalShareLink: (payload: {
    sharedId?: string;
    savedArtworkId?: string;
  }) => Promise<{ shareToken: string; safeTitle: string; categoryLabel: string }>;
  fetchRegisteredDevices: () => Promise<DevicesOverviewResponse>;
  registerCurrentDevice: (payload: {
    deviceName: string;
    deviceType: DeviceTypeOption;
    childId: string;
    replaceDeviceId?: string;
  }) => Promise<DevicesOverviewResponse & { device: RegisteredDeviceRecord; message: string }>;
  renameRegisteredDevice: (
    deviceId: string,
    patch: { deviceName?: string; deviceType?: DeviceTypeOption; childId?: string; keepDevice?: boolean }
  ) => Promise<DevicesOverviewResponse & { message: string }>;
  signOutRegisteredDevice: (deviceId: string) => Promise<DevicesOverviewResponse & { message: string }>;
  removeRegisteredDevice: (deviceId: string) => Promise<DevicesOverviewResponse & { message: string }>;
  fetchChildActivity: (childId?: string) => Promise<ChildActivityResponse>;
  downloadDesktopShortcutFile: () => Promise<{ filename: string; content: string; targetUrl: string }>;
  signOutDeviceShortcut: () => Promise<void>;
  launchPlaygroundTarget: (target: Omit<PlaygroundLaunchTarget, 'nonce'>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function apiJson<T>(
  url: string,
  options: RequestInit & { token?: string | null; parentPinToken?: string | null } = {}
): Promise<T> {
  const { token, parentPinToken, headers, ...rest } = options;
  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'pikko-app',
    ...(headers as Record<string, string> | undefined),
  };
  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }
  if (parentPinToken) {
    mergedHeaders['X-Parent-Pin-Token'] = parentPinToken;
  }

  const res = await fetch(url, {
    credentials: 'same-origin',
    ...rest,
    headers: mergedHeaders,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong. Please try again.') as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export const AuthProvider: React.FC<{
  children: React.ReactNode;
  onNavigateDashboard: () => void;
  onNavigateHome: () => void;
  onNavigatePage: (page: PikkoPage) => void;
}> = ({ children, onNavigateDashboard, onNavigateHome, onNavigatePage }) => {
  const [token, setToken] = useState<string | null>(null);
  const [parent, setParent] = useState<AuthParent | null>(null);
  const [childrenProfiles, setChildrenProfiles] = useState<AuthChildProfile[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [needsChildSelection, setNeedsChildSelection] = useState(false);
  const [pendingVerificationToken, setPendingVerificationToken] = useState<string | null>(null);
  const [childAvatarUrls, setChildAvatarUrls] = useState<Record<string, string>>({});

  const [parentUnlockToken, setParentUnlockToken] = useState<string | null>(null);
  const [registrationOnboardingPending, setRegistrationOnboardingPending] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingParentPage, setPendingParentPage] = useState<PikkoPage | null>(null);

  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [createAccountModalOpen, setCreateAccountModalOpen] = useState(false);
  const [preselectedRegistrationPlan, setPreselectedRegistrationPlan] =
    useState<SubscriptionPlanId>('free');

  const [dailyAllocation, setDailyAllocation] = useState<DailyAllocationState | null>(null);
  const [dailyAllowance, setDailyAllowance] = useState<number | null>(5);
  const [dailyUsedCount, setDailyUsedCount] = useState<number>(0);
  const [dailyRemainingCount, setDailyRemainingCount] = useState<number | null>(5);
  const [savedArtworks, setSavedArtworks] = useState<SavedArtworkRecord[]>([]);
  const [playgroundLaunchTarget, setPlaygroundLaunchTarget] =
    useState<PlaygroundLaunchTarget | null>(null);
  const [pinResetNotice, setPinResetNotice] = useState<string | null>(null);

  const [isDeviceShortcutSession, setIsDeviceShortcutSession] = useState(false);
  const [deviceShortcutBooting, setDeviceShortcutBooting] = useState(true);
  const [deviceWelcomeMessage, setDeviceWelcomeMessage] = useState<string | null>(null);
  const [registeredDeviceInfo, setRegisteredDeviceInfo] = useState<{
    id: string;
    deviceName: string;
    deviceType: DeviceTypeOption;
  } | null>(null);

  const activeChild = useMemo(
    () =>
      childrenProfiles.find((c) => c.id === activeChildId) ||
      childrenProfiles[0] ||
      null,
    [childrenProfiles, activeChildId]
  );

  const activeChildAvatarUrl = activeChild ? (childAvatarUrls[activeChild.id] ?? null) : null;

  const parentUnlocked = Boolean(parent && parentUnlockToken && !isDeviceShortcutSession);

  // Automatic one-click login for registered My PIKKO Desktop Shortcut installations (HttpOnly device cookie)
  useEffect(() => {
    let cancelled = false;
    const hash = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
    if (
      hash === 'admin' ||
      hash.startsWith('shared=') ||
      hash.startsWith('pin-reset=') ||
      hash.startsWith('verify-email=') ||
      hash.startsWith('reset-password=')
    ) {
      setDeviceShortcutBooting(false);
      return;
    }

    fetch('/api/device-shortcut/session', {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'pikko-app' },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json() as Promise<{
          authenticated: boolean;
          isDeviceShortcutSession: boolean;
          welcomeMessage: string;
          token: string;
          device: { id: string; deviceName: string; deviceType: DeviceTypeOption };
          parentDisplayName: string;
          entitlements: SubscriptionEntitlements;
          subscriptionPlan: SubscriptionPlanId;
          creditsAllowance?: number;
          creditsRemaining?: number;
          child: AuthChildProfile;
          dailyAllocation: DailyAllocationState;
          dailyAllowance?: number | null;
          dailyUsedCount?: number;
          dailyRemainingCount?: number | null;
          resolvedIllustrations?: RieIllustration[];
        }>;
      })
      .then((data) => {
        if (cancelled || !data || !data.authenticated) return;
        if (data.resolvedIllustrations) {
          registerDynamicIllustrations(data.resolvedIllustrations);
        }
        setToken(data.token);
        const freeLimit =
          data.subscriptionPlan === 'free'
            ? (data.entitlements?.dailyPictureLimit ?? 5)
            : null;
        // Construct minimal child-safe parent shell (NO parent email, billing, or sibling info)
        setParent({
          id: 'device-child-scope',
          parentName: data.parentDisplayName,
          email: '',
          emailVerified: true,
          hasParentPin: true,
          pinConfirmed: true,
          timezone: data.dailyAllocation.timezone,
          subscriptionPlan: data.subscriptionPlan,
          entitlements: data.entitlements,
          creditsAllowance: data.creditsAllowance ?? 0,
          creditsUsedThisMonth: 0,
          creditsRemaining: data.creditsRemaining ?? 0,
          creditsResetDate: '',
          dailyFreeLimit: freeLimit,
          createdAt: '',
        });
        setParentUnlockToken(null);
        setRegistrationOnboardingPending(false);
        setChildrenProfiles([data.child]);
        setActiveChildId(data.child.id);
        setNeedsChildSelection(false);
        setDailyAllocation(data.dailyAllocation);
        setDailyAllowance(data.dailyAllowance ?? freeLimit);
        setDailyUsedCount(data.dailyUsedCount ?? 0);
        setDailyRemainingCount(data.dailyRemainingCount ?? freeLimit);
        setIsDeviceShortcutSession(true);
        setDeviceWelcomeMessage(data.welcomeMessage);
        setRegisteredDeviceInfo(data.device);
        if (typeof window === 'undefined' || window.location.pathname !== '/pico-play') {
          onNavigateDashboard();
        }
      })
      .catch(() => {
        // Not registered or cookie cleared: fall back cleanly to normal PIKKO screen
      })
      .finally(() => {
        if (!cancelled) setDeviceShortcutBooting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [onNavigateDashboard]);

  // Fetch private child photos for all family children via Bearer token and wrap in revocable ObjectURLs
  const childPicturesSignature = useMemo(
    () =>
      childrenProfiles
        .map((c) => `${c.id}:${c.pictureUrl || ''}`)
        .sort()
        .join('|'),
    [childrenProfiles]
  );

  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];

    if (!token || childrenProfiles.length === 0) {
      setChildAvatarUrls({});
      return;
    }

    const childrenWithPics = childrenProfiles.filter((c) => Boolean(c.pictureUrl));
    if (childrenWithPics.length === 0) {
      setChildAvatarUrls({});
      return;
    }

    Promise.all(
      childrenWithPics.map(async (c) => {
        try {
          const res = await fetch(c.pictureUrl!, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) return null;
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          createdUrls.push(objUrl);
          return [c.id, objUrl] as const;
        } catch {
          return null;
        }
      })
    ).then((entries) => {
      if (cancelled) {
        createdUrls.forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      const nextMap: Record<string, string> = {};
      for (const entry of entries) {
        if (entry) {
          nextMap[entry[0]] = entry[1];
        }
      }
      setChildAvatarUrls(nextMap);
    });

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [token, childPicturesSignature]);

  const refreshDailyAllocation = useCallback(async () => {
    if (!token || !activeChild) {
      setDailyAllocation(null);
      setDailyUsedCount(0);
      return;
    }
    try {
      const res = await apiJson<{
        dailyAllocation: DailyAllocationState;
        dailyAllowance?: number | null;
        dailyUsedCount?: number;
        dailyRemainingCount?: number | null;
        resolvedIllustrations?: RieIllustration[];
      }>(`/api/account/daily-allocation?childId=${encodeURIComponent(activeChild.id)}`, { token });
      if (res.resolvedIllustrations) {
        registerDynamicIllustrations(res.resolvedIllustrations);
      }
      setDailyAllocation(res.dailyAllocation);
      if (res.dailyAllowance !== undefined) setDailyAllowance(res.dailyAllowance);
      if (typeof res.dailyUsedCount === 'number') setDailyUsedCount(res.dailyUsedCount);
      if (res.dailyRemainingCount !== undefined) setDailyRemainingCount(res.dailyRemainingCount);
    } catch {
      // keep existing state if transient failure
    }
  }, [token, activeChild?.id]);

  const recordDailyImageUsage = useCallback(
    async (imageId: string) => {
      if (!token || !activeChild || !imageId) return;
      try {
        const res = await apiJson<{
          dailyAllocation: DailyAllocationState;
          dailyAllowance?: number | null;
          dailyUsedCount?: number;
          dailyRemainingCount?: number | null;
        }>('/api/account/daily-usage', {
          method: 'POST',
          token,
          body: JSON.stringify({ childId: activeChild.id, imageId }),
        });
        setDailyAllocation(res.dailyAllocation);
        if (res.dailyAllowance !== undefined) setDailyAllowance(res.dailyAllowance);
        if (typeof res.dailyUsedCount === 'number') setDailyUsedCount(res.dailyUsedCount);
        if (res.dailyRemainingCount !== undefined) setDailyRemainingCount(res.dailyRemainingCount);
      } catch {
        // non-blocking telemetry/tracker fallback
      }
    },
    [token, activeChild?.id]
  );

  const refreshSavedArtworks = useCallback(async () => {
    if (!token || !activeChild) {
      setSavedArtworks([]);
      return;
    }
    try {
      const res = await apiJson<{
        artworks: SavedArtworkRecord[];
        resolvedIllustrations?: RieIllustration[];
      }>(`/api/artwork/saved?childId=${encodeURIComponent(activeChild.id)}`, { token });
      if (res.resolvedIllustrations) {
        registerDynamicIllustrations(res.resolvedIllustrations);
      }
      setSavedArtworks(res.artworks);
    } catch {
      // ignore transient error
    }
  }, [token, activeChild?.id]);

  useEffect(() => {
    if (token && activeChild) {
      void refreshDailyAllocation();
      void refreshSavedArtworks();
    } else {
      setDailyAllocation(null);
      setDailyAllowance(5);
      setDailyUsedCount(0);
      setDailyRemainingCount(5);
      setSavedArtworks([]);
    }
  }, [token, activeChild?.id, refreshDailyAllocation, refreshSavedArtworks]);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await apiJson<{
      token: string;
      parentUnlockToken: string;
      parent: AuthParent;
      children: AuthChildProfile[];
      resolvedIllustrations?: RieIllustration[];
      verificationPreviewToken?: string;
      emailDelivery?: EmailDeliveryMeta;
      message?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (res.resolvedIllustrations) {
      registerDynamicIllustrations(res.resolvedIllustrations);
    }
    setToken(res.token);
    setParentUnlockToken(res.parentUnlockToken);
    setRegistrationOnboardingPending(true);
    setParent(res.parent);
    setChildrenProfiles(res.children);
    setActiveChildId(res.children[0]?.id || null);
    setNeedsChildSelection(false);
    setPendingVerificationToken(res.verificationPreviewToken || null);
    setIsDeviceShortcutSession(false);
    setDeviceWelcomeMessage(null);
    setRegisteredDeviceInfo(null);
    return {
      verificationPreviewToken: res.verificationPreviewToken,
      emailDelivery: res.emailDelivery,
      message: res.message,
    };
  }, []);

  const finishRegistrationOnboarding = useCallback(() => {
    setRegistrationOnboardingPending(false);
    // Lock parent mode when entering Child Activity so child view stays strictly protected by Parent PIN
    setParentUnlockToken(null);
  }, []);

  const verifyParentPin = useCallback(
    async (pin: string) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiJson<{
        parentUnlockToken: string;
        parent: AuthParent;
      }>('/api/auth/verify-pin', {
        method: 'POST',
        token,
        body: JSON.stringify({ pin }),
      });
      setParentUnlockToken(res.parentUnlockToken);
      setParent(res.parent);
      setPinResetNotice(null);
      setPinModalOpen(false);
      if (pendingParentPage) {
        const dest = pendingParentPage;
        setPendingParentPage(null);
        onNavigatePage(dest);
      }
    },
    [token, pendingParentPage, onNavigatePage]
  );

  const setupLegacyPin = useCallback(
    async (password: string, newPin: string, confirmPin: string) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiJson<{
        parentUnlockToken: string;
        parent: AuthParent;
      }>('/api/auth/setup-legacy-pin', {
        method: 'POST',
        token,
        body: JSON.stringify({ password, newPin, confirmPin }),
      });
      setParentUnlockToken(res.parentUnlockToken);
      setParent(res.parent);
      setPinResetNotice(null);
      setPinModalOpen(false);
      if (pendingParentPage) {
        const dest = pendingParentPage;
        setPendingParentPage(null);
        onNavigatePage(dest);
      }
    },
    [token, pendingParentPage, onNavigatePage]
  );

  const changeParentPin = useCallback(
    async (payload: { currentPin?: string; currentPassword?: string; newPin: string }) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiJson<{
        parentUnlockToken: string;
        parent: AuthParent;
        message: string;
      }>('/api/auth/change-pin', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      setParentUnlockToken(res.parentUnlockToken);
      setParent(res.parent);
      return res.message;
    },
    [token]
  );

  const requestPinRecovery = useCallback(async () => {
    if (!token) throw new Error('Please sign in first.');
    return apiJson<{
      maskedEmail: string;
      expiresInMinutes: number;
      emailDeliveryMode: 'smtp' | 'development-preview';
      emailDelivery?: EmailDeliveryMeta;
      pinRecoveryPreviewToken?: string;
      message: string;
    }>('/api/auth/forgot-pin', {
      method: 'POST',
      token,
      body: JSON.stringify({ confirmEmailOwnership: true }),
    });
  }, [token]);

  const verifyPinResetToken = useCallback(async (resetToken: string) => {
    return apiJson<{ valid: boolean; maskedEmail: string }>(
      `/api/auth/verify-pin-reset-token?token=${encodeURIComponent(resetToken)}`
    );
  }, []);

  const resetPinWithToken = useCallback(
    async (payload: { token: string; newPin: string; confirmPin: string }) => {
      const res = await apiJson<{
        ok: boolean;
        maskedEmail: string;
        emailDeliveryMode: 'smtp' | 'development-preview';
        emailDelivery?: EmailDeliveryMeta;
        message: string;
      }>('/api/auth/reset-pin-with-token', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setParentUnlockToken(null);
      return res;
    },
    []
  );

  const notifyPinResetSuccessAndPromptPin = useCallback(
    (message: string) => {
      setParentUnlockToken(null);
      setPinResetNotice(message);
      if (parent) {
        setPinModalOpen(true);
      } else {
        setSignInModalOpen(true);
      }
    },
    [parent]
  );

  const requestParentAccess = useCallback(
    (targetPage: PikkoPage = 'account') => {
      if (!parent || isDeviceShortcutSession) {
        setSignInModalOpen(true);
        return;
      }
      if (parentUnlockToken) {
        onNavigatePage(targetPage);
        return;
      }
      setPendingParentPage(targetPage);
      setPinModalOpen(true);
    },
    [parent, isDeviceShortcutSession, parentUnlockToken, onNavigatePage]
  );

  const lockParentMode = useCallback(() => {
    setParentUnlockToken(null);
    setPendingParentPage(null);
    setPinModalOpen(false);
    onNavigateDashboard();
  }, [onNavigateDashboard]);

  const verifyEmail = useCallback(async (verificationToken: string) => {
    const res = await apiJson<{
      parent: AuthParent;
      children: AuthChildProfile[];
    }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: verificationToken }),
    });
    setParent(res.parent);
    setChildrenProfiles(res.children);
    setPendingVerificationToken(null);
  }, []);

  const resendVerification = useCallback(async () => {
    if (!token) return {};
    const res = await apiJson<{
      verificationPreviewToken?: string;
      emailDelivery?: EmailDeliveryMeta;
      message?: string;
    }>('/api/auth/resend-verification', { method: 'POST', token });
    setPendingVerificationToken(res.verificationPreviewToken || null);
    return {
      verificationPreviewToken: res.verificationPreviewToken,
      emailDelivery: res.emailDelivery,
      message: res.message,
    };
  }, [token]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      let sessionId: string | undefined;
      try {
        sessionId = sessionStorage.getItem('pikko_session_id') || undefined;
      } catch {
        sessionId = undefined;
      }
      const res = await apiJson<{
        token: string;
        parent: AuthParent;
        children: AuthChildProfile[];
        resolvedIllustrations?: RieIllustration[];
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, sessionId }),
      });

      if (res.resolvedIllustrations) {
        registerDynamicIllustrations(res.resolvedIllustrations);
      }
      setToken(res.token);
      setParent(res.parent);
      setParentUnlockToken(null); // Child activity first; parent area stays PIN-locked
      setRegistrationOnboardingPending(false);
      setChildrenProfiles(res.children);
      setActiveChildId(res.children[0]?.id || null);
      const multiple = res.children.length > 1;
      setNeedsChildSelection(multiple);
      setIsDeviceShortcutSession(false);
      setDeviceWelcomeMessage(null);
      setRegisteredDeviceInfo(null);
      setSignInModalOpen(false);
      onNavigateDashboard();
      return { multipleChildren: multiple };
    },
    [onNavigateDashboard]
  );

  const refreshAccount = useCallback(async () => {
    if (!token || isDeviceShortcutSession) return;
    try {
      const res = await apiJson<{
        parent: AuthParent;
        children: AuthChildProfile[];
        resolvedIllustrations?: RieIllustration[];
      }>('/api/auth/me', { token });
      if (res.resolvedIllustrations) {
        registerDynamicIllustrations(res.resolvedIllustrations);
      }
      setParent(res.parent);
      setChildrenProfiles(res.children);
    } catch {
      // ignore transient error
    }
  }, [token, isDeviceShortcutSession]);

  const signOut = useCallback(() => {
    const activeToken = token;
    const activePinToken = parentUnlockToken;
    const isShortcut = isDeviceShortcutSession;
    if (activeToken && !isShortcut) {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${activeToken}`,
      };
      if (activePinToken) {
        headers['X-Parent-Pin-Token'] = activePinToken;
      }
      fetch('/api/auth/logout', {
        method: 'POST',
        headers,
      }).catch(() => {
        // Ignore network errors while completing local sign-out
      });
    }
    setToken(null);
    setParent(null);
    setParentUnlockToken(null);
    setRegistrationOnboardingPending(false);
    setPendingParentPage(null);
    setPinModalOpen(false);
    setPinResetNotice(null);
    setChildrenProfiles([]);
    setActiveChildId(null);
    setNeedsChildSelection(false);
    setPendingVerificationToken(null);
    setChildAvatarUrls({});
    setDailyAllocation(null);
    setSavedArtworks([]);
    setIsDeviceShortcutSession(false);
    setDeviceWelcomeMessage(null);
    setRegisteredDeviceInfo(null);
    onNavigateHome();
  }, [token, parentUnlockToken, isDeviceShortcutSession, onNavigateHome]);

  const selectChild = useCallback((childId: string) => {
    setActiveChildId(childId);
    setNeedsChildSelection(false);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    return apiJson<{
      message: string;
      resetPreviewToken?: string;
      emailDelivery?: EmailDeliveryMeta;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }, []);

  const verifyPasswordResetToken = useCallback(async (resetToken: string) => {
    return apiJson<{ valid: boolean; maskedEmail: string }>(
      `/api/auth/verify-password-reset-token?token=${encodeURIComponent(resetToken)}`
    );
  }, []);

  const resetPassword = useCallback(async (resetToken: string, newPassword: string) => {
    const res = await apiJson<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: resetToken, newPassword }),
    });
    return res.message;
  }, []);

  const handlePinRequiredError = useCallback((err: unknown) => {
    if (
      err instanceof Error &&
      'code' in err &&
      (err as { code?: string }).code === 'PARENT_PIN_REQUIRED'
    ) {
      setParentUnlockToken(null);
      setPinModalOpen(true);
    }
    throw err;
  }, []);

  const updateSubscription = useCallback(
    async (plan: SubscriptionPlanId) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<{ parent: AuthParent; message: string }>(
          '/api/account/subscription',
          {
            method: 'POST',
            token,
            parentPinToken: parentUnlockToken,
            body: JSON.stringify({ subscriptionPlan: plan }),
          }
        );
        setParent(res.parent);
        return res.message;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const updateChildProfile = useCallback(
    async (patch: {
      childId: string;
      childName?: string;
      ageGroup?: ChildAgeGroup;
      childPictureDataUrl?: string;
      removePicture?: boolean;
    }) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<{
          child: AuthChildProfile;
          dailyAllocation?: DailyAllocationState;
          resolvedIllustrations?: RieIllustration[];
        }>('/api/account/child-profile', {
          method: 'POST',
          token,
          parentPinToken: parentUnlockToken,
          body: JSON.stringify(patch),
        });
        if (res.resolvedIllustrations) {
          registerDynamicIllustrations(res.resolvedIllustrations);
        }
        setChildrenProfiles((prev) =>
          prev.map((c) => (c.id === res.child.id ? res.child : c))
        );
        if (res.dailyAllocation) {
          setDailyAllocation(res.dailyAllocation);
        }
      } catch (err) {
        handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const updateChildPreferences = useCallback(
    async (patch: {
      childId: string;
      favoriteCategories: RieCategoryId[];
      timezone?: string;
    }) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<{
          parent: AuthParent;
          child: AuthChildProfile;
          dailyAllocation: DailyAllocationState;
          resolvedIllustrations?: RieIllustration[];
          message: string;
        }>('/api/account/child-preferences', {
          method: 'PUT',
          token,
          parentPinToken: parentUnlockToken,
          body: JSON.stringify(patch),
        });
        if (res.resolvedIllustrations) {
          registerDynamicIllustrations(res.resolvedIllustrations);
        }
        setParent(res.parent);
        setChildrenProfiles((prev) =>
          prev.map((c) => (c.id === res.child.id ? res.child : c))
        );
        setDailyAllocation(res.dailyAllocation);
        return res.message;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const saveChildPalette = useCallback(
    async (childId: string, customColors: string[]) => {
      if (!token) return;
      const res = await apiJson<{ child: AuthChildProfile }>(
        '/api/account/child-palette',
        {
          method: 'PUT',
          token,
          body: JSON.stringify({ childId, customColors }),
        }
      );
      setChildrenProfiles((prev) =>
        prev.map((c) => (c.id === res.child.id ? res.child : c))
      );
    },
    [token]
  );

  const updateChildMusicPreferences = useCallback(
    async (patch: { childId: string; muted?: boolean; paused?: boolean }) => {
      if (!token) return;
      const res = await apiJson<{ child: AuthChildProfile }>(
        '/api/account/child-music-preferences',
        {
          method: 'PUT',
          token,
          body: JSON.stringify(patch),
        }
      );
      setChildrenProfiles((prev) =>
        prev.map((c) => (c.id === res.child.id ? res.child : c))
      );
    },
    [token]
  );

  const saveChildArtwork = useCallback(
    async (payload: {
      childId: string;
      title: string;
      imageId: string;
      categoryId: RieCategoryId;
      variantSeed: number;
      actions: CanvasAction[];
      artworkId?: string;
    }) => {
      if (!token) throw new Error('Please sign in to save to your child gallery.');
      const res = await apiJson<{
        artwork: SavedArtworkRecord;
        dailyAllowance?: number | null;
        dailyUsedCount?: number;
        dailyRemainingCount?: number | null;
      }>('/api/artwork/saved', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      setSavedArtworks((prev) => {
        const without = prev.filter((a) => a.id !== res.artwork.id);
        return [res.artwork, ...without];
      });
      if (res.dailyAllowance !== undefined) setDailyAllowance(res.dailyAllowance);
      if (typeof res.dailyUsedCount === 'number') setDailyUsedCount(res.dailyUsedCount);
      if (res.dailyRemainingCount !== undefined) setDailyRemainingCount(res.dailyRemainingCount);
      return res.artwork;
    },
    [token]
  );

  const deleteSavedArtwork = useCallback(
    async (artworkId: string) => {
      if (!token) return;
      await apiJson<{ ok: boolean }>(`/api/artwork/saved/${encodeURIComponent(artworkId)}`, {
        method: 'DELETE',
        token,
      });
      setSavedArtworks((prev) => prev.filter((a) => a.id !== artworkId));
    },
    [token]
  );

  const shareArtworkToParent = useCallback(
    async (payload: {
      childId: string;
      title: string;
      imageId: string;
      categoryId: RieCategoryId;
      variantSeed: number;
      actions: CanvasAction[];
    }) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiJson<{ sharedId: string; message: string }>(
        '/api/artwork/share-to-parent',
        {
          method: 'POST',
          token,
          body: JSON.stringify(payload),
        }
      );
      return res.message;
    },
    [token]
  );

  const fetchParentSharedArtworks = useCallback(async () => {
    if (!token) return [];
    try {
      const res = await apiJson<{
        sharedArtworks: SharedArtworkInboxItem[];
        resolvedIllustrations?: RieIllustration[];
      }>('/api/artwork/parent-shared', {
        method: 'GET',
        token,
        parentPinToken: parentUnlockToken,
      });
      if (res.resolvedIllustrations) {
        registerDynamicIllustrations(res.resolvedIllustrations);
      }
      return res.sharedArtworks;
    } catch (err) {
      return handlePinRequiredError(err);
    }
  }, [token, parentUnlockToken, handlePinRequiredError]);

  const createExternalShareLink = useCallback(
    async (payload: { sharedId?: string; savedArtworkId?: string }) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        return await apiJson<{
          shareToken: string;
          safeTitle: string;
          categoryLabel: string;
        }>('/api/artwork/parent-share-link', {
          method: 'POST',
          token,
          parentPinToken: parentUnlockToken,
          body: JSON.stringify(payload),
        });
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const fetchCategoryGallery = useCallback(
    async (categoryId: RieCategoryId, seed = 0, avoidIds: string[] = []) => {
      if (!token) throw new Error('Please sign in first.');
      const avoidQuery = avoidIds.length > 0 ? `&avoid=${encodeURIComponent(avoidIds.join(','))}` : '';
      const childQuery = activeChild?.id ? `&childId=${encodeURIComponent(activeChild.id)}` : '';
      const res = await apiJson<{ categoryId: RieCategoryId; items: RieIllustration[] }>(
        `/api/illustrations/gallery?categoryId=${encodeURIComponent(categoryId)}&seed=${encodeURIComponent(
          String(seed)
        )}${childQuery}${avoidQuery}`,
        { token }
      );
      registerDynamicIllustrations(res.items);
      return res.items;
    },
    [token, activeChild?.id]
  );

  const navigateCategoryGallery = useCallback(
    async (payload: {
      categoryId: RieCategoryId;
      currentImageId: string;
      direction: 'next' | 'prev';
      seed?: number;
      recentIds?: string[];
    }) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiJson<{ illustration: RieIllustration; index: number; total: number }>(
        '/api/illustrations/navigate',
        {
          method: 'POST',
          token,
          body: JSON.stringify({ ...payload, childId: activeChild?.id }),
        }
      );
      registerDynamicIllustrations([res.illustration]);
      return res;
    },
    [token, activeChild?.id]
  );

  const generateAiIllustration = useCallback(
    async (payload: {
      categoryId: RieCategoryId;
      customThemePrompt?: string;
      recentIds?: string[];
    }) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await apiJson<{
        illustration: RieIllustration;
        parent?: AuthParent;
        message: string;
      }>('/api/ai/generate-illustration', {
        method: 'POST',
        token,
        body: JSON.stringify({ ...payload, childId: activeChild?.id }),
      });
      registerDynamicIllustrations([res.illustration]);
      if (res.parent) {
        setParent(res.parent);
      }
      return {
        illustration: res.illustration,
        parent: res.parent || parent!,
        message: res.message,
      };
    },
    [token, activeChild?.id, parent]
  );

  const consumeAiBookCredit = useCallback(async () => {
    if (!token) throw new Error('Please sign in first.');
    const res = await apiJson<{
      variantSeed: number;
      parent: AuthParent;
      message: string;
    }>('/api/ai/generate-book-page', {
      method: 'POST',
      token,
      body: JSON.stringify({}),
    });
    setParent(res.parent);
    return res;
  }, [token]);

  const fetchRegisteredDevices = useCallback(async () => {
    if (!token) throw new Error('Please sign in first.');
    try {
      const res = await apiJson<DevicesOverviewResponse>('/api/devices', {
        method: 'GET',
        token,
        parentPinToken: parentUnlockToken,
      });
      if (res.parent) setParent(res.parent);
      return res;
    } catch (err) {
      return handlePinRequiredError(err);
    }
  }, [token, parentUnlockToken, handlePinRequiredError]);

  const registerCurrentDevice = useCallback(
    async (payload: {
      deviceName: string;
      deviceType: DeviceTypeOption;
      childId: string;
      replaceDeviceId?: string;
    }) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<
          DevicesOverviewResponse & { device: RegisteredDeviceRecord; message: string }
        >('/api/devices/register', {
          method: 'POST',
          token,
          parentPinToken: parentUnlockToken,
          body: JSON.stringify(payload),
        });
        if (res.parent) setParent(res.parent);
        return res;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const renameRegisteredDevice = useCallback(
    async (
      deviceId: string,
      patch: { deviceName?: string; deviceType?: DeviceTypeOption; childId?: string; keepDevice?: boolean }
    ) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<DevicesOverviewResponse & { message: string }>(
          `/api/devices/${encodeURIComponent(deviceId)}`,
          {
            method: 'PATCH',
            token,
            parentPinToken: parentUnlockToken,
            body: JSON.stringify(patch),
          }
        );
        if (res.parent) setParent(res.parent);
        return res;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const signOutRegisteredDevice = useCallback(
    async (deviceId: string) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<DevicesOverviewResponse & { message: string }>(
          `/api/devices/${encodeURIComponent(deviceId)}/sign-out`,
          {
            method: 'POST',
            token,
            parentPinToken: parentUnlockToken,
            body: JSON.stringify({}),
          }
        );
        if (res.parent) setParent(res.parent);
        return res;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const removeRegisteredDevice = useCallback(
    async (deviceId: string) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const res = await apiJson<DevicesOverviewResponse & { message: string }>(
          `/api/devices/${encodeURIComponent(deviceId)}`,
          {
            method: 'DELETE',
            token,
            parentPinToken: parentUnlockToken,
          }
        );
        if (res.parent) setParent(res.parent);
        return res;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const fetchChildActivity = useCallback(
    async (childId?: string) => {
      if (!token) throw new Error('Please sign in first.');
      try {
        const query = childId ? `?childId=${encodeURIComponent(childId)}` : '';
        const res = await apiJson<ChildActivityResponse>(`/api/account/child-activity${query}`, {
          method: 'GET',
          token,
          parentPinToken: parentUnlockToken,
        });
        if (res.resolvedIllustrations) {
          registerDynamicIllustrations(res.resolvedIllustrations);
        }
        return res;
      } catch (err) {
        return handlePinRequiredError(err);
      }
    },
    [token, parentUnlockToken, handlePinRequiredError]
  );

  const downloadDesktopShortcutFile = useCallback(async () => {
    if (!token) throw new Error('Please sign in first.');
    let content = '';
    const liveOrigin =
      typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    const fallbackTargetUrl = liveOrigin ? `${liveOrigin}/app` : '/app';

    try {
      const res = await fetch('/api/devices/shortcut-file', {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'pikko-app',
          ...(parentUnlockToken ? { 'X-Parent-Pin-Token': parentUnlockToken } : {}),
        },
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
        const err = new Error(errData.error || 'Could not generate desktop shortcut.') as Error & {
          code?: string;
        };
        err.code = errData.code;
        if (err.code === 'PARENT_PIN_REQUIRED') {
          return handlePinRequiredError(err);
        }
        throw err;
      }
      content = await res.text();
    } catch (err) {
      if (
        err instanceof Error &&
        'code' in err &&
        (err as { code?: string }).code === 'PARENT_PIN_REQUIRED'
      ) {
        throw err;
      }
      if (!liveOrigin) throw err;
      content = [
        '[InternetShortcut]',
        `URL=${liveOrigin}/app`,
        'IconIndex=0',
        `IconFile=${liveOrigin}/favicon.ico`,
        '',
      ].join('\r\n');
    }

    const filename = 'My PIKKO.url';
    if (typeof document !== 'undefined') {
      const blob = new Blob([content], { type: 'application/internet-shortcut;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    }

    const urlMatch = content.match(/^URL=(.+)$/m);
    return {
      filename,
      content,
      targetUrl: (urlMatch?.[1] || fallbackTargetUrl).trim(),
    };
  }, [token, parentUnlockToken, handlePinRequiredError]);

  const signOutDeviceShortcut = useCallback(async () => {
    try {
      await apiJson<{ ok: boolean }>('/api/device-shortcut/sign-out', {
        method: 'POST',
        body: JSON.stringify({}),
      });
    } catch {
      // clear client state cleanly even if cookie was already absent
    }
    signOut();
  }, [signOut]);

  const launchPlaygroundTarget = useCallback(
    (target: Omit<PlaygroundLaunchTarget, 'nonce'>) => {
      setPlaygroundLaunchTarget({ ...target, nonce: Date.now() });
      onNavigatePage('playground');
    },
    [onNavigatePage]
  );

  const value: AuthContextValue = {
    token,
    parent,
    childrenProfiles,
    activeChild,
    activeChildAvatarUrl,
    childAvatarUrls,
    needsChildSelection,
    pendingVerificationToken,
    parentUnlockToken,
    parentUnlocked,
    registrationOnboardingPending,
    pinModalOpen,
    pendingParentPage,
    signInModalOpen,
    createAccountModalOpen,
    preselectedRegistrationPlan,
    dailyAllocation,
    dailyAllowance,
    dailyUsedCount,
    dailyRemainingCount,
    savedArtworks,
    playgroundLaunchTarget,
    pinResetNotice,
    isDeviceShortcutSession,
    deviceShortcutBooting,
    deviceWelcomeMessage,
    registeredDeviceInfo,
    openSignInModal: () => setSignInModalOpen(true),
    closeSignInModal: () => setSignInModalOpen(false),
    openCreateAccountModal: (plan?: SubscriptionPlanId) => {
      if (plan === 'free' || plan === 'basic' || plan === 'creative-plus') {
        setPreselectedRegistrationPlan(plan);
      }
      setCreateAccountModalOpen(true);
    },
    closeCreateAccountModal: () => setCreateAccountModalOpen(false),
    setPreselectedRegistrationPlan,
    requestParentAccess,
    closePinModal: () => {
      setPinModalOpen(false);
      setPendingParentPage(null);
    },
    clearPendingParentPage: () => setPendingParentPage(null),
    clearPinResetNotice: () => setPinResetNotice(null),
    notifyPinResetSuccessAndPromptPin,
    lockParentMode,
    finishRegistrationOnboarding,
    register,
    verifyParentPin,
    setupLegacyPin,
    changeParentPin,
    requestPinRecovery,
    verifyPinResetToken,
    resetPinWithToken,
    verifyEmail,
    resendVerification,
    signIn,
    refreshAccount,
    signOut,
    selectChild,
    requestPasswordReset,
    verifyPasswordResetToken,
    resetPassword,
    updateSubscription,
    recordDailyImageUsage,
    updateChildProfile,
    updateChildPreferences,
    updateChildMusicPreferences,
    saveChildPalette,
    refreshDailyAllocation,
    refreshSavedArtworks,
    fetchCategoryGallery,
    navigateCategoryGallery,
    generateAiIllustration,
    consumeAiBookCredit,
    saveChildArtwork,
    deleteSavedArtwork,
    shareArtworkToParent,
    fetchParentSharedArtworks,
    createExternalShareLink,
    fetchRegisteredDevices,
    registerCurrentDevice,
    renameRegisteredDevice,
    signOutRegisteredDevice,
    removeRegisteredDevice,
    fetchChildActivity,
    downloadDesktopShortcutFile,
    signOutDeviceShortcut,
    launchPlaygroundTarget,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
