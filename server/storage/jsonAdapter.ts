import fs from 'node:fs';
import path from 'node:path';
import {
  readAnalyticsStore,
  writeAnalyticsStore,
} from '../analyticsStore.ts';
import type {
  BrowserCategory,
  DeviceCategory,
  FailedSignInEventRecord,
  PageViewEventRecord,
  PikkoAnalyticsData,
  ReferrerSource,
  RegistrationEventRecord,
  SignInEventRecord,
} from '../analyticsStore.ts';
import {
  readLibraryStore,
  writeLibraryStore,
} from '../illustrationFactory.ts';
import type {
  CategoryFactorySetting,
  FactoryMetrics,
  FactoryRuntimeConfig,
  PikkoLibraryData,
} from '../illustrationFactory.ts';
import type { RieCategoryId } from '../../src/data/rieEngine.ts';
import type {
  PikkoStorageAdapter,
  PikkoStoreData,
  RateLimitConsumeResult,
  StoredAdminConfig,
  StoredChildProfile,
  StoredDailyAllocation,
  StoredParent,
  StoredRegisteredDevice,
  StoredSavedArtwork,
  StoredSharedArtwork,
} from './types.ts';

export class JsonStorageAdapter implements PikkoStorageAdapter {
  private readonly dataDir: string;
  private readonly revokedTokens = new Map<string, number>();
  private readonly rateBuckets = new Map<string, { count: number; resetAt: number }>();
  private nextScheduledTopUpAt = 0;

  constructor(dataDir: string) {
    this.dataDir = path.resolve(dataDir);
  }

  getMode(): 'json' | 'postgres' {
    return 'json';
  }

  private getUploadsDir(): string {
    return path.resolve(this.dataDir, 'private-uploads');
  }

  private getStorePath(): string {
    return path.resolve(this.dataDir, 'pikko-store.json');
  }

  private ensureDirs(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    const uploads = this.getUploadsDir();
    if (!fs.existsSync(uploads)) {
      fs.mkdirSync(uploads, { recursive: true });
    }
  }

  private readRawStore(): PikkoStoreData {
    this.ensureDirs();
    const storePath = this.getStorePath();
    if (!fs.existsSync(storePath)) {
      const empty: PikkoStoreData = {
        parents: [],
        children: [],
        savedArtworks: [],
        sharedArtworks: [],
        registeredDevices: [],
      };
      fs.writeFileSync(storePath, JSON.stringify(empty, null, 2), 'utf8');
      return empty;
    }
    try {
      const raw = fs.readFileSync(storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PikkoStoreData>;
      return {
        parents: Array.isArray(parsed.parents) ? parsed.parents : [],
        children: Array.isArray(parsed.children) ? parsed.children : [],
        savedArtworks: Array.isArray(parsed.savedArtworks) ? parsed.savedArtworks : [],
        sharedArtworks: Array.isArray(parsed.sharedArtworks) ? parsed.sharedArtworks : [],
        registeredDevices: Array.isArray(parsed.registeredDevices) ? parsed.registeredDevices : [],
        adminConfig:
          parsed.adminConfig && typeof parsed.adminConfig.passcodeHash === 'string'
            ? parsed.adminConfig
            : undefined,
      };
    } catch {
      return {
        parents: [],
        children: [],
        savedArtworks: [],
        sharedArtworks: [],
        registeredDevices: [],
      };
    }
  }

  private writeRawStore(data: PikkoStoreData): void {
    this.ensureDirs();
    const storePath = this.getStorePath();
    const tmpPath = `${storePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, storePath);
  }

  async init(): Promise<void> {
    this.ensureDirs();
    this.readRawStore();
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    // No external pool to close
  }

  async isTokenRevoked(jti: string): Promise<boolean> {
    if (!jti) return false;
    const exp = this.revokedTokens.get(jti);
    if (exp === undefined) return false;
    if (exp <= Date.now()) {
      this.revokedTokens.delete(jti);
      return false;
    }
    return true;
  }

  async revokeToken(jti: string, expiresAt: number): Promise<void> {
    if (!jti) return;
    if (this.revokedTokens.size >= 256) {
      const now = Date.now();
      for (const [k, exp] of this.revokedTokens.entries()) {
        if (exp <= now) this.revokedTokens.delete(k);
      }
    }
    this.revokedTokens.set(jti, expiresAt);
  }

  async isRateLimited(bucketKey: string, maxAttempts: number): Promise<RateLimitConsumeResult> {
    const now = Date.now();
    const existing = this.rateBuckets.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      return { allowed: true, retryAfterSeconds: 0, attemptCount: existing ? 0 : 0 };
    }
    if (existing.count > maxAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        attemptCount: maxAttempts,
      };
    }
    return { allowed: true, retryAfterSeconds: 0, attemptCount: existing.count };
  }

  async consumeRateLimit(
    bucketKey: string,
    maxAttempts: number,
    windowMs: number
  ): Promise<RateLimitConsumeResult> {
    const now = Date.now();
    if (this.rateBuckets.size > 1000) {
      for (const [k, entry] of this.rateBuckets.entries()) {
        if (entry.resetAt <= now) this.rateBuckets.delete(k);
      }
    }
    const existing = this.rateBuckets.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      this.rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSeconds: 0, attemptCount: 1 };
    }
    if (existing.count >= maxAttempts) {
      existing.count = maxAttempts + 1;
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        attemptCount: maxAttempts,
      };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0, attemptCount: existing.count };
  }

  async clearRateLimit(bucketKey: string): Promise<void> {
    this.rateBuckets.delete(bucketKey);
  }

  async readStoreSnapshot(): Promise<PikkoStoreData> {
    return this.readRawStore();
  }

  async getParentById(parentId: string): Promise<StoredParent | null> {
    const store = this.readRawStore();
    return store.parents.find((p) => p.id === parentId) || null;
  }

  async getParentByEmail(email: string): Promise<StoredParent | null> {
    const clean = email.trim().toLowerCase();
    const store = this.readRawStore();
    return store.parents.find((p) => p.email.trim().toLowerCase() === clean) || null;
  }

  async getParentFamily(parentId: string): Promise<{
    parent: StoredParent;
    children: StoredChildProfile[];
    registeredDevices: StoredRegisteredDevice[];
  } | null> {
    const store = this.readRawStore();
    const parent = store.parents.find((p) => p.id === parentId);
    if (!parent) return null;
    return {
      parent,
      children: store.children.filter((c) => c.parentId === parentId),
      registeredDevices: store.registeredDevices.filter((d) => d.parentId === parentId),
    };
  }

  async getDeviceAuthRecord(
    parentId: string,
    childId: string,
    deviceId: string
  ): Promise<{
    parent: StoredParent;
    child: StoredChildProfile;
    device: StoredRegisteredDevice;
  } | null> {
    const store = this.readRawStore();
    const parent = store.parents.find((p) => p.id === parentId);
    const child = store.children.find((c) => c.id === childId && c.parentId === parentId);
    const device = store.registeredDevices.find(
      (d) => d.id === deviceId && d.parentId === parentId && d.childId === childId
    );
    if (!parent || !child || !device) return null;
    return { parent, child, device };
  }

  async registerFamily(params: {
    parent: StoredParent;
    child: StoredChildProfile;
  }): Promise<void> {
    const store = this.readRawStore();
    store.parents.push(params.parent);
    store.children.push(params.child);
    this.writeRawStore(store);
  }

  async saveParent(parent: StoredParent): Promise<void> {
    const store = this.readRawStore();
    const idx = store.parents.findIndex((p) => p.id === parent.id);
    if (idx >= 0) {
      store.parents[idx] = parent;
    } else {
      store.parents.push(parent);
    }
    this.writeRawStore(store);
  }

  async recordFailedPinAttempt(
    parentId: string,
    maxAttempts: number,
    lockoutMs: number
  ): Promise<{ locked: boolean; attempts: number; retryAfterSeconds: number }> {
    const store = this.readRawStore();
    const parent = store.parents.find((p) => p.id === parentId);
    if (!parent) {
      return { locked: false, attempts: 0, retryAfterSeconds: 0 };
    }
    const attempts = (parent.pinFailedAttempts || 0) + 1;
    if (attempts >= maxAttempts) {
      parent.pinFailedAttempts = 0;
      parent.pinLockedUntil = Date.now() + lockoutMs;
      this.writeRawStore(store);
      return {
        locked: true,
        attempts: 0,
        retryAfterSeconds: Math.ceil(lockoutMs / 1000),
      };
    }
    parent.pinFailedAttempts = attempts;
    this.writeRawStore(store);
    return { locked: false, attempts, retryAfterSeconds: 0 };
  }

  async clearPinFailuresAndConfirm(parentId: string): Promise<StoredParent | null> {
    const store = this.readRawStore();
    const parent = store.parents.find((p) => p.id === parentId);
    if (!parent) return null;
    parent.pinFailedAttempts = 0;
    delete parent.pinLockedUntil;
    parent.pinConfirmed = true;
    this.writeRawStore(store);
    return parent;
  }

  async findParentByVerificationTokenHash(
    tokenHash: string,
    nowMs: number
  ): Promise<StoredParent | null> {
    const store = this.readRawStore();
    return (
      store.parents.find(
        (p) =>
          p.verificationTokenHash === tokenHash &&
          typeof p.verificationExpiresAt === 'number' &&
          p.verificationExpiresAt > nowMs
      ) || null
    );
  }

  async findParentByPasswordResetTokenHash(
    tokenHash: string,
    nowMs: number
  ): Promise<StoredParent | null> {
    const store = this.readRawStore();
    return (
      store.parents.find(
        (p) =>
          p.resetTokenHash === tokenHash &&
          typeof p.resetExpiresAt === 'number' &&
          p.resetExpiresAt > nowMs &&
          (!p.accountStatus || p.accountStatus === 'active')
      ) || null
    );
  }

  async findParentByPinResetTokenHash(
    tokenHash: string,
    nowMs: number
  ): Promise<StoredParent | null> {
    const store = this.readRawStore();
    return (
      store.parents.find(
        (p) =>
          p.pinResetTokenHash === tokenHash &&
          typeof p.pinResetExpiresAt === 'number' &&
          p.pinResetExpiresAt > nowMs &&
          !(p.usedPinResetTokenHashes || []).includes(tokenHash)
      ) || null
    );
  }

  async completePinResetWithToken(params: {
    parentId: string;
    tokenHash: string;
    newPinHash: string;
    changedAtIso: string;
  }): Promise<boolean> {
    const store = this.readRawStore();
    const now = Date.now();
    const parent = store.parents.find(
      (p) =>
        p.id === params.parentId &&
        p.pinResetTokenHash === params.tokenHash &&
        typeof p.pinResetExpiresAt === 'number' &&
        p.pinResetExpiresAt > now &&
        !(p.usedPinResetTokenHashes || []).includes(params.tokenHash)
    );
    if (!parent) return false;
    parent.parentPinHash = params.newPinHash;
    parent.pinConfirmed = true;
    parent.pinFailedAttempts = 0;
    delete parent.pinLockedUntil;
    delete parent.pinResetTokenHash;
    delete parent.pinResetExpiresAt;
    parent.usedPinResetTokenHashes = [
      ...(parent.usedPinResetTokenHashes || []),
      params.tokenHash,
    ].slice(-20);
    parent.lastPinChangedNotificationAt = params.changedAtIso;
    this.writeRawStore(store);
    return true;
  }

  async getChildForParent(parentId: string, childId?: string): Promise<StoredChildProfile | null> {
    const store = this.readRawStore();
    return (
      store.children.find(
        (c) => c.parentId === parentId && (childId ? c.id === childId : true)
      ) || null
    );
  }

  async saveChildProfile(child: StoredChildProfile): Promise<void> {
    const store = this.readRawStore();
    const idx = store.children.findIndex(
      (c) => c.id === child.id && c.parentId === child.parentId
    );
    if (idx >= 0) {
      store.children[idx] = child;
    } else {
      store.children.push(child);
    }
    this.writeRawStore(store);
  }

  async saveChildDailyAllocation(params: {
    parentId: string;
    childId: string;
    dailyAllocation: StoredDailyAllocation;
    recentDailyImageIds: string[];
  }): Promise<void> {
    const store = this.readRawStore();
    const child = store.children.find(
      (c) => c.id === params.childId && c.parentId === params.parentId
    );
    if (!child) return;
    child.dailyAllocation = params.dailyAllocation;
    child.recentDailyImageIds = params.recentDailyImageIds;
    this.writeRawStore(store);
  }

  async listSavedArtworks(parentId: string, childId: string): Promise<StoredSavedArtwork[]> {
    const store = this.readRawStore();
    return store.savedArtworks
      .filter((a) => a.parentId === parentId && a.childId === childId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async upsertSavedArtwork(
    artwork: StoredSavedArtwork,
    rollingCap = 100
  ): Promise<StoredSavedArtwork> {
    const store = this.readRawStore();
    const existing = store.savedArtworks.find(
      (a) => a.id === artwork.id && a.parentId === artwork.parentId && a.childId === artwork.childId
    );
    if (existing) {
      existing.title = artwork.title;
      existing.actions = artwork.actions;
      existing.updatedAt = artwork.updatedAt;
      this.writeRawStore(store);
      return existing;
    }
    store.savedArtworks.unshift(artwork);
    const childArtworks = store.savedArtworks.filter((a) => a.childId === artwork.childId);
    if (childArtworks.length > rollingCap) {
      const overflowIds = new Set(childArtworks.slice(rollingCap).map((a) => a.id));
      store.savedArtworks = store.savedArtworks.filter((a) => !overflowIds.has(a.id));
    }
    this.writeRawStore(store);
    return artwork;
  }

  async deleteSavedArtwork(
    parentId: string,
    artworkId: string,
    scopedChildId?: string
  ): Promise<boolean> {
    const store = this.readRawStore();
    const before = store.savedArtworks.length;
    store.savedArtworks = store.savedArtworks.filter((a) => {
      if (a.id !== artworkId || a.parentId !== parentId) return true;
      if (scopedChildId && a.childId !== scopedChildId) return true;
      return false;
    });
    if (store.savedArtworks.length === before) return false;
    this.writeRawStore(store);
    return true;
  }

  async listSharedArtworks(parentId: string): Promise<StoredSharedArtwork[]> {
    const store = this.readRawStore();
    return store.sharedArtworks
      .filter((s) => s.parentId === parentId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listChildSharedArtworks(
    parentId: string,
    childId: string
  ): Promise<StoredSharedArtwork[]> {
    const store = this.readRawStore();
    return store.sharedArtworks
      .filter((s) => s.parentId === parentId && s.childId === childId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createSharedArtwork(shared: StoredSharedArtwork): Promise<StoredSharedArtwork> {
    const store = this.readRawStore();
    store.sharedArtworks.unshift(shared);
    this.writeRawStore(store);
    return shared;
  }

  async enableExternalShareLink(params: {
    parentId: string;
    sharedId?: string;
    savedArtworkId?: string;
    newSharedRecordFactory: (saved: StoredSavedArtwork) => StoredSharedArtwork;
  }): Promise<StoredSharedArtwork | null> {
    const store = this.readRawStore();
    let target = params.sharedId
      ? store.sharedArtworks.find(
          (s) => s.id === params.sharedId && s.parentId === params.parentId
        )
      : undefined;

    if (!target && params.savedArtworkId) {
      const saved = store.savedArtworks.find(
        (a) => a.id === params.savedArtworkId && a.parentId === params.parentId
      );
      if (saved) {
        target = params.newSharedRecordFactory(saved);
        store.sharedArtworks.unshift(target);
      }
    }
    if (!target) return null;
    target.externalShareEnabled = true;
    this.writeRawStore(store);
    return target;
  }

  async getPublicSharedArtwork(shareToken: string): Promise<StoredSharedArtwork | null> {
    const store = this.readRawStore();
    return (
      store.sharedArtworks.find(
        (s) => s.shareToken === shareToken && s.externalShareEnabled
      ) || null
    );
  }

  async listRegisteredDevices(parentId: string): Promise<StoredRegisteredDevice[]> {
    const store = this.readRawStore();
    return store.registeredDevices
      .filter((d) => d.parentId === parentId)
      .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
  }

  async saveRegisteredDevices(devices: StoredRegisteredDevice[]): Promise<void> {
    if (devices.length === 0) return;
    const store = this.readRawStore();
    const byId = new Map(devices.map((d) => [d.id, d]));
    const seen = new Set<string>();
    store.registeredDevices = store.registeredDevices.map((existing) => {
      const updated = byId.get(existing.id);
      if (updated) {
        seen.add(updated.id);
        return updated;
      }
      return existing;
    });
    for (const dev of devices) {
      if (!seen.has(dev.id)) {
        store.registeredDevices.unshift(dev);
      }
    }
    this.writeRawStore(store);
  }

  async touchDeviceSession(params: {
    deviceId: string;
    parentId: string;
    childId: string;
    lastUsedAt: string;
    sessionExpiresAt: number;
  }): Promise<void> {
    const store = this.readRawStore();
    const dev = store.registeredDevices.find(
      (d) =>
        d.id === params.deviceId &&
        d.parentId === params.parentId &&
        d.childId === params.childId
    );
    if (!dev) return;
    dev.lastUsedAt = params.lastUsedAt;
    dev.sessionExpiresAt = params.sessionExpiresAt;
    this.writeRawStore(store);
  }

  async getAdminConfig(): Promise<StoredAdminConfig | null> {
    const store = this.readRawStore();
    return store.adminConfig || null;
  }

  async claimAdminConfig(config: StoredAdminConfig): Promise<boolean> {
    const store = this.readRawStore();
    if (store.adminConfig?.passcodeHash) {
      return false;
    }
    store.adminConfig = config;
    this.writeRawStore(store);
    return true;
  }

  async deleteTestAccount(parentId: string): Promise<void> {
    const store = this.readRawStore();
    const targetChildIds = new Set(
      store.children.filter((c) => c.parentId === parentId).map((c) => c.id)
    );
    store.parents = store.parents.filter((p) => p.id !== parentId);
    store.children = store.children.filter((c) => c.parentId !== parentId);
    store.savedArtworks = store.savedArtworks.filter(
      (a) => a.parentId !== parentId && !targetChildIds.has(a.childId)
    );
    store.sharedArtworks = store.sharedArtworks.filter(
      (s) => s.parentId !== parentId && !targetChildIds.has(s.childId)
    );
    store.registeredDevices = store.registeredDevices.filter(
      (d) => d.parentId !== parentId && !targetChildIds.has(d.childId)
    );
    this.writeRawStore(store);
  }

  async readAnalyticsSnapshot(): Promise<PikkoAnalyticsData> {
    return readAnalyticsStore(this.dataDir);
  }

  async recordVisitorPageView(params: {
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
  }): Promise<void> {
    const analytics = readAnalyticsStore(this.dataDir);
    const existingSession = analytics.visitorSessions.find(
      (s) => s.sessionId === params.sessionId
    );
    const seenEarlierByVisitor = analytics.visitorSessions.some(
      (s) => s.visitorId === params.visitorId && s.sessionId !== params.sessionId
    );

    if (existingSession) {
      existingSession.lastSeenAt = params.nowIso;
      existingSession.pageViewCount += 1;
      existingSession.consentGranted = existingSession.consentGranted || params.consentGranted;
      if (!existingSession.pagesVisited.includes(params.page)) {
        existingSession.pagesVisited.push(params.page);
      }
      if (existingSession.countryCode === 'LOCAL' || existingSession.countryCode === 'ZZ') {
        existingSession.countryCode = params.countryCode;
        existingSession.countryName = params.countryName;
      }
    } else {
      analytics.visitorSessions.push({
        visitorId: params.visitorId,
        sessionId: params.sessionId,
        firstSeenAt: params.nowIso,
        lastSeenAt: params.nowIso,
        dayKey: params.dayKey,
        countryCode: params.countryCode,
        countryName: params.countryName,
        deviceCategory: params.deviceCategory,
        browserCategory: params.browserCategory,
        referrerSource: params.referrerSource,
        pagesVisited: [params.page],
        pageViewCount: 1,
        consentGranted: params.consentGranted,
        isReturningVisitor: seenEarlierByVisitor,
      });
    }

    analytics.pageViewEvents.push(params.pageViewEvent);
    writeAnalyticsStore(this.dataDir, analytics);
  }

  async recordRegistrationEvent(event: RegistrationEventRecord): Promise<void> {
    const analytics = readAnalyticsStore(this.dataDir);
    analytics.registrationEvents.push(event);
    writeAnalyticsStore(this.dataDir, analytics);
  }

  async recordSignInEvent(event: SignInEventRecord): Promise<void> {
    const analytics = readAnalyticsStore(this.dataDir);
    analytics.signInEvents.push(event);
    writeAnalyticsStore(this.dataDir, analytics);
  }

  async recordFailedSignInEvent(event: FailedSignInEventRecord): Promise<void> {
    const analytics = readAnalyticsStore(this.dataDir);
    analytics.failedSignInEvents.push(event);
    writeAnalyticsStore(this.dataDir, analytics);
  }

  async readLibraryData(): Promise<PikkoLibraryData> {
    return readLibraryStore(this.dataDir);
  }

  async writeLibraryData(data: PikkoLibraryData): Promise<void> {
    writeLibraryStore(this.dataDir, data);
  }

  async getLibraryMeta(): Promise<{
    categorySettings: Record<RieCategoryId, CategoryFactorySetting>;
    factoryConfig: FactoryRuntimeConfig;
    metrics: FactoryMetrics;
    nextScheduledTopUpAt: number;
  } | null> {
    const lib = readLibraryStore(this.dataDir);
    return {
      categorySettings: lib.categorySettings,
      factoryConfig: lib.factoryConfig,
      metrics: lib.metrics,
      nextScheduledTopUpAt: this.nextScheduledTopUpAt,
    };
  }

  async setNextScheduledTopUpAt(timestampMs: number): Promise<void> {
    this.nextScheduledTopUpAt = timestampMs;
  }
}
