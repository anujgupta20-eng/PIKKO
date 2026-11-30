import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { readAnalyticsStore } from '../server/analyticsStore.ts';
import type { PikkoAnalyticsData } from '../server/analyticsStore.ts';
import { readLibraryStore } from '../server/illustrationFactory.ts';
import type { PikkoLibraryData } from '../server/illustrationFactory.ts';
import { B2ObjectStorage, resolveB2ConfigFromEnv } from '../server/storage/objectStorage.ts';
import type { ObjectStorageAdapter, S3ClientLike } from '../server/storage/objectStorage.ts';
import type {
  PgClientLike,
  PgPoolLike,
  PgQueryResultRow,
  PikkoStoreData,
} from '../server/storage/types.ts';

dotenv.config({ quiet: true });

export interface MigrationOptions {
  dataDir?: string;
  backupDir?: string;
  databaseUrl?: string;
  dryRun?: boolean;
  verifyOnly?: boolean;
  poolOverride?: PgPoolLike;
  objectStorageOverride?: ObjectStorageAdapter;
  s3ClientOverride?: S3ClientLike;
  env?: NodeJS.ProcessEnv;
}

export interface MigrationSummary {
  dryRun: boolean;
  verifyOnly: boolean;
  backupPath?: string;
  sourceCounts: {
    parents: number;
    children: number;
    dailyAllocations: number;
    savedArtworks: number;
    sharedArtworks: number;
    registeredDevices: number;
    libraryIllustrations: number;
    visitorSessions: number;
    analyticsEvents: number;
    privateFiles: number;
  };
  insertedCounts: {
    parents: number;
    usedPinTokens: number;
    children: number;
    dailyAllocations: number;
    savedArtworks: number;
    sharedArtworks: number;
    registeredDevices: number;
    libraryIllustrations: number;
    visitorSessions: number;
    analyticsEvents: number;
    b2Uploaded: number;
  };
  verifiedExistingCounts: {
    parents: number;
    children: number;
    savedArtworks: number;
    sharedArtworks: number;
    registeredDevices: number;
    libraryIllustrations: number;
    b2AlreadyPresent: number;
  };
  postVerification: {
    compositeOwnershipViolations: number;
    sharedLinksVerified: number;
    b2ObjectsVerified: number;
    libraryCount: number;
  };
}

function sha256Buffer(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isoNorm(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : val;
  }
  return String(val);
}

function parseJsonVal<T>(val: unknown, fallback: T): T {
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

function readJsonStoreSafe(dataDir: string): PikkoStoreData {
  const storePath = path.resolve(dataDir, 'pikko-store.json');
  if (!fs.existsSync(storePath)) {
    return {
      parents: [],
      children: [],
      savedArtworks: [],
      sharedArtworks: [],
      registeredDevices: [],
    };
  }
  const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8')) as Partial<PikkoStoreData>;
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
}

function listPrivateUploadFiles(dataDir: string): { filename: string; fullPath: string; buffer: Buffer; sha256: string; contentType: string }[] {
  const uploadsDir = path.resolve(dataDir, 'private-uploads');
  if (!fs.existsSync(uploadsDir)) return [];
  const entries = fs.readdirSync(uploadsDir, { withFileTypes: true });
  const files: { filename: string; fullPath: string; buffer: Buffer; sha256: string; contentType: string }[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = path.resolve(uploadsDir, entry.name);
    const buffer = fs.readFileSync(fullPath);
    const ext = path.extname(entry.name).toLowerCase();
    const contentType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    files.push({
      filename: entry.name,
      fullPath,
      buffer,
      sha256: sha256Buffer(buffer),
      contentType,
    });
  }
  return files;
}

function createPreMigrationSnapshot(dataDir: string, explicitBackupDir?: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupBase = explicitBackupDir
    ? path.resolve(explicitBackupDir)
    : path.resolve(path.dirname(path.resolve(dataDir)), '.migration-backups', timestamp);

  fs.mkdirSync(backupBase, { recursive: true });
  const manifestEntries: { relativePath: string; sizeBytes: number; sha256: string }[] = [];

  for (const jsonName of ['pikko-store.json', 'pikko-analytics.json', 'pikko-library.json']) {
    const src = path.resolve(dataDir, jsonName);
    if (fs.existsSync(src)) {
      const buf = fs.readFileSync(src);
      const dest = path.resolve(backupBase, jsonName);
      fs.writeFileSync(dest, buf);
      manifestEntries.push({
        relativePath: jsonName,
        sizeBytes: buf.length,
        sha256: sha256Buffer(buf),
      });
    }
  }

  const privateFiles = listPrivateUploadFiles(dataDir);
  if (privateFiles.length > 0) {
    const uploadsBackupDir = path.resolve(backupBase, 'private-uploads');
    fs.mkdirSync(uploadsBackupDir, { recursive: true });
    for (const f of privateFiles) {
      fs.writeFileSync(path.resolve(uploadsBackupDir, f.filename), f.buffer);
      manifestEntries.push({
        relativePath: `private-uploads/${f.filename}`,
        sizeBytes: f.buffer.length,
        sha256: f.sha256,
      });
    }
  }

  const manifest = {
    createdAt: new Date().toISOString(),
    sourceDir: path.resolve(dataDir),
    files: manifestEntries,
  };
  fs.writeFileSync(path.resolve(backupBase, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  return backupBase;
}

function validateSourceIntegrity(
  store: PikkoStoreData,
  privateFiles: { filename: string }[]
): void {
  const parentIds = new Set(store.parents.map((p) => p.id));
  const childPairs = new Set<string>();
  const uploadedSet = new Set(privateFiles.map((f) => f.filename));

  for (const child of store.children) {
    if (!parentIds.has(child.parentId)) {
      throw new Error(
        `Source data integrity error: child ${child.id} references missing parent ${child.parentId}.`
      );
    }
    childPairs.add(`${child.parentId}::${child.id}`);
    if (child.pictureFile && !uploadedSet.has(child.pictureFile)) {
      throw new Error(
        `Source data integrity error: child ${child.id} references missing local avatar file ${child.pictureFile}.`
      );
    }
  }

  for (const saved of store.savedArtworks) {
    if (!childPairs.has(`${saved.parentId}::${saved.childId}`)) {
      throw new Error(
        `Source ownership integrity error: saved artwork ${saved.id} has mismatched parent/child pair (${saved.parentId} / ${saved.childId}).`
      );
    }
  }

  for (const shared of store.sharedArtworks) {
    if (!childPairs.has(`${shared.parentId}::${shared.childId}`)) {
      throw new Error(
        `Source ownership integrity error: shared artwork ${shared.id} has mismatched parent/child pair (${shared.parentId} / ${shared.childId}).`
      );
    }
  }

  for (const dev of store.registeredDevices) {
    if (!childPairs.has(`${dev.parentId}::${dev.childId}`)) {
      throw new Error(
        `Source ownership integrity error: registered device ${dev.id} has mismatched parent/child pair (${dev.parentId} / ${dev.childId}).`
      );
    }
  }
}

function assertFieldsMatch(
  table: string,
  recordId: string,
  checks: Array<{ field: string; incoming: unknown; existing: unknown }>
): void {
  const mismatched: string[] = [];
  for (const c of checks) {
    if (c.incoming !== c.existing) {
      mismatched.push(c.field);
    }
  }
  if (mismatched.length > 0) {
    throw new Error(
      `Migration aborted: discrepancy detected in "${table}" for record "${recordId}" on fields [${mismatched.join(', ')}]. Resolve the conflict before retrying (silent skip is disabled).`
    );
  }
}

async function runSqlMigrationTx(
  client: PgClientLike,
  store: PikkoStoreData,
  analytics: PikkoAnalyticsData,
  library: PikkoLibraryData,
  schemaSql: string
): Promise<{
  insertedCounts: MigrationSummary['insertedCounts'];
  verifiedExistingCounts: Omit<MigrationSummary['verifiedExistingCounts'], 'b2AlreadyPresent'>;
}> {
  await client.query(schemaSql);

  const insertedCounts: MigrationSummary['insertedCounts'] = {
    parents: 0,
    usedPinTokens: 0,
    children: 0,
    dailyAllocations: 0,
    savedArtworks: 0,
    sharedArtworks: 0,
    registeredDevices: 0,
    libraryIllustrations: 0,
    visitorSessions: 0,
    analyticsEvents: 0,
    b2Uploaded: 0,
  };

  const verifiedExistingCounts = {
    parents: 0,
    children: 0,
    savedArtworks: 0,
    sharedArtworks: 0,
    registeredDevices: 0,
    libraryIllustrations: 0,
  };

  // 1. Parents
  const existingParentsRes = await client.query('SELECT * FROM parents');
  const existingParentsById = new Map<string, PgQueryResultRow>();
  const existingParentsByEmail = new Map<string, PgQueryResultRow>();
  for (const row of existingParentsRes.rows) {
    existingParentsById.set(String(row.id), row);
    existingParentsByEmail.set(String(row.email).trim().toLowerCase(), row);
  }

  for (const parent of store.parents) {
    const emailConflict = existingParentsByEmail.get(parent.email.trim().toLowerCase());
    if (emailConflict && String(emailConflict.id) !== parent.id) {
      throw new Error(
        `Migration aborted: email uniqueness discrepancy in "parents" for incoming id "${parent.id}" (already bound to "${String(emailConflict.id)}").`
      );
    }
    const existing = existingParentsById.get(parent.id);
    if (existing) {
      assertFieldsMatch('parents', parent.id, [
        { field: 'email_lower', incoming: parent.email.trim().toLowerCase(), existing: String(existing.email).trim().toLowerCase() },
        { field: 'password_hash', incoming: parent.passwordHash, existing: String(existing.password_hash) },
        { field: 'subscription_plan', incoming: parent.subscriptionPlan, existing: String(existing.subscription_plan) },
        { field: 'created_at', incoming: isoNorm(parent.createdAt), existing: isoNorm(existing.created_at) },
      ]);
      verifiedExistingCounts.parents += 1;
    } else {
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
        )`,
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
      insertedCounts.parents += 1;
    }

    if (Array.isArray(parent.usedPinResetTokenHashes) && parent.usedPinResetTokenHashes.length > 0) {
      const existingUsedRes = await client.query(
        'SELECT token_hash FROM used_pin_reset_tokens WHERE parent_id = $1',
        [parent.id]
      );
      const usedSet = new Set(existingUsedRes.rows.map((r) => String(r.token_hash)));
      for (const tokenHash of parent.usedPinResetTokenHashes) {
        if (!usedSet.has(tokenHash)) {
          await client.query(
            'INSERT INTO used_pin_reset_tokens (parent_id, token_hash) VALUES ($1, $2)',
            [parent.id, tokenHash]
          );
          insertedCounts.usedPinTokens += 1;
        }
      }
    }
  }

  // 2. Children & Daily Allocations
  const existingChildrenRes = await client.query('SELECT * FROM children');
  const existingChildrenById = new Map(existingChildrenRes.rows.map((r) => [String(r.id), r]));
  const existingDailyRes = await client.query('SELECT * FROM child_daily_allocations');
  const existingDailyByPair = new Map(
    existingDailyRes.rows.map((r) => [`${String(r.parent_id)}::${String(r.child_id)}`, r])
  );

  for (const child of store.children) {
    const existing = existingChildrenById.get(child.id);
    if (existing) {
      assertFieldsMatch('children', child.id, [
        { field: 'parent_id', incoming: child.parentId, existing: String(existing.parent_id) },
        { field: 'child_name', incoming: child.childName, existing: String(existing.child_name) },
        { field: 'age_group', incoming: child.ageGroup, existing: String(existing.age_group) },
        { field: 'picture_file', incoming: child.pictureFile ?? null, existing: existing.picture_file ?? null },
        { field: 'created_at', incoming: isoNorm(child.createdAt), existing: isoNorm(existing.created_at) },
      ]);
      verifiedExistingCounts.children += 1;
    } else {
      await client.query(
        `INSERT INTO children (
          id, parent_id, child_name, age_group, picture_file, picture_mime,
          custom_colors, interests, favorite_categories, music_preferences,
          recent_daily_image_ids, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12)`,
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
      insertedCounts.children += 1;
    }

    if (child.dailyAllocation) {
      const pairKey = `${child.parentId}::${child.id}`;
      const existingDaily = existingDailyByPair.get(pairKey);
      if (existingDaily) {
        assertFieldsMatch('child_daily_allocations', pairKey, [
          { field: 'date_key', incoming: child.dailyAllocation.dateKey, existing: String(existingDaily.date_key) },
          { field: 'timezone', incoming: child.dailyAllocation.timezone, existing: String(existingDaily.timezone) },
        ]);
      } else {
        await client.query(
          `INSERT INTO child_daily_allocations (
            parent_id, child_id, date_key, timezone, items, accessed_image_ids
          ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
          [
            child.parentId,
            child.id,
            child.dailyAllocation.dateKey,
            child.dailyAllocation.timezone,
            JSON.stringify(child.dailyAllocation.items || []),
            JSON.stringify(child.dailyAllocation.accessedImageIds || []),
          ]
        );
        insertedCounts.dailyAllocations += 1;
      }
    }
  }

  // 3. Saved Artworks
  const existingSavedRes = await client.query('SELECT * FROM saved_artworks');
  const existingSavedById = new Map(existingSavedRes.rows.map((r) => [String(r.id), r]));
  for (const saved of store.savedArtworks) {
    const existing = existingSavedById.get(saved.id);
    if (existing) {
      assertFieldsMatch('saved_artworks', saved.id, [
        { field: 'parent_id', incoming: saved.parentId, existing: String(existing.parent_id) },
        { field: 'child_id', incoming: saved.childId, existing: String(existing.child_id) },
        { field: 'image_id', incoming: saved.imageId, existing: String(existing.image_id) },
        { field: 'title', incoming: saved.title, existing: String(existing.title) },
        { field: 'updated_at', incoming: isoNorm(saved.updatedAt), existing: isoNorm(existing.updated_at) },
      ]);
      verifiedExistingCounts.savedArtworks += 1;
    } else {
      await client.query(
        `INSERT INTO saved_artworks (
          id, parent_id, child_id, title, image_id, category_id, variant_seed, actions, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
        [
          saved.id,
          saved.parentId,
          saved.childId,
          saved.title,
          saved.imageId,
          saved.categoryId,
          saved.variantSeed,
          JSON.stringify(saved.actions || []),
          saved.createdAt,
          saved.updatedAt,
        ]
      );
      insertedCounts.savedArtworks += 1;
    }
  }

  // 4. Shared Artworks
  const existingSharedRes = await client.query('SELECT * FROM shared_artworks');
  const existingSharedById = new Map(existingSharedRes.rows.map((r) => [String(r.id), r]));
  const existingSharedByToken = new Map(existingSharedRes.rows.map((r) => [String(r.share_token), r]));
  for (const shared of store.sharedArtworks) {
    const tokenConflict = existingSharedByToken.get(shared.shareToken);
    if (tokenConflict && String(tokenConflict.id) !== shared.id) {
      throw new Error(
        `Migration aborted: share_token uniqueness discrepancy in "shared_artworks" for record "${shared.id}".`
      );
    }
    const existing = existingSharedById.get(shared.id);
    if (existing) {
      assertFieldsMatch('shared_artworks', shared.id, [
        { field: 'parent_id', incoming: shared.parentId, existing: String(existing.parent_id) },
        { field: 'child_id', incoming: shared.childId, existing: String(existing.child_id) },
        { field: 'share_token', incoming: shared.shareToken, existing: String(existing.share_token) },
        { field: 'external_share_enabled', incoming: Boolean(shared.externalShareEnabled), existing: Boolean(existing.external_share_enabled) },
      ]);
      verifiedExistingCounts.sharedArtworks += 1;
    } else {
      await client.query(
        `INSERT INTO shared_artworks (
          id, parent_id, child_id, title, image_id, category_id, category_label,
          variant_seed, actions, share_token, external_share_enabled, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)`,
        [
          shared.id,
          shared.parentId,
          shared.childId,
          shared.title,
          shared.imageId,
          shared.categoryId,
          shared.categoryLabel,
          shared.variantSeed,
          JSON.stringify(shared.actions || []),
          shared.shareToken,
          Boolean(shared.externalShareEnabled),
          shared.createdAt,
        ]
      );
      insertedCounts.sharedArtworks += 1;
    }
  }

  // 5. Registered Devices
  const existingDevicesRes = await client.query('SELECT * FROM registered_devices');
  const existingDevicesById = new Map(existingDevicesRes.rows.map((r) => [String(r.id), r]));
  for (const dev of store.registeredDevices) {
    const existing = existingDevicesById.get(dev.id);
    if (existing) {
      assertFieldsMatch('registered_devices', dev.id, [
        { field: 'parent_id', incoming: dev.parentId, existing: String(existing.parent_id) },
        { field: 'child_id', incoming: dev.childId, existing: String(existing.child_id) },
        { field: 'install_id_hash', incoming: dev.installIdHash, existing: String(existing.install_id_hash) },
        { field: 'status', incoming: dev.status, existing: String(existing.status) },
        { field: 'session_version', incoming: dev.sessionVersion, existing: Number(existing.session_version) },
      ]);
      verifiedExistingCounts.registeredDevices += 1;
    } else {
      await client.query(
        `INSERT INTO registered_devices (
          id, parent_id, child_id, install_id_hash, device_name, device_type,
          registered_at, last_used_at, status, revoked_at, session_version,
          session_token_hash, session_expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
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
          dev.sessionVersion || 1,
          dev.sessionTokenHash || '',
          dev.sessionExpiresAt || 0,
        ]
      );
      insertedCounts.registeredDevices += 1;
    }
  }

  // 6. Admin Config & Library Config
  if (store.adminConfig?.passcodeHash) {
    const adminRes = await client.query(
      "SELECT config_value FROM app_config WHERE config_key = 'admin_config'"
    );
    if (adminRes.rows.length > 0) {
      const existingAdmin = parseJsonVal<{ passcodeHash?: string }>(adminRes.rows[0].config_value, {});
      assertFieldsMatch('app_config', 'admin_config', [
        { field: 'passcodeHash', incoming: store.adminConfig.passcodeHash, existing: existingAdmin.passcodeHash || '' },
      ]);
    } else {
      await client.query(
        "INSERT INTO app_config (config_key, config_value, updated_at) VALUES ('admin_config', $1::jsonb, NOW())",
        [JSON.stringify(store.adminConfig)]
      );
    }
  }

  const libCfgRes = await client.query(
    "SELECT config_value FROM app_config WHERE config_key = 'library_config'"
  );
  const incomingLibCfg = {
    version: library.version,
    categorySettings: library.categorySettings,
    factoryConfig: library.factoryConfig,
    metrics: library.metrics,
  };
  if (libCfgRes.rows.length > 0) {
    const existingCfg = parseJsonVal<Record<string, unknown>>(libCfgRes.rows[0].config_value, {});
    assertFieldsMatch('app_config', 'library_config', [
      { field: 'version', incoming: Number(incomingLibCfg.version), existing: Number(existingCfg.version) },
      { field: 'factoryConfig', incoming: JSON.stringify(incomingLibCfg.factoryConfig), existing: JSON.stringify(existingCfg.factoryConfig || {}) },
    ]);
  } else {
    await client.query(
      "INSERT INTO app_config (config_key, config_value, updated_at) VALUES ('library_config', $1::jsonb, NOW())",
      [JSON.stringify(incomingLibCfg)]
    );
  }

  // 7. Library Illustrations
  const existingLibRes = await client.query('SELECT * FROM library_illustrations');
  const existingLibById = new Map(existingLibRes.rows.map((r) => [String(r.image_id), r]));
  const existingLibByFp = new Map(existingLibRes.rows.map((r) => [String(r.fingerprint), r]));
  const existingLibByGeo = new Map(existingLibRes.rows.map((r) => [String(r.geometry_hash), r]));

  for (const item of library.items) {
    const fpConflict = existingLibByFp.get(item.fingerprint);
    if (fpConflict && String(fpConflict.image_id) !== item.imageId) {
      throw new Error(
        `Migration aborted: fingerprint uniqueness discrepancy in "library_illustrations" for "${item.imageId}".`
      );
    }
    const geoConflict = existingLibByGeo.get(item.geometryHash);
    if (geoConflict && String(geoConflict.image_id) !== item.imageId) {
      throw new Error(
        `Migration aborted: geometry_hash uniqueness discrepancy in "library_illustrations" for "${item.imageId}".`
      );
    }
    const existing = existingLibById.get(item.imageId);
    if (existing) {
      assertFieldsMatch('library_illustrations', item.imageId, [
        { field: 'fingerprint', incoming: item.fingerprint, existing: String(existing.fingerprint) },
        { field: 'geometry_hash', incoming: item.geometryHash, existing: String(existing.geometry_hash) },
        { field: 'main_category', incoming: item.mainCategory, existing: String(existing.main_category) },
        { field: 'approval_status', incoming: item.approvalStatus, existing: String(existing.approval_status) },
      ]);
      verifiedExistingCounts.libraryIllustrations += 1;
    } else {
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
        )`,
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
      insertedCounts.libraryIllustrations += 1;
    }
  }

  // 8. Analytics Visitor Sessions
  const existingSessRes = await client.query('SELECT * FROM analytics_visitor_sessions');
  const existingSessById = new Map(existingSessRes.rows.map((r) => [String(r.session_id), r]));
  for (const sess of analytics.visitorSessions) {
    const existing = existingSessById.get(sess.sessionId);
    if (existing) {
      assertFieldsMatch('analytics_visitor_sessions', sess.sessionId, [
        { field: 'visitor_id', incoming: sess.visitorId, existing: String(existing.visitor_id) },
        { field: 'day_key', incoming: sess.dayKey, existing: String(existing.day_key) },
        { field: 'page_view_count', incoming: sess.pageViewCount, existing: Number(existing.page_view_count) },
      ]);
    } else {
      await client.query(
        `INSERT INTO analytics_visitor_sessions (
          session_id, visitor_id, first_seen_at, last_seen_at, day_key,
          country_code, country_name, device_category, browser_category,
          referrer_source, pages_visited, page_view_count, consent_granted, is_returning_visitor
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14)`,
        [
          sess.sessionId,
          sess.visitorId,
          sess.firstSeenAt,
          sess.lastSeenAt,
          sess.dayKey,
          sess.countryCode,
          sess.countryName,
          sess.deviceCategory,
          sess.browserCategory,
          sess.referrerSource,
          JSON.stringify(sess.pagesVisited || []),
          sess.pageViewCount || 1,
          Boolean(sess.consentGranted),
          Boolean(sess.isReturningVisitor),
        ]
      );
      insertedCounts.visitorSessions += 1;
    }
  }

  // 9. Analytics Events
  const existingEvRes = await client.query('SELECT id, event_type, day_key FROM analytics_events');
  const existingEvById = new Map(existingEvRes.rows.map((r) => [String(r.id), r]));

  for (const pv of analytics.pageViewEvents) {
    const existing = existingEvById.get(pv.id);
    if (existing) {
      assertFieldsMatch('analytics_events', pv.id, [
        { field: 'event_type', incoming: 'page_view', existing: String(existing.event_type) },
        { field: 'day_key', incoming: pv.dayKey, existing: String(existing.day_key) },
      ]);
    } else {
      await client.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, visitor_id, session_id, page,
          country_code, country_name, device_category, browser_category, referrer_source
        ) VALUES ($1, 'page_view', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          pv.id,
          pv.dayKey,
          pv.timestamp,
          pv.visitorId,
          pv.sessionId,
          pv.page,
          pv.countryCode,
          pv.countryName,
          pv.deviceCategory,
          pv.browserCategory,
          pv.referrerSource,
        ]
      );
      insertedCounts.analyticsEvents += 1;
    }
  }

  for (const reg of analytics.registrationEvents) {
    const evId = `reg_${reg.parentId}`;
    const existing = existingEvById.get(evId);
    if (existing) {
      assertFieldsMatch('analytics_events', evId, [
        { field: 'event_type', incoming: 'registration', existing: String(existing.event_type) },
        { field: 'day_key', incoming: reg.dayKey, existing: String(existing.day_key) },
      ]);
    } else {
      await client.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, parent_id, country_code, country_name, initial_plan
        ) VALUES ($1, 'registration', $2, $3, $4, $5, $6, $7)`,
        [
          evId,
          reg.dayKey,
          reg.registeredAt,
          reg.parentId,
          reg.countryCode,
          reg.countryName,
          reg.initialPlan,
        ]
      );
      insertedCounts.analyticsEvents += 1;
    }
  }

  for (const si of analytics.signInEvents) {
    const existing = existingEvById.get(si.id);
    if (existing) {
      assertFieldsMatch('analytics_events', si.id, [
        { field: 'event_type', incoming: 'sign_in', existing: String(existing.event_type) },
        { field: 'day_key', incoming: si.dayKey, existing: String(existing.day_key) },
      ]);
    } else {
      await client.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, parent_id, session_id,
          country_code, country_name, device_category, browser_category, subscription_plan
        ) VALUES ($1, 'sign_in', $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          si.id,
          si.dayKey,
          si.signedInAt,
          si.parentId,
          si.sessionId,
          si.countryCode,
          si.countryName,
          si.deviceCategory,
          si.browserCategory,
          si.subscriptionPlan,
        ]
      );
      insertedCounts.analyticsEvents += 1;
    }
  }

  for (const fsEv of analytics.failedSignInEvents) {
    const existing = existingEvById.get(fsEv.id);
    if (existing) {
      assertFieldsMatch('analytics_events', fsEv.id, [
        { field: 'event_type', incoming: 'failed_sign_in', existing: String(existing.event_type) },
        { field: 'day_key', incoming: fsEv.dayKey, existing: String(existing.day_key) },
      ]);
    } else {
      await client.query(
        `INSERT INTO analytics_events (
          id, event_type, day_key, occurred_at, email_masked, reason,
          country_code, country_name, device_category
        ) VALUES ($1, 'failed_sign_in', $2, $3, $4, $5, $6, $7, $8)`,
        [
          fsEv.id,
          fsEv.dayKey,
          fsEv.attemptedAt,
          fsEv.emailMasked,
          fsEv.reason,
          fsEv.countryCode,
          fsEv.countryName,
          fsEv.deviceCategory,
        ]
      );
      insertedCounts.analyticsEvents += 1;
    }
  }

  return { insertedCounts, verifiedExistingCounts };
}

async function verifyExternalTarget(
  pool: PgPoolLike,
  objectStorage: ObjectStorageAdapter,
  store: PikkoStoreData,
  library: PikkoLibraryData,
  privateFiles: { filename: string; buffer: Buffer; sha256: string }[]
): Promise<MigrationSummary['postVerification']> {
  const tables = [
    { name: 'parents', expectedIds: store.parents.map((p) => p.id), idCol: 'id' },
    { name: 'children', expectedIds: store.children.map((c) => c.id), idCol: 'id' },
    { name: 'saved_artworks', expectedIds: store.savedArtworks.map((a) => a.id), idCol: 'id' },
    { name: 'shared_artworks', expectedIds: store.sharedArtworks.map((s) => s.id), idCol: 'id' },
    { name: 'registered_devices', expectedIds: store.registeredDevices.map((d) => d.id), idCol: 'id' },
    { name: 'library_illustrations', expectedIds: library.items.map((i) => i.imageId), idCol: 'image_id' },
  ];

  for (const tbl of tables) {
    const res = await pool.query(`SELECT ${tbl.idCol} AS id FROM ${tbl.name}`);
    const existingSet = new Set(res.rows.map((r) => String(r.id)));
    for (const id of tbl.expectedIds) {
      if (!existingSet.has(id)) {
        throw new Error(`Post-migration verification failed: "${tbl.name}" is missing expected record "${id}".`);
      }
    }
  }

  // Verify composite parent_id + child_id ownership joins return 0 violations
  const ownershipChecks = [
    'SELECT COUNT(*)::int AS cnt FROM child_daily_allocations d LEFT JOIN children c ON c.parent_id = d.parent_id AND c.id = d.child_id WHERE c.id IS NULL',
    'SELECT COUNT(*)::int AS cnt FROM saved_artworks s LEFT JOIN children c ON c.parent_id = s.parent_id AND c.id = s.child_id WHERE c.id IS NULL',
    'SELECT COUNT(*)::int AS cnt FROM shared_artworks s LEFT JOIN children c ON c.parent_id = s.parent_id AND c.id = s.child_id WHERE c.id IS NULL',
    'SELECT COUNT(*)::int AS cnt FROM registered_devices d LEFT JOIN children c ON c.parent_id = d.parent_id AND c.id = d.child_id WHERE c.id IS NULL',
  ];
  let violations = 0;
  for (const sql of ownershipChecks) {
    const res = await pool.query(sql);
    violations += Number(res.rows[0]?.cnt || 0);
  }
  if (violations > 0) {
    throw new Error(`Post-migration verification failed: found ${violations} composite ownership violation(s).`);
  }

  // Verify every external share link resolves cleanly
  let sharedLinksVerified = 0;
  for (const shared of store.sharedArtworks) {
    if (!shared.externalShareEnabled) continue;
    const res = await pool.query(
      'SELECT id FROM shared_artworks WHERE share_token = $1 AND external_share_enabled = TRUE',
      [shared.shareToken]
    );
    if (res.rows.length === 0) {
      throw new Error(`Post-migration verification failed: external share artwork ${shared.id} did not resolve.`);
    }
    sharedLinksVerified += 1;
  }

  // Verify library illustrations count
  const libCountRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM library_illustrations');
  const libraryCount = Number(libCountRes.rows[0]?.cnt || 0);

  // Verify private objects in B2
  let b2ObjectsVerified = 0;
  for (const file of privateFiles) {
    const head = await objectStorage.headObject(file.filename);
    if (!head.exists || head.sizeBytes !== file.buffer.length || (head.sha256 && head.sha256 !== file.sha256)) {
      throw new Error(
        `Post-migration B2 verification failed for object "${file.filename}".`
      );
    }
    b2ObjectsVerified += 1;
  }

  return {
    compositeOwnershipViolations: violations,
    sharedLinksVerified,
    b2ObjectsVerified,
    libraryCount,
  };
}

export async function runExternalMigration(options: MigrationOptions = {}): Promise<MigrationSummary> {
  const env = options.env || process.env;
  const dataDir = path.resolve(options.dataDir || env.PIKKO_DATA_DIR || './data');
  const dryRun = Boolean(options.dryRun);
  const verifyOnly = Boolean(options.verifyOnly);

  const store = readJsonStoreSafe(dataDir);
  const analytics = readAnalyticsStore(dataDir);
  const library = readLibraryStore(dataDir);
  const privateFiles = listPrivateUploadFiles(dataDir);

  validateSourceIntegrity(store, privateFiles);

  const sourceCounts: MigrationSummary['sourceCounts'] = {
    parents: store.parents.length,
    children: store.children.length,
    dailyAllocations: store.children.filter((c) => Boolean(c.dailyAllocation)).length,
    savedArtworks: store.savedArtworks.length,
    sharedArtworks: store.sharedArtworks.length,
    registeredDevices: store.registeredDevices.length,
    libraryIllustrations: library.items.length,
    visitorSessions: analytics.visitorSessions.length,
    analyticsEvents:
      analytics.pageViewEvents.length +
      analytics.registrationEvents.length +
      analytics.signInEvents.length +
      analytics.failedSignInEvents.length,
    privateFiles: privateFiles.length,
  };

  const backupPath = !dryRun && !verifyOnly ? createPreMigrationSnapshot(dataDir, options.backupDir) : undefined;

  const dbUrl = (options.databaseUrl || env.MIGRATION_DATABASE_URL || env.DATABASE_URL || '').trim();
  if (!options.poolOverride && !dbUrl) {
    throw new Error('MIGRATION_DATABASE_URL (or DATABASE_URL) is required to run migration.');
  }

  const objectStorage: ObjectStorageAdapter =
    options.objectStorageOverride ||
    new B2ObjectStorage(resolveB2ConfigFromEnv(env), options.s3ClientOverride);

  const pool: PgPoolLike =
    options.poolOverride ||
    new Pool({
      connectionString: dbUrl,
      max: 4,
      connectionTimeoutMillis: 15_000,
    });
  const shouldClosePool = !options.poolOverride;

  try {
    if (dryRun) {
      return {
        dryRun: true,
        verifyOnly: false,
        sourceCounts,
        insertedCounts: {
          parents: 0,
          usedPinTokens: 0,
          children: 0,
          dailyAllocations: 0,
          savedArtworks: 0,
          sharedArtworks: 0,
          registeredDevices: 0,
          libraryIllustrations: 0,
          visitorSessions: 0,
          analyticsEvents: 0,
          b2Uploaded: 0,
        },
        verifiedExistingCounts: {
          parents: 0,
          children: 0,
          savedArtworks: 0,
          sharedArtworks: 0,
          registeredDevices: 0,
          libraryIllustrations: 0,
          b2AlreadyPresent: 0,
        },
        postVerification: {
          compositeOwnershipViolations: 0,
          sharedLinksVerified: 0,
          b2ObjectsVerified: 0,
          libraryCount: 0,
        },
      };
    }

    if (verifyOnly) {
      const postVerification = await verifyExternalTarget(
        pool,
        objectStorage,
        store,
        library,
        privateFiles
      );
      return {
        dryRun: false,
        verifyOnly: true,
        sourceCounts,
        insertedCounts: {
          parents: 0,
          usedPinTokens: 0,
          children: 0,
          dailyAllocations: 0,
          savedArtworks: 0,
          sharedArtworks: 0,
          registeredDevices: 0,
          libraryIllustrations: 0,
          visitorSessions: 0,
          analyticsEvents: 0,
          b2Uploaded: 0,
        },
        verifiedExistingCounts: {
          parents: store.parents.length,
          children: store.children.length,
          savedArtworks: store.savedArtworks.length,
          sharedArtworks: store.sharedArtworks.length,
          registeredDevices: store.registeredDevices.length,
          libraryIllustrations: library.items.length,
          b2AlreadyPresent: privateFiles.length,
        },
        postVerification,
      };
    }

    const schemaSql = fs.readFileSync(
      path.resolve(process.cwd(), 'server/storage/schema.sql'),
      'utf8'
    );

    const client = await pool.connect();
    let txResult: {
      insertedCounts: MigrationSummary['insertedCounts'];
      verifiedExistingCounts: Omit<MigrationSummary['verifiedExistingCounts'], 'b2AlreadyPresent'>;
    };
    try {
      await client.query('BEGIN');
      txResult = await runSqlMigrationTx(client, store, analytics, library, schemaSql);
      await client.query('COMMIT');
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      client.release();
    }

    // Upload private-uploads/* to Backblaze B2 with SHA-256 verification
    let b2Uploaded = 0;
    let b2AlreadyPresent = 0;
    for (const file of privateFiles) {
      const head = await objectStorage.headObject(file.filename);
      if (head.exists) {
        if (head.sizeBytes !== file.buffer.length || (head.sha256 && head.sha256 !== file.sha256)) {
          throw new Error(
            `Migration aborted: object storage discrepancy for key "${file.filename}" (size/SHA-256 mismatch).`
          );
        }
        b2AlreadyPresent += 1;
      } else {
        await objectStorage.putObject({
          objectKey: file.filename,
          buffer: file.buffer,
          contentType: file.contentType,
        });
        const verifyHead = await objectStorage.headObject(file.filename);
        if (
          !verifyHead.exists ||
          verifyHead.sizeBytes !== file.buffer.length ||
          (verifyHead.sha256 && verifyHead.sha256 !== file.sha256)
        ) {
          throw new Error(
            `Migration aborted: uploaded B2 object "${file.filename}" failed post-upload integrity verification.`
          );
        }
        b2Uploaded += 1;
      }
    }

    txResult.insertedCounts.b2Uploaded = b2Uploaded;
    const postVerification = await verifyExternalTarget(
      pool,
      objectStorage,
      store,
      library,
      privateFiles
    );

    return {
      dryRun: false,
      verifyOnly: false,
      backupPath,
      sourceCounts,
      insertedCounts: txResult.insertedCounts,
      verifiedExistingCounts: {
        ...txResult.verifiedExistingCounts,
        b2AlreadyPresent,
      },
      postVerification,
    };
  } finally {
    if (shouldClosePool) {
      await pool.end();
    }
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let dataDir: string | undefined;
  let backupDir: string | undefined;
  let dryRun = false;
  let verifyOnly = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--verify-only') verifyOnly = true;
    else if (arg === '--data-dir' && args[i + 1]) {
      dataDir = args[i + 1];
      i += 1;
    } else if (arg === '--backup-dir' && args[i + 1]) {
      backupDir = args[i + 1];
      i += 1;
    }
  }

  const summary = await runExternalMigration({
    dataDir,
    backupDir,
    dryRun,
    verifyOnly,
  });

  console.log(JSON.stringify(summary, null, 2));
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  main().catch((err) => {
    console.error('[PIKKO Migration Error]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
