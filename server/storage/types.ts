import type {
  DailyAllocationItem,
  RieCategoryId,
} from '../../src/data/rieEngine.ts';
import type {
  BrowserCategory,
  DeviceCategory,
  FailedSignInEventRecord,
  PageViewEventRecord,
  PikkoAnalyticsData,
  ReferrerSource,
  RegistrationEventRecord,
  SignInEventRecord,
  VisitorSessionRecord,
} from '../analyticsStore.ts';
import type {
  CategoryFactorySetting,
  FactoryMetrics,
  FactoryRuntimeConfig,
  LibraryIllustrationRecord,
  PikkoLibraryData,
} from '../illustrationFactory.ts';

export type SubscriptionPlanId = 'free' | 'basic' | 'creative-plus';
export type SubscriptionStatus = 'active' | 'awaiting-payment';
export type ChildAgeGroup = '3-4' | '5-6' | '7-8' | '9-10' | '11+';
export type DeviceTypeOption = 'Desktop' | 'Laptop' | 'Other';
export type RegisteredDeviceStatus = 'active' | 'revoked' | 'selection-required';

export interface StoredCanvasAction {
  id: string;
  type: 'fill' | 'stroke';
  tool?: 'crayon' | 'paintbrush' | 'eraser';
  regionId: string;
  color: string;
  size?: number;
  points?: { x: number; y: number }[];
}

export interface StoredParent {
  id: string;
  parentName: string;
  email: string;
  passwordHash: string;
  parentPinHash?: string;
  pinConfirmed?: boolean;
  pinFailedAttempts?: number;
  pinLockedUntil?: number;
  pinResetTokenHash?: string;
  pinResetExpiresAt?: number;
  pinResetRequestTimestamps?: number[];
  usedPinResetTokenHashes?: string[];
  lastPinChangedNotificationAt?: string;
  timezone?: string;
  emailVerified: boolean;
  verificationTokenHash?: string;
  verificationExpiresAt?: number;
  resetTokenHash?: string;
  resetExpiresAt?: number;
  parentConsentAcceptedAt: string;
  subscriptionPlan: SubscriptionPlanId;
  selectedPlan?: SubscriptionPlanId;
  subscriptionStatus?: SubscriptionStatus;
  creditsUsedThisMonth: number;
  creditsResetDate: string;
  isTestAccount?: boolean;
  accountStatus?: 'active' | 'suspended' | 'deleted';
  sessionVersion?: number;
  passwordResetRequestTimestamps?: number[];
  lastLoginAt?: string;
  countryCode?: string;
  countryName?: string;
  createdAt: string;
}

export interface StoredDailyAllocation {
  dateKey: string;
  timezone: string;
  items: DailyAllocationItem[];
  accessedImageIds?: string[];
}

export interface StoredChildProfile {
  id: string;
  parentId: string;
  childName: string;
  ageGroup: ChildAgeGroup;
  pictureFile?: string;
  pictureMime?: string;
  customColors: string[];
  interests: string[];
  favoriteCategories?: RieCategoryId[];
  musicPreferences?: {
    muted: boolean;
    paused: boolean;
  };
  dailyAllocation?: StoredDailyAllocation;
  recentDailyImageIds?: string[];
  createdAt: string;
}

export interface StoredSavedArtwork {
  id: string;
  parentId: string;
  childId: string;
  title: string;
  imageId: string;
  categoryId: RieCategoryId;
  variantSeed: number;
  actions: StoredCanvasAction[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredSharedArtwork {
  id: string;
  parentId: string;
  childId: string;
  title: string;
  imageId: string;
  categoryId: RieCategoryId;
  categoryLabel: string;
  variantSeed: number;
  actions: StoredCanvasAction[];
  shareToken: string;
  externalShareEnabled: boolean;
  createdAt: string;
}

export interface StoredRegisteredDevice {
  id: string;
  parentId: string;
  childId: string;
  installIdHash: string;
  deviceName: string;
  deviceType: DeviceTypeOption;
  registeredAt: string;
  lastUsedAt: string;
  status: RegisteredDeviceStatus;
  revokedAt?: string;
  sessionVersion: number;
  sessionTokenHash: string;
  sessionExpiresAt: number;
}

export interface StoredAdminConfig {
  passcodeHash: string;
  claimedAt: string;
}

export interface PikkoStoreData {
  parents: StoredParent[];
  children: StoredChildProfile[];
  savedArtworks: StoredSavedArtwork[];
  sharedArtworks: StoredSharedArtwork[];
  registeredDevices: StoredRegisteredDevice[];
  adminConfig?: StoredAdminConfig;
}

export interface PgQueryResultRow {
  [column: string]: unknown;
}

export interface PgQueryResult<R extends PgQueryResultRow = PgQueryResultRow> {
  rows: R[];
  rowCount: number | null;
}

export interface PgClientLike {
  query<R extends PgQueryResultRow = PgQueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<PgQueryResult<R>>;
  release(): void;
}

export interface PgPoolLike {
  query<R extends PgQueryResultRow = PgQueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<PgQueryResult<R>>;
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

export class StorageUnavailableError extends Error {
  public readonly code: string;

  constructor(message = 'Service database storage is temporarily unavailable.', code = 'STORAGE_UNAVAILABLE') {
    super(message);
    this.name = 'StorageUnavailableError';
    this.code = code;
  }
}

export class ObjectStorageUnavailableError extends Error {
  public readonly code: string;

  constructor(message = 'Private object storage is temporarily unavailable.', code = 'OBJECT_STORAGE_UNAVAILABLE') {
    super(message);
    this.name = 'ObjectStorageUnavailableError';
    this.code = code;
  }
}

export interface RateLimitConsumeResult {
  allowed: boolean;
  retryAfterSeconds: number;
  attemptCount: number;
}

export interface PikkoStorageAdapter {
  getMode(): 'json' | 'postgres';
  init(): Promise<void>;
  ping(): Promise<boolean>;
  close(): Promise<void>;

  // Auth, revocations & persistent rate limiting
  isTokenRevoked(jti: string): Promise<boolean>;
  revokeToken(jti: string, expiresAt: number): Promise<void>;
  isRateLimited(bucketKey: string, maxAttempts: number): Promise<RateLimitConsumeResult>;
  consumeRateLimit(bucketKey: string, maxAttempts: number, windowMs: number): Promise<RateLimitConsumeResult>;
  clearRateLimit(bucketKey: string): Promise<void>;

  // Core account & family queries/mutations
  readStoreSnapshot(): Promise<PikkoStoreData>;
  getParentById(parentId: string): Promise<StoredParent | null>;
  getParentByEmail(email: string): Promise<StoredParent | null>;
  getParentFamily(parentId: string): Promise<{
    parent: StoredParent;
    children: StoredChildProfile[];
    registeredDevices: StoredRegisteredDevice[];
  } | null>;
  getDeviceAuthRecord(parentId: string, childId: string, deviceId: string): Promise<{
    parent: StoredParent;
    child: StoredChildProfile;
    device: StoredRegisteredDevice;
  } | null>;
  registerFamily(params: {
    parent: StoredParent;
    child: StoredChildProfile;
  }): Promise<void>;
  saveParent(parent: StoredParent): Promise<void>;
  recordFailedPinAttempt(
    parentId: string,
    maxAttempts: number,
    lockoutMs: number
  ): Promise<{ locked: boolean; attempts: number; retryAfterSeconds: number }>;
  clearPinFailuresAndConfirm(parentId: string): Promise<StoredParent | null>;
  findParentByVerificationTokenHash(tokenHash: string, nowMs: number): Promise<StoredParent | null>;
  findParentByPasswordResetTokenHash(tokenHash: string, nowMs: number): Promise<StoredParent | null>;
  findParentByPinResetTokenHash(tokenHash: string, nowMs: number): Promise<StoredParent | null>;
  completePinResetWithToken(params: {
    parentId: string;
    tokenHash: string;
    newPinHash: string;
    changedAtIso: string;
  }): Promise<boolean>;

  // Child profiles, daily allocations & preferences
  getChildForParent(parentId: string, childId?: string): Promise<StoredChildProfile | null>;
  saveChildProfile(child: StoredChildProfile): Promise<void>;
  saveChildDailyAllocation(params: {
    parentId: string;
    childId: string;
    dailyAllocation: StoredDailyAllocation;
    recentDailyImageIds: string[];
  }): Promise<void>;

  // Artworks & Shares (enforcing parent_id + child_id ownership)
  listSavedArtworks(parentId: string, childId: string): Promise<StoredSavedArtwork[]>;
  upsertSavedArtwork(artwork: StoredSavedArtwork, rollingCap?: number): Promise<StoredSavedArtwork>;
  deleteSavedArtwork(parentId: string, artworkId: string, scopedChildId?: string): Promise<boolean>;

  listSharedArtworks(parentId: string): Promise<StoredSharedArtwork[]>;
  listChildSharedArtworks(parentId: string, childId: string): Promise<StoredSharedArtwork[]>;
  createSharedArtwork(shared: StoredSharedArtwork): Promise<StoredSharedArtwork>;
  enableExternalShareLink(params: {
    parentId: string;
    sharedId?: string;
    savedArtworkId?: string;
    newSharedRecordFactory: (saved: StoredSavedArtwork) => StoredSharedArtwork;
  }): Promise<StoredSharedArtwork | null>;
  getPublicSharedArtwork(shareToken: string): Promise<StoredSharedArtwork | null>;

  // Registered devices & shortcuts
  listRegisteredDevices(parentId: string): Promise<StoredRegisteredDevice[]>;
  saveRegisteredDevices(devices: StoredRegisteredDevice[]): Promise<void>;
  touchDeviceSession(params: {
    deviceId: string;
    parentId: string;
    childId: string;
    lastUsedAt: string;
    sessionExpiresAt: number;
  }): Promise<void>;

  // Admin & Maintenance
  getAdminConfig(): Promise<StoredAdminConfig | null>;
  claimAdminConfig(config: StoredAdminConfig): Promise<boolean>;
  deleteTestAccount(parentId: string): Promise<void>;

  // Analytics
  readAnalyticsSnapshot(): Promise<PikkoAnalyticsData>;
  recordVisitorPageView(params: {
    visitorId: string;
    sessionId: string;
    page: string;
    consentGranted: boolean;
    countryCode: string;
    countryName: string;
    deviceCategory: DeviceCategory;
    browserCategory: BrowserCategory;
    referrerSource: ReferrerSource;
    nowIso: string;
    dayKey: string;
    pageViewEvent: PageViewEventRecord;
  }): Promise<void>;
  recordRegistrationEvent(event: RegistrationEventRecord): Promise<void>;
  recordSignInEvent(event: SignInEventRecord): Promise<void>;
  recordFailedSignInEvent(event: FailedSignInEventRecord): Promise<void>;

  // Library / Illustration Factory
  readLibraryData(): Promise<PikkoLibraryData>;
  writeLibraryData(data: PikkoLibraryData): Promise<void>;
  getLibraryMeta(): Promise<{
    categorySettings: Record<RieCategoryId, CategoryFactorySetting>;
    factoryConfig: FactoryRuntimeConfig;
    metrics: FactoryMetrics;
    nextScheduledTopUpAt: number;
  } | null>;
  setNextScheduledTopUpAt(timestampMs: number): Promise<void>;
}

export type LibrarySnapshotRow = LibraryIllustrationRecord;
export type VisitorSessionRow = VisitorSessionRecord;
