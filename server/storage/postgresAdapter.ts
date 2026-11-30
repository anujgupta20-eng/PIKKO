import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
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
import { ALL_RIE_CATEGORIES } from '../../src/data/rieEngine.ts';
import type { RieCategoryId } from '../../src/data/rieEngine.ts';
import { StorageUnavailableError } from './types.ts';
import type {
  ChildAgeGroup,
  DeviceTypeOption,
  PgClientLike,
  PgPoolLike,
  PgQueryResultRow,
  PikkoStorageAdapter,
  PikkoStoreData,
  RateLimitConsumeResult,
  RegisteredDeviceStatus,
  StoredAdminConfig,
  StoredCanvasAction,
  StoredChildProfile,
  StoredDailyAllocation,
  StoredParent,
  StoredRegisteredDevice,
  StoredSavedArtwork,
  StoredSharedArtwork,
  SubscriptionPlanId,
  SubscriptionStatus,
} from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_SQL_PATH = path.resolve(__dirname, 'schema.sql');

const MAX_RETENTION_DAYS = 180;
const DEFAULT_CATEGORY_TARGET = 12;

function toIsoString(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : val;
  }
  return new Date().toISOString();
}

function toDateOnlyString(val: unknown): string {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'string' && val.trim()) return val.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function toOptionalNumber(val: unknown): number | undefined {
  if (val === null || val === undefined) return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function parseJsonField<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

function wrapDbError(err: unknown, context: string): StorageUnavailableError {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`[PIKKO DB Error:${context}]`, msg);
  return new StorageUnavailableError(
    'Service database storage is temporarily unavailable. Please try again shortly.'
  );
}

function isPgUniqueViolation(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: string }).code === '23505');
}

function createDefaultCategorySettings(): Record<RieCategoryId, CategoryFactorySetting> {
  const settings = {} as Record<RieCategoryId, CategoryFactorySetting>;
  for (const cat of ALL_RIE_CATEGORIES) {
    settings[cat.id] = { enabled: true, targetSize: DEFAULT_CATEGORY_TARGET };
  }
  return settings;
}

function createDefaultFactoryConfig(): FactoryRuntimeConfig {
  return {
    paused: false,
    maxPerTick: 2,
    intervalSeconds: 90,
  };
}

function createDefaultFactoryMetrics(): FactoryMetrics {
  const now = new Date();
  return {
    generatedToday: 0,
    generatedTodayDate: now.toISOString().slice(0, 10),
    generatedThisMonth: 0,
    generatedMonthKey: now.toISOString().slice(0, 7),
    duplicatesRejected: 0,
    safetyRejected: 0,
    failedAttempts: 0,
    lastRunAt: null,
    lastRunCategory: null,
    lastRunNote: 'Initialized clean RIE central library',
  };
}

function mapParentRow(
  row: PgQueryResultRow,
  usedPinTokens: string[] = []
): StoredParent {
  return {
    id: String(row.id),
    parentName: String(row.parent_name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    parentPinHash: typeof row.parent_pin_hash === 'string' ? row.parent_pin_hash : undefined,
    pinConfirmed: Boolean(row.pin_confirmed),
    pinFailedAttempts: Number(row.pin_failed_attempts || 0),
    pinLockedUntil: toOptionalNumber(row.pin_locked_until),
    pinResetTokenHash:
      typeof row.pin_reset_token_hash === 'string' ? row.pin_reset_token_hash : undefined,
    pinResetExpiresAt: toOptionalNumber(row.pin_reset_expires_at),
    pinResetRequestTimestamps: parseJsonField<number[]>(row.pin_reset_request_timestamps, []),
    usedPinResetTokenHashes: usedPinTokens,
    lastPinChangedNotificationAt: row.last_pin_changed_notification_at
      ? toIsoString(row.last_pin_changed_notification_at)
      : undefined,
    timezone: typeof row.timezone === 'string' ? row.timezone : 'Asia/Kolkata',
    emailVerified: Boolean(row.email_verified),
    verificationTokenHash:
      typeof row.verification_token_hash === 'string' ? row.verification_token_hash : undefined,
    verificationExpiresAt: toOptionalNumber(row.verification_expires_at),
    resetTokenHash: typeof row.reset_token_hash === 'string' ? row.reset_token_hash : undefined,
    resetExpiresAt: toOptionalNumber(row.reset_expires_at),
    passwordResetRequestTimestamps: parseJsonField<number[]>(
      row.password_reset_request_timestamps,
      []
    ),
    parentConsentAcceptedAt: toIsoString(row.parent_consent_accepted_at),
    subscriptionPlan: row.subscription_plan as SubscriptionPlanId,
    selectedPlan:
      typeof row.selected_plan === 'string'
        ? (row.selected_plan as SubscriptionPlanId)
        : undefined,
    subscriptionStatus: row.subscription_status as SubscriptionStatus,
    creditsUsedThisMonth: Number(row.credits_used_this_month || 0),
    creditsResetDate: toDateOnlyString(row.credits_reset_date),
    isTestAccount: Boolean(row.is_test_account),
    accountStatus: (row.account_status as StoredParent['accountStatus']) || 'active',
    sessionVersion: Number(row.session_version || 1),
    lastLoginAt: row.last_login_at ? toIsoString(row.last_login_at) : undefined,
    countryCode: typeof row.country_code === 'string' ? row.country_code : undefined,
    countryName: typeof row.country_name === 'string' ? row.country_name : undefined,
    createdAt: toIsoString(row.created_at),
  };
}

function mapChildRow(
  row: PgQueryResultRow,
  dailyRow?: PgQueryResultRow | null
): StoredChildProfile {
  const dailyAllocation: StoredDailyAllocation | undefined = dailyRow
    ? {
        dateKey: String(dailyRow.date_key),
        timezone: String(dailyRow.timezone),
        items: parseJsonField(dailyRow.items, []),
        accessedImageIds: parseJsonField(dailyRow.accessed_image_ids, []),
      }
    : undefined;

  return {
    id: String(row.id),
    parentId: String(row.parent_id),
    childName: String(row.child_name),
    ageGroup: row.age_group as ChildAgeGroup,
    pictureFile: typeof row.picture_file === 'string' ? row.picture_file : undefined,
    pictureMime: typeof row.picture_mime === 'string' ? row.picture_mime : undefined,
    customColors: parseJsonField<string[]>(row.custom_colors, []),
    interests: parseJsonField<string[]>(row.interests, []),
    favoriteCategories: parseJsonField<RieCategoryId[]>(row.favorite_categories, []),
    musicPreferences: parseJsonField<{ muted: boolean; paused: boolean }>(row.music_preferences, {
      muted: false,
      paused: true,
    }),
    dailyAllocation,
    recentDailyImageIds: parseJsonField<string[]>(row.recent_daily_image_ids, []),
    createdAt: toIsoString(row.created_at),
  };
}

function mapSavedArtworkRow(row: PgQueryResultRow): StoredSavedArtwork {
  return {
    id: String(row.id),
    parentId: String(row.parent_id),
    childId: String(row.child_id),
    title: String(row.title),
    imageId: String(row.image_id),
    categoryId: row.category_id as RieCategoryId,
    variantSeed: Number(row.variant_seed || 0),
    actions: parseJsonField<StoredCanvasAction[]>(row.actions, []),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapSharedArtworkRow(row: PgQueryResultRow): StoredSharedArtwork {
  return {
    id: String(row.id),
    parentId: String(row.parent_id),
    childId: String(row.child_id),
    title: String(row.title),
    imageId: String(row.image_id),
    categoryId: row.category_id as RieCategoryId,
    categoryLabel: String(row.category_label),
    variantSeed: Number(row.variant_seed || 0),
    actions: parseJsonField<StoredCanvasAction[]>(row.actions, []),
    shareToken: String(row.share_token),
    externalShareEnabled: Boolean(row.external_share_enabled),
    createdAt: toIsoString(row.created_at),
  };
}

function mapRegisteredDeviceRow(row: PgQueryResultRow): StoredRegisteredDevice {
  return {
    id: String(row.id),
    parentId: String(row.parent_id),
    childId: String(row.child_id),
    installIdHash: String(row.install_id_hash),
    deviceName: String(row.device_name),
    deviceType: row.device_type as DeviceTypeOption,
    registeredAt: toIsoString(row.registered_at),
    lastUsedAt: toIsoString(row.last_used_at),
    status: row.status as RegisteredDeviceStatus,
    revokedAt: row.revoked_at ? toIsoString(row.revoked_at) : undefined,
    sessionVersion: Number(row.session_version || 1),
    sessionTokenHash: String(row.session_token_hash || ''),
    sessionExpiresAt: Number(row.session_expires_at || 0),
  };
}

function mapLibraryRow(row: PgQueryResultRow): LibraryIllustrationRecord {
  return {
    imageId: String(row.image_id),
    subjectKey: String(row.subject_key),
    variantSeed: Number(row.variant_seed || 0),
    fingerprint: String(row.fingerprint),
    geometryHash: String(row.geometry_hash),
    imageName: String(row.image_name),
    mainCategory: row.main_category as RieCategoryId,
    categoryLabel: String(row.category_label),
    subcategory: String(row.subcategory),
    tags: parseJsonField<string[]>(row.tags, []),
    imageLocation: String(row.image_location),
    approvalStatus: row.approval_status as LibraryIllustrationRecord['approvalStatus'],
    actionDescription: String(row.action_description),
    ageComplexity: row.age_complexity as LibraryIllustrationRecord['ageComplexity'],
    recommendedOutlineWidth: Number(row.recommended_outline_width || 2.5),
    source: row.source as LibraryIllustrationRecord['source'],
    regions: parseJsonField(row.regions, []),
    details: parseJsonField(row.details, []),
    generationReason: String(row.generation_reason),
    assignedCount: Number(row.assigned_count || 0),
    lastAssignedAt: row.last_assigned_at ? toIsoString(row.last_assigned_at) : undefined,
    customPrompt: typeof row.custom_prompt === 'string' ? row.custom_prompt : undefined,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export class PostgresStorageAdapter implements PikkoStorageAdapter {
  private readonly pool: PgPoolLike;
  private initialized = false;

  constructor(connectionStringOrPool: string | PgPoolLike) {
    if (typeof connectionStringOrPool === 'string') {
      this.pool = new Pool({
        connectionString: connectionStringOrPool,
        max: 10,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 15_000,
      });
    } else {
      this.pool = connectionStringOrPool;
    }
  }

  getMode(): 'json' | 'postgres' {
    return 'postgres';
  }

  public getPool(): PgPoolLike {
    return this.pool;
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
    await this.runInTransaction(async (client) => {
      await client.query(schemaSql);
    });
    this.initialized = true;
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1 AS ok');
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private async runInTransaction<T>(fn: (client: PgClientLike) => Promise<T>): Promise<T> {
    let client: PgClientLike;
    try {
      client = await this.pool.connect();
    } catch (err) {
      throw wrapDbError(err, 'connect');
    }
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // ignore rollback failure
      }
      if (err instanceof StorageUnavailableError) throw err;
      throw wrapDbError(err, 'tx');
    } finally {
      client.release();
    }
  }

  private async loadUsedPinTokensForParent(parentId: string): Promise<string[]> {
    const res = await this.pool.query(
      'SELECT token_hash FROM used_pin_reset_tokens WHERE parent_id = $1 ORDER BY used_at DESC LIMIT 20',
      [parentId]
    );
    return res.rows.map((r) => String(r.token_hash));
  }

  async isTokenRevoked(jti: string): Promise<boolean> {
    if (!jti) return false;
    try {
      const res = await this.pool.query(
        'SELECT expires_at FROM revoked_tokens WHERE jti = $1',
        [jti]
      );
      if (res.rows.length === 0) return false;
      const exp = Number(res.rows[0].expires_at || 0);
      return exp > Date.now();
    } catch (err) {
      throw wrapDbError(err, 'isTokenRevoked');
    }
  }

  async revokeToken(jti: string, expiresAt: number): Promise<void> {
    if (!jti) return;
    try {
      await this.pool.query(
        `INSERT INTO revoked_tokens (jti, expires_at)
         VALUES ($1, $2)
         ON CONFLICT (jti) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
        [jti, expiresAt]
      );
      // Opportunistic expired cleanup
      await this.pool.query('DELETE FROM revoked_tokens WHERE expires_at <= $1', [Date.now()]);
    } catch (err) {
      throw wrapDbError(err, 'revokeToken');
    }
  }

  async isRateLimited(bucketKey: string, maxAttempts: number): Promise<RateLimitConsumeResult> {
    const now = Date.now();
    try {
      const res = await this.pool.query(
        'SELECT attempt_count, reset_at FROM rate_limit_buckets WHERE bucket_key = $1',
        [bucketKey]
      );
      if (res.rows.length === 0) {
        return { allowed: true, retryAfterSeconds: 0, attemptCount: 0 };
      }
      const count = Number(res.rows[0].attempt_count || 0);
      const resetAt = Number(res.rows[0].reset_at || 0);
      if (resetAt <= now) {
        return { allowed: true, retryAfterSeconds: 0, attemptCount: 0 };
      }
      if (count > maxAttempts) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
          attemptCount: maxAttempts,
        };
      }
      return { allowed: true, retryAfterSeconds: 0, attemptCount: count };
    } catch (err) {
      throw wrapDbError(err, 'isRateLimited');
    }
  }

  async consumeRateLimit(
    bucketKey: string,
    maxAttempts: number,
    windowMs: number
  ): Promise<RateLimitConsumeResult> {
    const now = Date.now();
    const nextResetAt = now + windowMs;
    try {
      const res = await this.pool.query(
        `INSERT INTO rate_limit_buckets (bucket_key, attempt_count, reset_at)
         VALUES ($1, 1, $2)
         ON CONFLICT (bucket_key) DO UPDATE SET
           attempt_count = CASE
             WHEN rate_limit_buckets.reset_at <= $3 THEN 1
             WHEN rate_limit_buckets.attempt_count >= $4 THEN rate_limit_buckets.attempt_count
             ELSE rate_limit_buckets.attempt_count + 1
           END,
           reset_at = CASE
             WHEN rate_limit_buckets.reset_at <= $3 THEN $2
             ELSE rate_limit_buckets.reset_at
           END
         RETURNING attempt_count, reset_at`,
        [bucketKey, nextResetAt, now, maxAttempts + 1]
      );
      const row = res.rows[0];
      const count = Number(row.attempt_count || 1);
      const resetAt = Number(row.reset_at || nextResetAt);
      if (count > maxAttempts) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
          attemptCount: maxAttempts,
        };
      }
      return {
        allowed: true,
        retryAfterSeconds: 0,
        attemptCount: count,
      };
    } catch (err) {
      throw wrapDbError(err, 'consumeRateLimit');
    }
  }

  async clearRateLimit(bucketKey: string): Promise<void> {
    try {
      await this.pool.query('DELETE FROM rate_limit_buckets WHERE bucket_key = $1', [bucketKey]);
    } catch (err) {
      throw wrapDbError(err, 'clearRateLimit');
    }
  }

  async readStoreSnapshot(): Promise<PikkoStoreData> {
    try {
      const [parentsRes, usedPinRes, childrenRes, dailyRes, savedRes, sharedRes, devicesRes, adminRes] =
        await Promise.all([
          this.pool.query('SELECT * FROM parents ORDER BY created_at ASC'),
          this.pool.query('SELECT parent_id, token_hash FROM used_pin_reset_tokens ORDER BY used_at ASC'),
          this.pool.query('SELECT * FROM children ORDER BY created_at ASC'),
          this.pool.query('SELECT * FROM child_daily_allocations'),
          this.pool.query('SELECT * FROM saved_artworks ORDER BY updated_at DESC'),
          this.pool.query('SELECT * FROM shared_artworks ORDER BY created_at DESC'),
          this.pool.query('SELECT * FROM registered_devices ORDER BY registered_at DESC'),
          this.pool.query("SELECT config_value FROM app_config WHERE config_key = 'admin_config'"),
        ]);

      const usedByParent = new Map<string, string[]>();
      for (const r of usedPinRes.rows) {
        const pid = String(r.parent_id);
        const list = usedByParent.get(pid) || [];
        list.push(String(r.token_hash));
        usedByParent.set(pid, list);
      }

      const dailyByKey = new Map<string, PgQueryResultRow>();
      for (const r of dailyRes.rows) {
        dailyByKey.set(`${String(r.parent_id)}:${String(r.child_id)}`, r);
      }

      const adminVal = adminRes.rows[0]?.config_value
        ? parseJsonField<StoredAdminConfig | undefined>(adminRes.rows[0].config_value, undefined)
        : undefined;

      return {
        parents: parentsRes.rows.map((r) =>
          mapParentRow(r, usedByParent.get(String(r.id)) || [])
        ),
        children: childrenRes.rows.map((r) =>
          mapChildRow(r, dailyByKey.get(`${String(r.parent_id)}:${String(r.id)}`))
        ),
        savedArtworks: savedRes.rows.map(mapSavedArtworkRow),
        sharedArtworks: sharedRes.rows.map(mapSharedArtworkRow),
        registeredDevices: devicesRes.rows.map(mapRegisteredDeviceRow),
        adminConfig:
          adminVal && typeof adminVal.passcodeHash === 'string' ? adminVal : undefined,
      };
    } catch (err) {
      throw wrapDbError(err, 'readStoreSnapshot');
    }
  }

  async getParentById(parentId: string): Promise<StoredParent | null> {
    try {
      const res = await this.pool.query('SELECT * FROM parents WHERE id = $1', [parentId]);
      if (res.rows.length === 0) return null;
      const used = await this.loadUsedPinTokensForParent(parentId);
      return mapParentRow(res.rows[0], used);
    } catch (err) {
      throw wrapDbError(err, 'getParentById');
    }
  }

  async getParentByEmail(email: string): Promise<StoredParent | null> {
    try {
      const res = await this.pool.query(
        'SELECT * FROM parents WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email.trim()]
      );
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      const used = await this.loadUsedPinTokensForParent(String(row.id));
      return mapParentRow(row, used);
    } catch (err) {
      throw wrapDbError(err, 'getParentByEmail');
    }
  }

  async getParentFamily(parentId: string): Promise<{
    parent: StoredParent;
    children: StoredChildProfile[];
    registeredDevices: StoredRegisteredDevice[];
  } | null> {
    try {
      const [parentRes, usedPinRes, childrenRes, dailyRes, devicesRes] = await Promise.all([
        this.pool.query('SELECT * FROM parents WHERE id = $1', [parentId]),
        this.pool.query(
          'SELECT token_hash FROM used_pin_reset_tokens WHERE parent_id = $1 ORDER BY used_at DESC LIMIT 20',
          [parentId]
        ),
        this.pool.query('SELECT * FROM children WHERE parent_id = $1 ORDER BY created_at ASC', [
          parentId,
        ]),
        this.pool.query('SELECT * FROM child_daily_allocations WHERE parent_id = $1', [parentId]),
        this.pool.query(
          'SELECT * FROM registered_devices WHERE parent_id = $1 ORDER BY registered_at DESC',
          [parentId]
        ),
      ]);

      if (parentRes.rows.length === 0) return null;
      const dailyByChild = new Map<string, PgQueryResultRow>();
      for (const r of dailyRes.rows) {
        dailyByChild.set(String(r.child_id), r);
      }

      return {
        parent: mapParentRow(
          parentRes.rows[0],
          usedPinRes.rows.map((r) => String(r.token_hash))
        ),
        children: childrenRes.rows.map((r) => mapChildRow(r, dailyByChild.get(String(r.id)))),
        registeredDevices: devicesRes.rows.map(mapRegisteredDeviceRow),
      };
    } catch (err) {
      throw wrapDbError(err, 'getParentFamily');
    }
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
    try {
      const [parentRes, childRes, dailyRes, devRes] = await Promise.all([
        this.pool.query('SELECT * FROM parents WHERE id = $1', [parentId]),
        this.pool.query('SELECT * FROM children WHERE id = $1 AND parent_id = $2', [
          childId,
          parentId,
        ]),
        this.pool.query(
          'SELECT * FROM child_daily_allocations WHERE parent_id = $1 AND child_id = $2',
          [parentId, childId]
        ),
        this.pool.query(
          'SELECT * FROM registered_devices WHERE id = $1 AND parent_id = $2 AND child_id = $3',
          [deviceId, parentId, childId]
        ),
      ]);
      if (parentRes.rows.length === 0 || childRes.rows.length === 0 || devRes.rows.length === 0) {
        return null;
      }
      return {
        parent: mapParentRow(parentRes.rows[0]),
        child: mapChildRow(childRes.rows[0], dailyRes.rows[0]),
        device: mapRegisteredDeviceRow(devRes.rows[0]),
      };
    } catch (err) {
      throw wrapDbError(err, 'getDeviceAuthRecord');
    }
  }

  private async upsertParentOnClient(client: PgClientLike, parent: StoredParent): Promise<void> {
    await client.query(
      `INSERT INTO parents (
        id, parent_name, email, password_hash, parent_pin_hash, pin_confirmed,
        pin_failed_attempts, pin_locked_until, pin_reset_token_hash, pin_reset_expires_at,
        pin_reset_request_timestamps, last_pin_changed_notification_at, timezone,
        email_verified, verification_token_hash, verification_expires_at,
        reset_token_hash, reset_expires_at, password_reset_request_timestamps,
        parent_consent_accepted_at, subscription_plan, selected_plan, subscription_status,
        credits_used_this_month, credits_reset_date, is_test_account, account_status,
        session_version, last_login_at, country_code, country_name, created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11::jsonb, $12, $13,
        $14, $15, $16,
        $17, $18, $19::jsonb,
        $20, $21, $22, $23,
        $24, $25, $26, $27,
        $28, $29, $30, $31, $32
      )
      ON CONFLICT (id) DO UPDATE SET
        parent_name = EXCLUDED.parent_name,
        email = EXCLUDED.email,
        password_hash = EXCLUDED.password_hash,
        parent_pin_hash = EXCLUDED.parent_pin_hash,
        pin_confirmed = EXCLUDED.pin_confirmed,
        pin_failed_attempts = EXCLUDED.pin_failed_attempts,
        pin_locked_until = EXCLUDED.pin_locked_until,
        pin_reset_token_hash = EXCLUDED.pin_reset_token_hash,
        pin_reset_expires_at = EXCLUDED.pin_reset_expires_at,
        pin_reset_request_timestamps = EXCLUDED.pin_reset_request_timestamps,
        last_pin_changed_notification_at = EXCLUDED.last_pin_changed_notification_at,
        timezone = EXCLUDED.timezone,
        email_verified = EXCLUDED.email_verified,
        verification_token_hash = EXCLUDED.verification_token_hash,
        verification_expires_at = EXCLUDED.verification_expires_at,
        reset_token_hash = EXCLUDED.reset_token_hash,
        reset_expires_at = EXCLUDED.reset_expires_at,
        password_reset_request_timestamps = EXCLUDED.password_reset_request_timestamps,
        parent_consent_accepted_at = EXCLUDED.parent_consent_accepted_at,
        subscription_plan = EXCLUDED.subscription_plan,
        selected_plan = EXCLUDED.selected_plan,
        subscription_status = EXCLUDED.subscription_status,
        credits_used_this_month = EXCLUDED.credits_used_this_month,
        credits_reset_date = EXCLUDED.credits_reset_date,
        is_test_account = EXCLUDED.is_test_account,
        account_status = EXCLUDED.account_status,
        session_version = EXCLUDED.session_version,
        last_login_at = EXCLUDED.last_login_at,
        country_code = EXCLUDED.country_code,
        country_name = EXCLUDED.country_name`,
      [
        parent.id,
        parent.parentName,
        parent.email,
        parent.passwordHash,
        parent.parentPinHash ?? null,
        Boolean(parent.pinConfirmed),
        parent.pinFailedAttempts || 0,
        parent.pinLockedUntil ?? null,
        parent.pinResetTokenHash ?? null,
        parent.pinResetExpiresAt ?? null,
        JSON.stringify(parent.pinResetRequestTimestamps || []),
        parent.lastPinChangedNotificationAt ?? null,
        parent.timezone || 'Asia/Kolkata',
        Boolean(parent.emailVerified),
        parent.verificationTokenHash ?? null,
        parent.verificationExpiresAt ?? null,
        parent.resetTokenHash ?? null,
        parent.resetExpiresAt ?? null,
        JSON.stringify(parent.passwordResetRequestTimestamps || []),
        parent.parentConsentAcceptedAt,
        parent.subscriptionPlan,
        parent.selectedPlan ?? null,
        parent.subscriptionStatus || 'active',
        parent.creditsUsedThisMonth || 0,
        parent.creditsResetDate,
        Boolean(parent.isTestAccount),
        parent.accountStatus || 'active',
        parent.sessionVersion || 1,
        parent.lastLoginAt ?? null,
        parent.countryCode ?? null,
        parent.countryName ?? null,
        parent.createdAt,
      ]
    );
  }

  private async upsertChildOnClient(client: PgClientLike, child: StoredChildProfile): Promise<void> {
    await client.query(
      `INSERT INTO children (
        id, parent_id, child_name, age_group, picture_file, picture_mime,
        custom_colors, interests, favorite_categories, music_preferences,
        recent_daily_image_ids, created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb,
        $11::jsonb, $12
      )
      ON CONFLICT (id) DO UPDATE SET
        child_name = EXCLUDED.child_name,
        age_group = EXCLUDED.age_group,
        picture_file = EXCLUDED.picture_file,
        picture_mime = EXCLUDED.picture_mime,
        custom_colors = EXCLUDED.custom_colors,
        interests = EXCLUDED.interests,
        favorite_categories = EXCLUDED.favorite_categories,
        music_preferences = EXCLUDED.music_preferences,
        recent_daily_image_ids = EXCLUDED.recent_daily_image_ids`,
      [
        child.id,
        child.parentId,
        child.childName,
        child.ageGroup,
        child.pictureFile ?? null,
        child.pictureMime ?? null,
        JSON.stringify(child.customColors || []),
        JSON.stringify(child.interests || []),
        JSON.stringify(child.favoriteCategories || []),
        JSON.stringify(child.musicPreferences || { muted: false, paused: true }),
        JSON.stringify(child.recentDailyImageIds || []),
        child.createdAt,
      ]
    );

    if (child.dailyAllocation) {
      await client.query(
        `INSERT INTO child_daily_allocations (
          parent_id, child_id, date_key, timezone, items, accessed_image_ids
        ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
        ON CONFLICT (parent_id, child_id) DO UPDATE SET
          date_key = EXCLUDED.date_key,
          timezone = EXCLUDED.timezone,
          items = EXCLUDED.items,
          accessed_image_ids = EXCLUDED.accessed_image_ids`,
        [
          child.parentId,
          child.id,
          child.dailyAllocation.dateKey,
          child.dailyAllocation.timezone,
          JSON.stringify(child.dailyAllocation.items || []),
          JSON.stringify(child.dailyAllocation.accessedImageIds || []),
        ]
      );
    }
  }

  async registerFamily(params: {
    parent: StoredParent;
    child: StoredChildProfile;
  }): Promise<void> {
    await this.runInTransaction(async (client) => {
      await this.upsertParentOnClient(client, params.parent);
      await this.upsertChildOnClient(client, params.child);
    });
  }

  async saveParent(parent: StoredParent): Promise<void> {
    await this.runInTransaction(async (client) => {
      await this.upsertParentOnClient(client, parent);
    });
  }

  async recordFailedPinAttempt(
    parentId: string,
    maxAttempts: number,
    lockoutMs: number
  ): Promise<{ locked: boolean; attempts: number; retryAfterSeconds: number }> {
    return this.runInTransaction(async (client) => {
      const sel = await client.query(
        'SELECT pin_failed_attempts, pin_locked_until FROM parents WHERE id = $1 FOR UPDATE',
        [parentId]
      );
      if (sel.rows.length === 0) {
        return { locked: false, attempts: 0, retryAfterSeconds: 0 };
      }
      const currentLocked = toOptionalNumber(sel.rows[0].pin_locked_until);
      if (currentLocked && currentLocked > Date.now()) {
        return {
          locked: true,
          attempts: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((currentLocked - Date.now()) / 1000)),
        };
      }
      const nextAttempts = Number(sel.rows[0].pin_failed_attempts || 0) + 1;
      if (nextAttempts >= maxAttempts) {
        const lockUntil = Date.now() + lockoutMs;
        await client.query(
          'UPDATE parents SET pin_failed_attempts = 0, pin_locked_until = $1 WHERE id = $2',
          [lockUntil, parentId]
        );
        return {
          locked: true,
          attempts: 0,
          retryAfterSeconds: Math.ceil(lockoutMs / 1000),
        };
      }
      await client.query(
        'UPDATE parents SET pin_failed_attempts = $1 WHERE id = $2',
        [nextAttempts, parentId]
      );
      return { locked: false, attempts: nextAttempts, retryAfterSeconds: 0 };
    });
  }

  async clearPinFailuresAndConfirm(parentId: string): Promise<StoredParent | null> {
    return this.runInTransaction(async (client) => {
      const res = await client.query(
        `UPDATE parents
         SET pin_failed_attempts = 0, pin_locked_until = NULL, pin_confirmed = TRUE
         WHERE id = $1
         RETURNING *`,
        [parentId]
      );
      if (res.rows.length === 0) return null;
      return mapParentRow(res.rows[0]);
    });
  }

  async findParentByVerificationTokenHash(
    tokenHash: string,
    nowMs: number
  ): Promise<StoredParent | null> {
    try {
      const res = await this.pool.query(
        `SELECT * FROM parents
         WHERE verification_token_hash = $1 AND verification_expires_at > $2
         LIMIT 1`,
        [tokenHash, nowMs]
      );
      if (res.rows.length === 0) return null;
      return mapParentRow(res.rows[0]);
    } catch (err) {
      throw wrapDbError(err, 'findParentByVerificationTokenHash');
    }
  }

  async findParentByPasswordResetTokenHash(
    tokenHash: string,
    nowMs: number
  ): Promise<StoredParent | null> {
    try {
      const res = await this.pool.query(
        `SELECT * FROM parents
         WHERE reset_token_hash = $1
           AND reset_expires_at > $2
           AND (account_status IS NULL OR account_status = 'active')
         LIMIT 1`,
        [tokenHash, nowMs]
      );
      if (res.rows.length === 0) return null;
      return mapParentRow(res.rows[0]);
    } catch (err) {
      throw wrapDbError(err, 'findParentByPasswordResetTokenHash');
    }
  }

  async findParentByPinResetTokenHash(
    tokenHash: string,
    nowMs: number
  ): Promise<StoredParent | null> {
    try {
      const res = await this.pool.query(
        `SELECT p.* FROM parents p
         WHERE p.pin_reset_token_hash = $1
           AND p.pin_reset_expires_at > $2
           AND NOT EXISTS (
             SELECT 1 FROM used_pin_reset_tokens u
             WHERE u.parent_id = p.id AND u.token_hash = $1
           )
         LIMIT 1`,
        [tokenHash, nowMs]
      );
      if (res.rows.length === 0) return null;
      const used = await this.loadUsedPinTokensForParent(String(res.rows[0].id));
      return mapParentRow(res.rows[0], used);
    } catch (err) {
      throw wrapDbError(err, 'findParentByPinResetTokenHash');
    }
  }

  async completePinResetWithToken(params: {
    parentId: string;
    tokenHash: string;
    newPinHash: string;
    changedAtIso: string;
  }): Promise<boolean> {
    return this.runInTransaction(async (client) => {
      const check = await client.query(
        `SELECT p.id FROM parents p
         WHERE p.id = $1
           AND p.pin_reset_token_hash = $2
           AND p.pin_reset_expires_at > $3
         FOR UPDATE`,
        [params.parentId, params.tokenHash, Date.now()]
      );
      if (check.rows.length === 0) return false;

      try {
        await client.query(
          'INSERT INTO used_pin_reset_tokens (parent_id, token_hash) VALUES ($1, $2)',
          [params.parentId, params.tokenHash]
        );
      } catch (err) {
        if (isPgUniqueViolation(err)) return false;
        throw err;
      }

      await client.query(
        `UPDATE parents
         SET parent_pin_hash = $1,
             pin_confirmed = TRUE,
             pin_failed_attempts = 0,
             pin_locked_until = NULL,
             pin_reset_token_hash = NULL,
             pin_reset_expires_at = NULL,
             last_pin_changed_notification_at = $2
         WHERE id = $3`,
        [params.newPinHash, params.changedAtIso, params.parentId]
      );
      return true;
    });
  }

  async getChildForParent(parentId: string, childId?: string): Promise<StoredChildProfile | null> {
    try {
      const childRes = childId
        ? await this.pool.query(
            'SELECT * FROM children WHERE parent_id = $1 AND id = $2 LIMIT 1',
            [parentId, childId]
          )
        : await this.pool.query(
            'SELECT * FROM children WHERE parent_id = $1 ORDER BY created_at ASC LIMIT 1',
            [parentId]
          );
      if (childRes.rows.length === 0) return null;
      const row = childRes.rows[0];
      const dailyRes = await this.pool.query(
        'SELECT * FROM child_daily_allocations WHERE parent_id = $1 AND child_id = $2',
        [parentId, String(row.id)]
      );
      return mapChildRow(row, dailyRes.rows[0]);
    } catch (err) {
      throw wrapDbError(err, 'getChildForParent');
    }
  }

  async saveChildProfile(child: StoredChildProfile): Promise<void> {
    await this.runInTransaction(async (client) => {
      await this.upsertChildOnClient(client, child);
    });
  }

  async saveChildDailyAllocation(params: {
    parentId: string;
    childId: string;
    dailyAllocation: StoredDailyAllocation;
    recentDailyImageIds: string[];
  }): Promise<void> {
    await this.runInTransaction(async (client) => {
      await client.query(
        'UPDATE children SET recent_daily_image_ids = $1::jsonb WHERE id = $2 AND parent_id = $3',
        [JSON.stringify(params.recentDailyImageIds), params.childId, params.parentId]
      );
      await client.query(
        `INSERT INTO child_daily_allocations (
          parent_id, child_id, date_key, timezone, items, accessed_image_ids
        ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
        ON CONFLICT (parent_id, child_id) DO UPDATE SET
          date_key = EXCLUDED.date_key,
          timezone = EXCLUDED.timezone,
          items = EXCLUDED.items,
          accessed_image_ids = EXCLUDED.accessed_image_ids`,
        [
          params.parentId,
          params.childId,
          params.dailyAllocation.dateKey,
          params.dailyAllocation.timezone,
          JSON.stringify(params.dailyAllocation.items || []),
          JSON.stringify(params.dailyAllocation.accessedImageIds || []),
        ]
      );
    });
  }

  async listSavedArtworks(parentId: string, childId: string): Promise<StoredSavedArtwork[]> {
    try {
      const res = await this.pool.query(
        `SELECT * FROM saved_artworks
         WHERE parent_id = $1 AND child_id = $2
         ORDER BY updated_at DESC`,
        [parentId, childId]
      );
      return res.rows.map(mapSavedArtworkRow);
    } catch (err) {
      throw wrapDbError(err, 'listSavedArtworks');
    }
  }

  async upsertSavedArtwork(
    artwork: StoredSavedArtwork,
    rollingCap = 100
  ): Promise<StoredSavedArtwork> {
    return this.runInTransaction(async (client) => {
      const existing = await client.query(
        `UPDATE saved_artworks
         SET title = $1, actions = $2::jsonb, updated_at = $3
         WHERE id = $4 AND parent_id = $5 AND child_id = $6
         RETURNING *`,
        [
          artwork.title,
          JSON.stringify(artwork.actions),
          artwork.updatedAt,
          artwork.id,
          artwork.parentId,
          artwork.childId,
        ]
      );
      if (existing.rows.length > 0) {
        return mapSavedArtworkRow(existing.rows[0]);
      }

      const inserted = await client.query(
        `INSERT INTO saved_artworks (
          id, parent_id, child_id, title, image_id, category_id, variant_seed, actions, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
        RETURNING *`,
        [
          artwork.id,
          artwork.parentId,
          artwork.childId,
          artwork.title,
          artwork.imageId,
          artwork.categoryId,
          artwork.variantSeed,
          JSON.stringify(artwork.actions),
          artwork.createdAt,
          artwork.updatedAt,
        ]
      );

      await client.query(
        `DELETE FROM saved_artworks
         WHERE parent_id = $1 AND child_id = $2 AND id IN (
           SELECT id FROM saved_artworks
           WHERE parent_id = $1 AND child_id = $2
           ORDER BY updated_at DESC
           OFFSET $3
         )`,
        [artwork.parentId, artwork.childId, rollingCap]
      );

      return mapSavedArtworkRow(inserted.rows[0]);
    });
  }

  async deleteSavedArtwork(
    parentId: string,
    artworkId: string,
    scopedChildId?: string
  ): Promise<boolean> {
    try {
      const res = scopedChildId
        ? await this.pool.query(
            'DELETE FROM saved_artworks WHERE id = $1 AND parent_id = $2 AND child_id = $3',
            [artworkId, parentId, scopedChildId]
          )
        : await this.pool.query(
            'DELETE FROM saved_artworks WHERE id = $1 AND parent_id = $2',
            [artworkId, parentId]
          );
      return (res.rowCount || 0) > 0;
    } catch (err) {
      throw wrapDbError(err, 'deleteSavedArtwork');
    }
  }

  async listSharedArtworks(parentId: string): Promise<StoredSharedArtwork[]> {
    try {
      const res = await this.pool.query(
        'SELECT * FROM shared_artworks WHERE parent_id = $1 ORDER BY created_at DESC',
        [parentId]
      );
      return res.rows.map(mapSharedArtworkRow);
    } catch (err) {
      throw wrapDbError(err, 'listSharedArtworks');
    }
  }

  async listChildSharedArtworks(
    parentId: string,
    childId: string
  ): Promise<StoredSharedArtwork[]> {
    try {
      const res = await this.pool.query(
        'SELECT * FROM shared_artworks WHERE parent_id = $1 AND child_id = $2 ORDER BY created_at DESC',
        [parentId, childId]
      );
      return res.rows.map(mapSharedArtworkRow);
    } catch (err) {
      throw wrapDbError(err, 'listChildSharedArtworks');
    }
  }

  async createSharedArtwork(shared: StoredSharedArtwork): Promise<StoredSharedArtwork> {
    try {
      const res = await this.pool.query(
        `INSERT INTO shared_artworks (
          id, parent_id, child_id, title, image_id, category_id, category_label,
          variant_seed, actions, share_token, external_share_enabled, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)
        RETURNING *`,
        [
          shared.id,
          shared.parentId,
          shared.childId,
          shared.title,
          shared.imageId,
          shared.categoryId,
          shared.categoryLabel,
          shared.variantSeed,
          JSON.stringify(shared.actions),
          shared.shareToken,
          shared.externalShareEnabled,
          shared.createdAt,
        ]
      );
      return mapSharedArtworkRow(res.rows[0]);
    } catch (err) {
      throw wrapDbError(err, 'createSharedArtwork');
    }
  }

  async enableExternalShareLink(params: {
    parentId: string;
    sharedId?: string;
    savedArtworkId?: string;
    newSharedRecordFactory: (saved: StoredSavedArtwork) => StoredSharedArtwork;
  }): Promise<StoredSharedArtwork | null> {
    return this.runInTransaction(async (client) => {
      if (params.sharedId) {
        const updated = await client.query(
          `UPDATE shared_artworks
           SET external_share_enabled = TRUE
           WHERE id = $1 AND parent_id = $2
           RETURNING *`,
          [params.sharedId, params.parentId]
        );
        if (updated.rows.length > 0) {
          return mapSharedArtworkRow(updated.rows[0]);
        }
      }

      if (params.savedArtworkId) {
        const savedRes = await client.query(
          'SELECT * FROM saved_artworks WHERE id = $1 AND parent_id = $2 LIMIT 1',
          [params.savedArtworkId, params.parentId]
        );
        if (savedRes.rows.length > 0) {
          const saved = mapSavedArtworkRow(savedRes.rows[0]);
          const created = params.newSharedRecordFactory(saved);
          created.externalShareEnabled = true;
          const ins = await client.query(
            `INSERT INTO shared_artworks (
              id, parent_id, child_id, title, image_id, category_id, category_label,
              variant_seed, actions, share_token, external_share_enabled, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, TRUE, $11)
            RETURNING *`,
            [
              created.id,
              created.parentId,
              created.childId,
              created.title,
              created.imageId,
              created.categoryId,
              created.categoryLabel,
              created.variantSeed,
              JSON.stringify(created.actions),
              created.shareToken,
              created.createdAt,
            ]
          );
          return mapSharedArtworkRow(ins.rows[0]);
        }
      }
      return null;
    });
  }

  async getPublicSharedArtwork(shareToken: string): Promise<StoredSharedArtwork | null> {
    try {
      const res = await this.pool.query(
        'SELECT * FROM shared_artworks WHERE share_token = $1 AND external_share_enabled = TRUE LIMIT 1',
        [shareToken]
      );
      if (res.rows.length === 0) return null;
      return mapSharedArtworkRow(res.rows[0]);
    } catch (err) {
      throw wrapDbError(err, 'getPublicSharedArtwork');
    }
  }

  async listRegisteredDevices(parentId: string): Promise<StoredRegisteredDevice[]> {
    try {
      const res = await this.pool.query(
        'SELECT * FROM registered_devices WHERE parent_id = $1 ORDER BY registered_at DESC',
        [parentId]
      );
      return res.rows.map(mapRegisteredDeviceRow);
    } catch (err) {
      throw wrapDbError(err, 'listRegisteredDevices');
    }
  }

  async saveRegisteredDevices(devices: StoredRegisteredDevice[]): Promise<void> {
    if (devices.length === 0) return;
    await this.runInTransaction(async (client) => {
      for (const dev of devices) {
        await client.query(
          `INSERT INTO registered_devices (
            id, parent_id, child_id, install_id_hash, device_name, device_type,
            registered_at, last_used_at, status, revoked_at, session_version,
            session_token_hash, session_expires_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          ON CONFLICT (id) DO UPDATE SET
            child_id = EXCLUDED.child_id,
            install_id_hash = EXCLUDED.install_id_hash,
            device_name = EXCLUDED.device_name,
            device_type = EXCLUDED.device_type,
            last_used_at = EXCLUDED.last_used_at,
            status = EXCLUDED.status,
            revoked_at = EXCLUDED.revoked_at,
            session_version = EXCLUDED.session_version,
            session_token_hash = EXCLUDED.session_token_hash,
            session_expires_at = EXCLUDED.session_expires_at`,
          [
            dev.id,
            dev.parentId,
            dev.childId,
            dev.installIdHash,
            dev.deviceName,
            dev.deviceType,
            dev.registeredAt,
            dev.lastUsedAt,
            dev.status,
            dev.revokedAt ?? null,
            dev.sessionVersion,
            dev.sessionTokenHash || '',
            dev.sessionExpiresAt || 0,
          ]
        );
      }
    });
  }

  async touchDeviceSession(params: {
    deviceId: string;
    parentId: string;
    childId: string;
    lastUsedAt: string;
    sessionExpiresAt: number;
  }): Promise<void> {
    try {
      await this.pool.query(
        `UPDATE registered_devices
         SET last_used_at = $1, session_expires_at = $2
         WHERE id = $3 AND parent_id = $4 AND child_id = $5`,
        [
          params.lastUsedAt,
          params.sessionExpiresAt,
          params.deviceId,
          params.parentId,
          params.childId,
        ]
      );
    } catch (err) {
      throw wrapDbError(err, 'touchDeviceSession');
    }
  }

  async getAdminConfig(): Promise<StoredAdminConfig | null> {
    try {
      const res = await this.pool.query(
        "SELECT config_value FROM app_config WHERE config_key = 'admin_config' LIMIT 1"
      );
      if (res.rows.length === 0) return null;
      const val = parseJsonField<StoredAdminConfig | null>(res.rows[0].config_value, null);
      return val && typeof val.passcodeHash === 'string' ? val : null;
    } catch (err) {
      throw wrapDbError(err, 'getAdminConfig');
    }
  }

  async claimAdminConfig(config: StoredAdminConfig): Promise<boolean> {
    try {
      const res = await this.pool.query(
        `INSERT INTO app_config (config_key, config_value, updated_at)
         VALUES ('admin_config', $1::jsonb, NOW())
         ON CONFLICT (config_key) DO NOTHING
         RETURNING config_key`,
        [JSON.stringify(config)]
      );
      return res.rows.length > 0;
    } catch (err) {
      throw wrapDbError(err, 'claimAdminConfig');
    }
  }

  async deleteTestAccount(parentId: string): Promise<void> {
    try {
      await this.pool.query('DELETE FROM parents WHERE id = $1', [parentId]);
    } catch (err) {
      throw wrapDbError(err, 'deleteTestAccount');
    }
  }

  async readAnalyticsSnapshot(): Promise<PikkoAnalyticsData> {
    try {
      const [sessionsRes, eventsRes] = await Promise.all([
        this.pool.query(
          'SELECT * FROM analytics_visitor_sessions ORDER BY last_seen_at ASC'
        ),
        this.pool.query('SELECT * FROM analytics_events ORDER BY occurred_at ASC'),
      ]);

      const visitorSessions: VisitorSessionRecord[] = sessionsRes.rows.map((r) => ({
        visitorId: String(r.visitor_id),
        sessionId: String(r.session_id),
        firstSeenAt: toIsoString(r.first_seen_at),
        lastSeenAt: toIsoString(r.last_seen_at),
        dayKey: String(r.day_key),
        countryCode: String(r.country_code),
        countryName: String(r.country_name),
        deviceCategory: r.device_category as DeviceCategory,
        browserCategory: r.browser_category as BrowserCategory,
        referrerSource: r.referrer_source as ReferrerSource,
        pagesVisited: parseJsonField<string[]>(r.pages_visited, []),
        pageViewCount: Number(r.page_view_count || 1),
        consentGranted: Boolean(r.consent_granted),
        isReturningVisitor: Boolean(r.is_returning_visitor),
      }));

      const pageViewEvents: PageViewEventRecord[] = [];
      const registrationEvents: RegistrationEventRecord[] = [];
      const signInEvents: SignInEventRecord[] = [];
      const failedSignInEvents: FailedSignInEventRecord[] = [];

      for (const r of eventsRes.rows) {
        const type = String(r.event_type);
        if (type === 'page_view') {
          pageViewEvents.push({
            id: String(r.id),
            visitorId: String(r.visitor_id || ''),
            sessionId: String(r.session_id || ''),
            timestamp: toIsoString(r.occurred_at),
            dayKey: String(r.day_key),
            page: String(r.page || 'home'),
            countryCode: String(r.country_code),
            countryName: String(r.country_name),
            deviceCategory: (r.device_category as DeviceCategory) || 'Desktop',
            browserCategory: (r.browser_category as BrowserCategory) || 'Other',
            referrerSource: (r.referrer_source as ReferrerSource) || 'Direct',
          });
        } else if (type === 'registration') {
          registrationEvents.push({
            parentId: String(r.parent_id || ''),
            registeredAt: toIsoString(r.occurred_at),
            dayKey: String(r.day_key),
            countryCode: String(r.country_code),
            countryName: String(r.country_name),
            initialPlan: (r.initial_plan as RegistrationEventRecord['initialPlan']) || 'free',
          });
        } else if (type === 'sign_in') {
          signInEvents.push({
            id: String(r.id),
            parentId: String(r.parent_id || ''),
            signedInAt: toIsoString(r.occurred_at),
            dayKey: String(r.day_key),
            sessionId: String(r.session_id || ''),
            countryCode: String(r.country_code),
            countryName: String(r.country_name),
            deviceCategory: (r.device_category as DeviceCategory) || 'Desktop',
            browserCategory: (r.browser_category as BrowserCategory) || 'Other',
            subscriptionPlan: (r.subscription_plan as SignInEventRecord['subscriptionPlan']) || 'free',
          });
        } else if (type === 'failed_sign_in') {
          failedSignInEvents.push({
            id: String(r.id),
            attemptedAt: toIsoString(r.occurred_at),
            dayKey: String(r.day_key),
            emailMasked: String(r.email_masked || '***'),
            reason: String(r.reason || 'unknown'),
            countryCode: String(r.country_code),
            countryName: String(r.country_name),
            deviceCategory: (r.device_category as DeviceCategory) || 'Desktop',
          });
        }
      }

      return {
        visitorSessions,
        pageViewEvents,
        registrationEvents,
        signInEvents,
        failedSignInEvents,
      };
    } catch (err) {
      throw wrapDbError(err, 'readAnalyticsSnapshot');
    }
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
    const cutoffIso = new Date(Date.now() - MAX_RETENTION_DAYS * 86400_000).toISOString();
    await this.runInTransaction(async (client) => {
      const priorRes = await client.query(
        `SELECT 1 FROM analytics_visitor_sessions
         WHERE visitor_id = $1 AND session_id <> $2 LIMIT 1`,
        [params.visitorId, params.sessionId]
      );
      const isReturning = priorRes.rows.length > 0;

      const existing = await client.query(
        'SELECT pages_visited, page_view_count, consent_granted, country_code, country_name FROM analytics_visitor_sessions WHERE session_id = $1 FOR UPDATE',
        [params.sessionId]
      );

      if (existing.rows.length > 0) {
        const row = existing.rows[0];
        const pages = parseJsonField<string[]>(row.pages_visited, []);
        if (!pages.includes(params.page)) pages.push(params.page);
        const currentCc = String(row.country_code || 'ZZ');
        const nextCc =
          currentCc === 'LOCAL' || currentCc === 'ZZ' ? params.countryCode : currentCc;
        const nextCn =
          currentCc === 'LOCAL' || currentCc === 'ZZ'
            ? params.countryName
            : String(row.country_name || params.countryName);

        await client.query(
          `UPDATE analytics_visitor_sessions
           SET last_seen_at = $1,
               page_view_count = page_view_count + 1,
               consent_granted = consent_granted OR $2,
               pages_visited = $3::jsonb,
               country_code = $4,
               country_name = $5
           WHERE session_id = $6`,
          [
            params.nowIso,
            params.consentGranted,
            JSON.stringify(pages),
            nextCc,
            nextCn,
            params.sessionId,
          ]
        );
      } else {
        await client.query(
          `INSERT INTO analytics_visitor_sessions (
            session_id, visitor_id, first_seen_at, last_seen_at, day_key,
            country_code, country_name, device_category, browser_category,
            referrer_source, pages_visited, page_view_count, consent_granted, is_returning_visitor
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, 1, $12, $13)`,
          [
            params.sessionId,
            params.visitorId,
            params.nowIso,
            params.nowIso,
            params.dayKey,
            params.countryCode,
            params.countryName,
            params.deviceCategory,
            params.browserCategory,
            params.referrerSource,
            JSON.stringify([params.page]),
            params.consentGranted,
            isReturning,
          ]
        );
      }

      await client.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, visitor_id, session_id, page,
          country_code, country_name, device_category, browser_category, referrer_source
        ) VALUES ($1, 'page_view', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          params.pageViewEvent.id,
          params.dayKey,
          params.pageViewEvent.timestamp,
          params.visitorId,
          params.sessionId,
          params.page,
          params.countryCode,
          params.countryName,
          params.deviceCategory,
          params.browserCategory,
          params.referrerSource,
        ]
      );

      await client.query(
        `DELETE FROM analytics_events
         WHERE event_type <> 'registration' AND occurred_at < $1`,
        [cutoffIso]
      );
      await client.query('DELETE FROM analytics_visitor_sessions WHERE last_seen_at < $1', [
        cutoffIso,
      ]);
    });
  }

  async recordRegistrationEvent(event: RegistrationEventRecord): Promise<void> {
    try {
      await this.pool.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, parent_id, country_code, country_name, initial_plan
        ) VALUES ($1, 'registration', $2, $3, $4, $5, $6, $7)`,
        [
          `reg_${event.parentId}`,
          event.dayKey,
          event.registeredAt,
          event.parentId,
          event.countryCode,
          event.countryName,
          event.initialPlan,
        ]
      );
    } catch (err) {
      throw wrapDbError(err, 'recordRegistrationEvent');
    }
  }

  async recordSignInEvent(event: SignInEventRecord): Promise<void> {
    try {
      await this.pool.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, parent_id, session_id,
          country_code, country_name, device_category, browser_category, subscription_plan
        ) VALUES ($1, 'sign_in', $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          event.id,
          event.dayKey,
          event.signedInAt,
          event.parentId,
          event.sessionId,
          event.countryCode,
          event.countryName,
          event.deviceCategory,
          event.browserCategory,
          event.subscriptionPlan,
        ]
      );
    } catch (err) {
      throw wrapDbError(err, 'recordSignInEvent');
    }
  }

  async recordFailedSignInEvent(event: FailedSignInEventRecord): Promise<void> {
    try {
      await this.pool.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, email_masked, reason,
          country_code, country_name, device_category
        ) VALUES ($1, 'failed_sign_in', $2, $3, $4, $5, $6, $7, $8)`,
        [
          event.id,
          event.dayKey,
          event.attemptedAt,
          event.emailMasked,
          event.reason,
          event.countryCode,
          event.countryName,
          event.deviceCategory,
        ]
      );
    } catch (err) {
      throw wrapDbError(err, 'recordFailedSignInEvent');
    }
  }

  async readLibraryData(): Promise<PikkoLibraryData> {
    try {
      const [itemsRes, metaRes] = await Promise.all([
        this.pool.query('SELECT * FROM library_illustrations ORDER BY created_at DESC'),
        this.pool.query("SELECT config_value FROM app_config WHERE config_key = 'library_config'"),
      ]);

      const meta = metaRes.rows[0]?.config_value
        ? parseJsonField<{
            version?: number;
            categorySettings?: Record<RieCategoryId, CategoryFactorySetting>;
            factoryConfig?: FactoryRuntimeConfig;
            metrics?: FactoryMetrics;
          }>(metaRes.rows[0].config_value, {})
        : {};

      const categorySettings = {
        ...createDefaultCategorySettings(),
        ...(meta.categorySettings || {}),
      };
      const factoryConfig: FactoryRuntimeConfig = {
        ...createDefaultFactoryConfig(),
        ...(meta.factoryConfig || {}),
      };
      const metrics: FactoryMetrics = {
        ...createDefaultFactoryMetrics(),
        ...(meta.metrics || {}),
      };

      return {
        version: typeof meta.version === 'number' ? meta.version : 1,
        items: itemsRes.rows.map(mapLibraryRow),
        categorySettings,
        factoryConfig,
        metrics,
      };
    } catch (err) {
      throw wrapDbError(err, 'readLibraryData');
    }
  }

  async writeLibraryData(data: PikkoLibraryData): Promise<void> {
    await this.runInTransaction(async (client) => {
      const incomingIds = data.items.map((i) => i.imageId);
      if (incomingIds.length === 0) {
        await client.query('DELETE FROM library_illustrations');
      } else {
        await client.query(
          'DELETE FROM library_illustrations WHERE NOT (image_id = ANY($1::text[]))',
          [incomingIds]
        );
      }

      for (const item of data.items) {
        await client.query(
          `INSERT INTO library_illustrations (
            image_id, subject_key, variant_seed, fingerprint, geometry_hash,
            image_name, main_category, category_label, subcategory, tags,
            image_location, approval_status, action_description, age_complexity,
            recommended_outline_width, source, regions, details, generation_reason,
            assigned_count, last_assigned_at, custom_prompt, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10::jsonb,
            $11, $12, $13, $14,
            $15, $16, $17::jsonb, $18::jsonb, $19,
            $20, $21, $22, $23, $24
          )
          ON CONFLICT (image_id) DO UPDATE SET
            approval_status = EXCLUDED.approval_status,
            assigned_count = EXCLUDED.assigned_count,
            last_assigned_at = EXCLUDED.last_assigned_at,
            updated_at = EXCLUDED.updated_at`,
          [
            item.imageId,
            item.subjectKey,
            item.variantSeed,
            item.fingerprint,
            item.geometryHash,
            item.imageName,
            item.mainCategory,
            item.categoryLabel,
            item.subcategory,
            JSON.stringify(item.tags || []),
            item.imageLocation,
            item.approvalStatus,
            item.actionDescription,
            item.ageComplexity || '5-6',
            item.recommendedOutlineWidth,
            item.source || 'procedural-rie',
            JSON.stringify(item.regions),
            JSON.stringify(item.details || []),
            item.generationReason,
            item.assignedCount || 0,
            item.lastAssignedAt ?? null,
            item.customPrompt ?? null,
            item.createdAt,
            item.updatedAt,
          ]
        );
      }

      await client.query(
        `INSERT INTO app_config (config_key, config_value, updated_at)
         VALUES ('library_config', $1::jsonb, NOW())
         ON CONFLICT (config_key) DO UPDATE SET
           config_value = EXCLUDED.config_value,
           updated_at = NOW()`,
        [
          JSON.stringify({
            version: data.version,
            categorySettings: data.categorySettings,
            factoryConfig: data.factoryConfig,
            metrics: data.metrics,
          }),
        ]
      );
    });
  }

  async getLibraryMeta(): Promise<{
    categorySettings: Record<RieCategoryId, CategoryFactorySetting>;
    factoryConfig: FactoryRuntimeConfig;
    metrics: FactoryMetrics;
    nextScheduledTopUpAt: number;
  } | null> {
    try {
      const [metaRes, topupRes] = await Promise.all([
        this.pool.query("SELECT config_value FROM app_config WHERE config_key = 'library_config'"),
        this.pool.query(
          "SELECT config_value FROM app_config WHERE config_key = 'next_scheduled_topup_at'"
        ),
      ]);
      const meta = metaRes.rows[0]?.config_value
        ? parseJsonField<{
            categorySettings?: Record<RieCategoryId, CategoryFactorySetting>;
            factoryConfig?: FactoryRuntimeConfig;
            metrics?: FactoryMetrics;
          }>(metaRes.rows[0].config_value, {})
        : {};
      const nextRaw = topupRes.rows[0]?.config_value
        ? parseJsonField<{ timestampMs?: number }>(topupRes.rows[0].config_value, {})
        : {};

      return {
        categorySettings: {
          ...createDefaultCategorySettings(),
          ...(meta.categorySettings || {}),
        },
        factoryConfig: {
          ...createDefaultFactoryConfig(),
          ...(meta.factoryConfig || {}),
        },
        metrics: {
          ...createDefaultFactoryMetrics(),
          ...(meta.metrics || {}),
        },
        nextScheduledTopUpAt: Number(nextRaw.timestampMs || 0),
      };
    } catch (err) {
      throw wrapDbError(err, 'getLibraryMeta');
    }
  }

  async setNextScheduledTopUpAt(timestampMs: number): Promise<void> {
    try {
      await this.pool.query(
        `INSERT INTO app_config (config_key, config_value, updated_at)
         VALUES ('next_scheduled_topup_at', $1::jsonb, NOW())
         ON CONFLICT (config_key) DO UPDATE SET
           config_value = EXCLUDED.config_value,
           updated_at = NOW()`,
        [JSON.stringify({ timestampMs })]
      );
    } catch (err) {
      throw wrapDbError(err, 'setNextScheduledTopUpAt');
    }
  }
}
