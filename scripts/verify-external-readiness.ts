import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { HeadBucketCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { GMAIL_TOKEN_URL, PIKKO_CONTACT_EMAIL, getEmailConfigStatus } from '../server/emailService.ts';
import { normalizeDbSignature } from './migrate-to-external.ts';

dotenv.config({ quiet: true });

export type CheckStatus = 'PASS' | 'FAIL' | 'BLOCKED' | 'WARN';

export interface ReadinessCheckResult {
  id: string;
  category: 'env' | 'secrets' | 'database' | 'b2' | 'gmail' | 'github-backup' | 'render' | 'data';
  status: CheckStatus;
  summary: string;
  details?: Record<string, unknown>;
}

const RUNTIME_REQUIRED_VARS = [
  'APP_URL',
  'PIKKO_SESSION_SECRET',
  'PIKKO_ADMIN_PASSCODE',
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'OBJECT_STORAGE_PROVIDER',
  'B2_ENDPOINT',
  'B2_REGION',
  'B2_BUCKET_NAME',
  'B2_KEY_ID',
  'B2_APP_KEY',
  'B2_KEY_PREFIX',
  'EMAIL_PROVIDER',
  'GMAIL_CLIENT_ID',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
  'EMAIL_FROM_ADDRESS',
  'EMAIL_FROM_NAME',
  'EMAIL_REPLY_TO',
  'PIKKO_FREE_DAILY_ALLOWANCE',
] as const;

const BACKUP_REQUIRED_VARS = [
  'MIGRATION_DATABASE_URL',
  'PIKKO_BACKUP_ENCRYPTION_PASSPHRASE',
  'B2_BACKUP_BUCKET_NAME',
  'B2_BACKUP_ENDPOINT',
  'B2_BACKUP_REGION',
  'B2_BACKUP_KEY_ID',
  'B2_BACKUP_APP_KEY',
] as const;

const SENSITIVE_VAR_NAMES = new Set<string>([
  'PIKKO_SESSION_SECRET',
  'PIKKO_ADMIN_PASSCODE',
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'VERIFY_RESTORE_DATABASE_URL',
  'STAGING_DATABASE_URL',
  'B2_KEY_ID',
  'B2_APP_KEY',
  'B2_BACKUP_KEY_ID',
  'B2_BACKUP_APP_KEY',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
  'SMTP_PASS',
  'GMAIL_APP_PASSWORD',
  'PIKKO_BACKUP_ENCRYPTION_PASSPHRASE',
  'GEMINI_API_KEY',
]);

function maskPresence(name: string, env: NodeJS.ProcessEnv): string {
  const val = (env[name] || '').trim();
  if (!val) return 'MISSING';
  if (SENSITIVE_VAR_NAMES.has(name)) {
    return `SET (redacted, len=${val.length})`;
  }
  return `SET (${val})`;
}

function normalizeB2Endpoint(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function commandExists(cmd: string): boolean {
  try {
    execFileSync(cmd, ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function checkEnvVars(env: NodeJS.ProcessEnv, includeBackupEnv: boolean): ReadinessCheckResult {
  const runtimePresence: Record<string, string> = {};
  const missingRuntime: string[] = [];

  for (const key of RUNTIME_REQUIRED_VARS) {
    runtimePresence[key] = maskPresence(key, env);
    if (!(env[key] || '').trim()) {
      missingRuntime.push(key);
    }
  }

  const missingBackup: string[] = [];
  const backupPresence: Record<string, string> = {};
  if (includeBackupEnv) {
    for (const key of BACKUP_REQUIRED_VARS) {
      backupPresence[key] = maskPresence(key, env);
      if (!(env[key] || '').trim()) {
        missingBackup.push(key);
      }
    }
  }

  const sessionLen = (env.PIKKO_SESSION_SECRET || '').trim().length;
  const sessionNote =
    sessionLen > 0 && sessionLen < 32 ? 'PIKKO_SESSION_SECRET should be >= 32 characters.' : undefined;

  if (missingRuntime.length > 0 || missingBackup.length > 0) {
    return {
      id: 'required-env-vars',
      category: 'env',
      status: 'BLOCKED',
      summary: `Missing ${missingRuntime.length} runtime var(s)${
        includeBackupEnv ? ` and ${missingBackup.length} backup var(s)` : ''
      }.`,
      details: {
        missingRuntime,
        ...(includeBackupEnv ? { missingBackup } : {}),
        runtimePresence,
        ...(includeBackupEnv ? { backupPresence } : {}),
        ...(sessionNote ? { warning: sessionNote } : {}),
      },
    };
  }

  if (sessionNote) {
    return {
      id: 'required-env-vars',
      category: 'env',
      status: 'FAIL',
      summary: sessionNote,
      details: { runtimePresence },
    };
  }

  return {
    id: 'required-env-vars',
    category: 'env',
    status: 'PASS',
    summary: 'All required runtime environment variables are set and masked safely.',
    details: { runtimePresence, ...(includeBackupEnv ? { backupPresence } : {}) },
  };
}

const STAGING_B2_VARS = ['B2_ENDPOINT', 'B2_REGION', 'B2_BUCKET_NAME', 'B2_KEY_ID', 'B2_APP_KEY'] as const;

const STAGING_OPTIONAL_IGNORED_VARS = [
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'GMAIL_CLIENT_ID',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
  'PIKKO_SESSION_SECRET',
  'PIKKO_ADMIN_PASSCODE',
  'B2_BACKUP_BUCKET_NAME',
  'B2_BACKUP_ENDPOINT',
  'B2_BACKUP_REGION',
  'B2_BACKUP_KEY_ID',
  'B2_BACKUP_APP_KEY',
  'PIKKO_BACKUP_ENCRYPTION_PASSPHRASE',
] as const;

function resolveStagingUrl(env: NodeJS.ProcessEnv): { activeVar: string | null; url: string } {
  const stagingVal = (env.STAGING_DATABASE_URL || '').trim();
  if (stagingVal) return { activeVar: 'STAGING_DATABASE_URL', url: stagingVal };
  const verifyVal = (env.VERIFY_RESTORE_DATABASE_URL || '').trim();
  if (verifyVal) return { activeVar: 'VERIFY_RESTORE_DATABASE_URL', url: verifyVal };
  return { activeVar: null, url: '' };
}

function checkStagingEnvVars(env: NodeJS.ProcessEnv, privateUploadFiles: number): ReadinessCheckResult {
  const { activeVar, url } = resolveStagingUrl(env);
  const stagingPresence = {
    STAGING_DATABASE_URL: maskPresence('STAGING_DATABASE_URL', env),
    VERIFY_RESTORE_DATABASE_URL: maskPresence('VERIFY_RESTORE_DATABASE_URL', env),
  };

  const b2Presence: Record<string, string> = {};
  const missingB2: string[] = [];
  for (const key of STAGING_B2_VARS) {
    b2Presence[key] = maskPresence(key, env);
    if (!(env[key] || '').trim()) {
      missingB2.push(key);
    }
  }

  const baseDetails = {
    activeStagingVar: activeVar,
    stagingPresence,
    privateUploadFiles,
    b2RequiredForStaging: privateUploadFiles > 0,
    b2Presence,
    notRequiredForStaging: [...STAGING_OPTIONAL_IGNORED_VARS],
  };

  if (!url) {
    return {
      id: 'staging-env-vars',
      category: 'env',
      status: 'BLOCKED',
      summary:
        'Missing staging Neon URL: set VERIFY_RESTORE_DATABASE_URL (or STAGING_DATABASE_URL) to the direct (unpooled) pikko-restore-test connection string.',
      details: {
        ...baseDetails,
        missingRequiredForStaging: ['VERIFY_RESTORE_DATABASE_URL'],
        ...(privateUploadFiles > 0 && missingB2.length > 0 ? { missingB2Vars: missingB2 } : {}),
      },
    };
  }

  if (!/^postgres(ql)?:\/\//i.test(url)) {
    return {
      id: 'staging-env-vars',
      category: 'env',
      status: 'FAIL',
      summary: `${activeVar} must start with postgres:// or postgresql://.`,
      details: baseDetails,
    };
  }

  const sig = normalizeDbSignature(url);
  if (sig.isPoolerHost) {
    return {
      id: 'staging-env-vars',
      category: 'env',
      status: 'FAIL',
      summary: `${activeVar} must use the DIRECT (unpooled) Neon connection string for pikko-restore-test, not a -pooler host.`,
      details: { ...baseDetails, targetHost: sig.sanitizedHost },
    };
  }

  for (const prodVar of ['MIGRATION_DATABASE_URL', 'DATABASE_URL'] as const) {
    const prodRaw = (env[prodVar] || '').trim();
    if (!prodRaw) continue;
    const prodSig = normalizeDbSignature(prodRaw);
    if (prodSig.endpointSignature === sig.endpointSignature) {
      return {
        id: 'staging-env-vars',
        category: 'env',
        status: 'FAIL',
        summary: `Safety abort: ${activeVar} matches production ${prodVar} (${sig.sanitizedHost}). Staging must strictly target the isolated pikko-restore-test branch.`,
        details: { ...baseDetails, targetHost: sig.sanitizedHost },
      };
    }
  }

  if (privateUploadFiles > 0 && missingB2.length > 0) {
    return {
      id: 'staging-env-vars',
      category: 'env',
      status: 'BLOCKED',
      summary: `Detected ${privateUploadFiles} local file(s) in data/private-uploads/; missing ${missingB2.length} required B2 variable(s).`,
      details: {
        ...baseDetails,
        targetHost: sig.sanitizedHost,
        missingB2Vars: missingB2,
      },
    };
  }

  return {
    id: 'staging-env-vars',
    category: 'env',
    status: 'PASS',
    summary: `Staging environment ready (${activeVar} targets direct host ${sig.sanitizedHost}; ${
      privateUploadFiles > 0
        ? `B2 configured for ${privateUploadFiles} private upload file(s)`
        : '0 local private-uploads files so B2/Gmail/backup/production vars are not required'
    }).`,
    details: {
      ...baseDetails,
      targetHost: sig.sanitizedHost,
    },
  };
}

function checkRenderConfig(rootDir: string): ReadinessCheckResult {
  const renderPath = path.resolve(rootDir, 'render.yaml');
  if (!fs.existsSync(renderPath)) {
    return {
      id: 'render-blueprint',
      category: 'render',
      status: 'FAIL',
      summary: 'render.yaml is missing from repository root.',
    };
  }

  const raw = fs.readFileSync(renderPath, 'utf8');
  const requiredFragments = [
    'type: web',
    'runtime: node',
    'plan: free',
    'buildCommand: npm install --legacy-peer-deps && npm run build',
    'startCommand: NODE_ENV=production node server.ts',
    'healthCheckPath: /api/health',
    'key: NODE_ENV',
    'value: production',
    'key: OBJECT_STORAGE_PROVIDER',
    'value: b2',
    'key: EMAIL_PROVIDER',
    'value: gmail-api',
    `value: ${PIKKO_CONTACT_EMAIL}`,
    'key: PIKKO_FREE_DAILY_ALLOWANCE',
    'value: "5"',
  ];

  const missingFragments = requiredFragments.filter((frag) => !raw.includes(frag));
  const syncKeys = [...raw.matchAll(/-\s+key:\s+([A-Z0-9_]+)\s*\n\s+sync:\s+false/g)].map((m) => m[1]);

  if (missingFragments.length > 0) {
    return {
      id: 'render-blueprint',
      category: 'render',
      status: 'FAIL',
      summary: `render.yaml is missing expected Free-tier configuration entries (${missingFragments.length}).`,
      details: { missingFragments, syncFalseKeys: syncKeys },
    };
  }

  return {
    id: 'render-blueprint',
    category: 'render',
    status: 'PASS',
    summary: 'render.yaml is valid for Render Free Node.js web service deployment.',
    details: {
      plan: 'free',
      healthCheckPath: '/api/health',
      syncFalseKeys: syncKeys,
    },
  };
}

function checkGitHubBackupWorkflow(rootDir: string): ReadinessCheckResult {
  const wfPath = path.resolve(rootDir, '.github/workflows/encrypted-db-backup.yml');
  const restoreWfPath = path.resolve(rootDir, '.github/workflows/restore-test.yml');
  if (!fs.existsSync(wfPath)) {
    return {
      id: 'github-backup-workflow',
      category: 'github-backup',
      status: 'FAIL',
      summary: 'Missing .github/workflows/encrypted-db-backup.yml.',
    };
  }
  if (!fs.existsSync(restoreWfPath)) {
    return {
      id: 'github-backup-workflow',
      category: 'github-backup',
      status: 'FAIL',
      summary: 'Missing .github/workflows/restore-test.yml.',
    };
  }

  const raw = fs.readFileSync(wfPath, 'utf8');
  const restoreRaw = fs.readFileSync(restoreWfPath, 'utf8');
  const missingSecrets = BACKUP_REQUIRED_VARS.filter((s) => !raw.includes(`secrets.${s}`));
  const hasSchedule = raw.includes("cron: '0 3 * * *'");
  const hasDispatch = raw.includes('workflow_dispatch:');
  const hasAes256 = raw.includes('--cipher-algo AES256');
  const hasRoundTripCheck = raw.includes('sha256sum') && raw.includes('--decrypt');
  const hasPreBackupSchemaCheck =
    raw.includes("to_regclass('public.${tbl}')") && raw.includes('library_illustrations');
  const restoreHasIsolatedSecret =
    restoreRaw.includes('secrets.VERIFY_RESTORE_DATABASE_URL') &&
    restoreRaw.includes('verify-backup-restore.ts');
  const gpgInstalled = commandExists('gpg');

  if (
    missingSecrets.length > 0 ||
    !hasSchedule ||
    !hasDispatch ||
    !hasAes256 ||
    !hasRoundTripCheck ||
    !hasPreBackupSchemaCheck ||
    !restoreHasIsolatedSecret
  ) {
    return {
      id: 'github-backup-workflow',
      category: 'github-backup',
      status: 'FAIL',
      summary: 'GitHub Actions backup/restore workflows are missing required secrets, pre-backup schema checks, or isolated restore verification.',
      details: {
        missingSecrets,
        hasSchedule,
        hasDispatch,
        hasAes256,
        hasRoundTripCheck,
        hasPreBackupSchemaCheck,
        restoreHasIsolatedSecret,
        gpgInstalled,
      },
    };
  }

  return {
    id: 'github-backup-workflow',
    category: 'github-backup',
    status: 'PASS',
    summary: 'GitHub Actions encrypted backup and isolated restore workflows match required secrets, pre-backup table guards, and AES-256 verification.',
    details: {
      requiredBackupSecrets: [...BACKUP_REQUIRED_VARS],
      requiredRestoreTestSecrets: ['VERIFY_RESTORE_DATABASE_URL', 'PIKKO_BACKUP_ENCRYPTION_PASSPHRASE', 'B2_BACKUP_*'],
      scheduleUtc: '0 3 * * *',
      retentionCount: 30,
      localGpgInstalled: gpgInstalled,
      remoteSecretsNote: 'GitHub repository Secrets themselves must be verified in GitHub Settings -> Actions Secrets.',
    },
  };
}

function checkLocalDataBaseline(rootDir: string, env: NodeJS.ProcessEnv): ReadinessCheckResult {
  const dataDir = path.resolve(rootDir, env.PIKKO_DATA_DIR || './data');
  const requiredFiles = ['pikko-library.json'] as const;
  const optionalFiles = ['pikko-store.json', 'pikko-analytics.json'] as const;
  const summary: Record<string, unknown> = {
    dataDir,
    files: {},
    storeHistoricalContentsUnverified: false,
  };
  const fileMap = summary.files as Record<string, unknown>;
  let storeMissing = false;

  for (const name of [...requiredFiles, ...optionalFiles]) {
    const full = path.join(dataDir, name);
    const isRequired = (requiredFiles as readonly string[]).includes(name);
    if (!fs.existsSync(full)) {
      if (isRequired) {
        return {
          id: 'local-data-baseline',
          category: 'data',
          status: 'FAIL',
          summary: `Required local baseline file missing: ${full}`,
        };
      }
      if (name === 'pikko-store.json') {
        storeMissing = true;
        summary.storeHistoricalContentsUnverified = true;
        fileMap[name] = {
          present: false,
          optional: true,
          historicalContentsUnverified: true,
          note: 'pikko-store.json is absent on disk; treated as an empty in-memory store without modifying ./data/. Previous local parent registrations or saved artworks cannot be verified or ruled out from this directory.',
        };
      } else {
        fileMap[name] = { present: false, optional: true };
      }
      continue;
    }

    const buf = fs.readFileSync(full);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    let parsed: Record<string, unknown>;
    try {
      const rawParsed: unknown = JSON.parse(buf.toString('utf8'));
      if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
        throw new Error('expected top-level JSON object');
      }
      parsed = rawParsed as Record<string, unknown>;
    } catch (err) {
      return {
        id: 'local-data-baseline',
        category: 'data',
        status: 'FAIL',
        summary: `Invalid JSON in ${name}: ${err instanceof Error ? err.message : String(err)}`,
        details: { dataDir, file: full },
      };
    }

    fileMap[name] = {
      present: true,
      sizeBytes: buf.length,
      sha256,
      ...(name === 'pikko-store.json'
        ? {
            historicalContentsUnverified: false,
            parents: Array.isArray(parsed.parents) ? parsed.parents.length : 0,
            children: Array.isArray(parsed.children) ? parsed.children.length : 0,
            savedArtworks: Array.isArray(parsed.savedArtworks) ? parsed.savedArtworks.length : 0,
            sharedArtworks: Array.isArray(parsed.sharedArtworks) ? parsed.sharedArtworks.length : 0,
            registeredDevices: Array.isArray(parsed.registeredDevices) ? parsed.registeredDevices.length : 0,
          }
        : {}),
      ...(name === 'pikko-library.json'
        ? { items: Array.isArray(parsed.items) ? parsed.items.length : 0 }
        : {}),
    };
  }

  const uploadsDir = path.join(dataDir, 'private-uploads');
  const privateFiles = fs.existsSync(uploadsDir)
    ? fs.readdirSync(uploadsDir, { withFileTypes: true }).filter((e) => e.isFile()).length
    : 0;
  summary.privateUploadFiles = privateFiles;

  if (storeMissing) {
    return {
      id: 'local-data-baseline',
      category: 'data',
      status: 'WARN',
      summary:
        'Local ./data/ inspected read-only without modification; pikko-store.json is absent on disk (represented as an empty in-memory store; historical contents unverified).',
      details: summary,
    };
  }

  return {
    id: 'local-data-baseline',
    category: 'data',
    status: 'PASS',
    summary: 'Local ./data/ JSON files and checksums verified read-only without modification.',
    details: summary,
  };
}

async function checkDatabaseConnectivity(env: NodeJS.ProcessEnv): Promise<ReadinessCheckResult> {
  const pooledUrl = (env.DATABASE_URL || '').trim();
  const directUrl = (env.MIGRATION_DATABASE_URL || '').trim();
  if (!pooledUrl && !directUrl) {
    return {
      id: 'neon-database',
      category: 'database',
      status: 'BLOCKED',
      summary: 'Skipped live Neon check: DATABASE_URL and MIGRATION_DATABASE_URL are not set.',
    };
  }

  const details: Record<string, unknown> = {
    pooledUrlUsesPoolerHost: pooledUrl ? pooledUrl.includes('-pooler.') : null,
    pooledUrlRequiresSsl: pooledUrl ? pooledUrl.includes('sslmode=require') : null,
    directUrlProvided: Boolean(directUrl),
    directUrlAvoidsPoolerHost: directUrl ? !directUrl.includes('-pooler.') : null,
  };

  for (const entry of [
    { label: 'pooled', url: pooledUrl },
    { label: 'direct', url: directUrl },
  ]) {
    if (!entry.url) continue;
    const pool = new Pool({ connectionString: entry.url, max: 1, connectionTimeoutMillis: 12_000 });
    try {
      const pingRes = await pool.query('SELECT 1 AS ok, current_database() AS db_name');
      const tablesRes = await pool.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
      );
      const fkRes = await pool.query(
        "SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY' AND constraint_name LIKE 'fk_%'"
      );
      const tableNames = new Set(tablesRes.rows.map((r) => String(r.table_name)));
      let libraryIllustrationsCount: number | null = null;
      if (tableNames.has('library_illustrations')) {
        const libCntRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM library_illustrations');
        libraryIllustrationsCount = Number(libCntRes.rows[0]?.cnt || 0);
      }
      details[entry.label] = {
        connected: Number(pingRes.rows[0]?.ok) === 1,
        databaseName: pingRes.rows[0]?.db_name,
        publicTableCount: tablesRes.rows.length,
        compositeOwnerFkCount: fkRes.rows.length,
        libraryIllustrationsCount,
      };
    } catch (err) {
      return {
        id: 'neon-database',
        category: 'database',
        status: 'FAIL',
        summary: `Neon PostgreSQL (${entry.label}) connection failed: ${
          err instanceof Error ? err.message : 'connection error'
        }`,
        details,
      };
    } finally {
      await pool.end().catch(() => undefined);
    }
  }

  if (!pooledUrl || !directUrl) {
    return {
      id: 'neon-database',
      category: 'database',
      status: 'WARN',
      summary: 'Connected to provided Neon URL, but both DATABASE_URL (pooled) and MIGRATION_DATABASE_URL (direct) should be verified.',
      details,
    };
  }

  return {
    id: 'neon-database',
    category: 'database',
    status: 'PASS',
    summary: 'Neon PostgreSQL pooled and direct connections succeeded (read-only).',
    details,
  };
}

async function checkStagingDatabaseConnectivity(env: NodeJS.ProcessEnv): Promise<ReadinessCheckResult> {
  const { activeVar, url } = resolveStagingUrl(env);
  if (!url) {
    return {
      id: 'neon-staging-database',
      category: 'database',
      status: 'BLOCKED',
      summary: 'Skipped live Neon staging check: VERIFY_RESTORE_DATABASE_URL (or STAGING_DATABASE_URL) is not set.',
    };
  }

  if (!/^postgres(ql)?:\/\//i.test(url)) {
    return {
      id: 'neon-staging-database',
      category: 'database',
      status: 'FAIL',
      summary: `${activeVar} is not a valid PostgreSQL connection string.`,
    };
  }

  const sig = normalizeDbSignature(url);
  if (sig.isPoolerHost) {
    return {
      id: 'neon-staging-database',
      category: 'database',
      status: 'FAIL',
      summary: `Refused live connection: ${activeVar} uses a -pooler host instead of the direct pikko-restore-test connection string.`,
      details: { targetHost: sig.sanitizedHost },
    };
  }

  for (const prodVar of ['MIGRATION_DATABASE_URL', 'DATABASE_URL'] as const) {
    const prodRaw = (env[prodVar] || '').trim();
    if (!prodRaw) continue;
    const prodSig = normalizeDbSignature(prodRaw);
    if (prodSig.endpointSignature === sig.endpointSignature) {
      return {
        id: 'neon-staging-database',
        category: 'database',
        status: 'FAIL',
        summary: `Refused live connection: ${activeVar} matches production ${prodVar} (${sig.sanitizedHost}).`,
        details: { targetHost: sig.sanitizedHost },
      };
    }
  }

  const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 12_000 });
  try {
    const pingRes = await pool.query('SELECT 1 AS ok, current_database() AS db_name');
    const tablesRes = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
    );
    const fkRes = await pool.query(
      "SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY' AND constraint_name LIKE 'fk_%'"
    );
    const tableNames = new Set(tablesRes.rows.map((r) => String(r.table_name)));
    let libraryIllustrationsCount: number | null = null;
    if (tableNames.has('library_illustrations')) {
      const libCntRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM library_illustrations');
      libraryIllustrationsCount = Number(libCntRes.rows[0]?.cnt || 0);
    }
    return {
      id: 'neon-staging-database',
      category: 'database',
      status: 'PASS',
      summary: `Connected read-only to isolated Neon staging host ${sig.sanitizedHost} (${tablesRes.rows.length} public table(s) currently present).`,
      details: {
        activeStagingVar: activeVar,
        targetHost: sig.sanitizedHost,
        directUrlAvoidsPoolerHost: !sig.isPoolerHost,
        requiresSsl: url.includes('sslmode=require'),
        connected: Number(pingRes.rows[0]?.ok) === 1,
        databaseName: pingRes.rows[0]?.db_name,
        publicTableCount: tablesRes.rows.length,
        compositeOwnerFkCount: fkRes.rows.length,
        libraryIllustrationsCount,
      },
    };
  } catch (err) {
    return {
      id: 'neon-staging-database',
      category: 'database',
      status: 'FAIL',
      summary: `Neon PostgreSQL staging connection failed (${sig.sanitizedHost}): ${
        err instanceof Error ? err.message : 'connection error'
      }`,
      details: { activeStagingVar: activeVar, targetHost: sig.sanitizedHost },
    };
  } finally {
    await pool.end().catch(() => undefined);
  }
}

async function checkB2Access(env: NodeJS.ProcessEnv): Promise<ReadinessCheckResult> {
  const endpoint = (env.B2_ENDPOINT || '').trim();
  const region = (env.B2_REGION || '').trim();
  const bucketName = (env.B2_BUCKET_NAME || '').trim();
  const keyId = (env.B2_KEY_ID || '').trim();
  const appKey = (env.B2_APP_KEY || '').trim();
  const prefix = (env.B2_KEY_PREFIX || 'private-avatars').trim().replace(/^\/+|\/+$/g, '');

  if (!endpoint || !region || !bucketName || !keyId || !appKey) {
    return {
      id: 'backblaze-b2',
      category: 'b2',
      status: 'BLOCKED',
      summary: 'Skipped live B2 check: B2_ENDPOINT, B2_REGION, B2_BUCKET_NAME, B2_KEY_ID, or B2_APP_KEY is missing.',
    };
  }

  const client = new S3Client({
    endpoint: normalizeB2Endpoint(endpoint),
    region,
    forcePathStyle: true,
    credentials: { accessKeyId: keyId, secretAccessKey: appKey },
  });

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucketName }));
    const listRes = await client.send(
      new ListObjectsV2Command({ Bucket: bucketName, Prefix: prefix ? `${prefix}/` : undefined, MaxKeys: 5 })
    );
    return {
      id: 'backblaze-b2',
      category: 'b2',
      status: 'PASS',
      summary: `Backblaze B2 private bucket "${bucketName}" reachable with read/list authorization.`,
      details: {
        bucketName,
        region,
        prefix,
        sampledObjectCount: listRes.KeyCount ?? 0,
      },
    };
  } catch (err) {
    return {
      id: 'backblaze-b2',
      category: 'b2',
      status: 'FAIL',
      summary: `Backblaze B2 private bucket access failed: ${
        err instanceof Error ? err.message : 'B2 error'
      }`,
      details: { bucketName, region, prefix },
    };
  }
}

async function checkGmailRefresh(env: NodeJS.ProcessEnv): Promise<ReadinessCheckResult> {
  const status = getEmailConfigStatus(env);
  if (status.provider !== 'gmail-api' || !status.configured) {
    return {
      id: 'gmail-oauth',
      category: 'gmail',
      status: 'BLOCKED',
      summary: `Skipped live Gmail API OAuth check (provider=${status.provider}, missing=${status.missingEnvVars.join(', ') || 'none'}).`,
      details: { expectedSender: PIKKO_CONTACT_EMAIL },
    };
  }

  const body = new URLSearchParams({
    client_id: (env.GMAIL_CLIENT_ID || '').trim(),
    client_secret: (env.GMAIL_CLIENT_SECRET || '').trim(),
    refresh_token: (env.GMAIL_REFRESH_TOKEN || '').trim(),
    grant_type: 'refresh_token',
  }).toString();

  try {
    const resp = await fetch(GMAIL_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      const invalidGrant = text.includes('invalid_grant');
      return {
        id: 'gmail-oauth',
        category: 'gmail',
        status: 'FAIL',
        summary: invalidGrant
          ? 'Gmail OAuth refresh failed with invalid_grant (token expired/revoked; ensure OAuth Consent Screen is Published to Production).'
          : `Gmail OAuth token refresh failed with HTTP ${resp.status}.`,
        details: { fromAddress: status.fromAddress },
      };
    }

    const parsed = (await resp.json()) as { access_token?: unknown; expires_in?: unknown; scope?: unknown };
    if (typeof parsed.access_token !== 'string' || !parsed.access_token) {
      return {
        id: 'gmail-oauth',
        category: 'gmail',
        status: 'FAIL',
        summary: 'Gmail OAuth token endpoint returned HTTP 200 without an access_token.',
      };
    }

    return {
      id: 'gmail-oauth',
      category: 'gmail',
      status: 'PASS',
      summary: `Gmail API OAuth token refresh succeeded cleanly for ${status.fromAddress} (token redacted).`,
      details: {
        fromAddress: status.fromAddress,
        replyTo: status.replyTo,
        expiresInSeconds: parsed.expires_in ?? 3600,
        hasGmailSendScope:
          typeof parsed.scope === 'string' ? parsed.scope.includes('gmail.send') : 'unknown',
      },
    };
  } catch (err) {
    return {
      id: 'gmail-oauth',
      category: 'gmail',
      status: 'FAIL',
      summary: `Gmail OAuth HTTPS request failed: ${err instanceof Error ? err.message : 'network error'}`,
    };
  }
}

function assertNoSecretLeaks(serializedReport: string, env: NodeJS.ProcessEnv): ReadinessCheckResult {
  const leakedNames: string[] = [];
  for (const key of SENSITIVE_VAR_NAMES) {
    const val = (env[key] || '').trim();
    if (val.length >= 6 && serializedReport.includes(val)) {
      leakedNames.push(key);
    }
  }
  if (leakedNames.length > 0) {
    return {
      id: 'secret-leak-guard',
      category: 'secrets',
      status: 'FAIL',
      summary: `Detected raw secret material in report output for: ${leakedNames.join(', ')}`,
    };
  }
  return {
    id: 'secret-leak-guard',
    category: 'secrets',
    status: 'PASS',
    summary: 'Verified zero configured secret values appear in diagnostic output.',
  };
}

export async function runExternalReadinessChecks(options: {
  rootDir?: string;
  env?: NodeJS.ProcessEnv;
  localOnly?: boolean;
  stagingOnly?: boolean;
  includeBackupEnv?: boolean;
} = {}) {
  const rootDir = path.resolve(options.rootDir || process.cwd());
  const env = options.env || process.env;
  const stagingOnly = Boolean(options.stagingOnly);

  const baselineCheck = checkLocalDataBaseline(rootDir, env);
  const privateUploadFiles = Number(
    (baselineCheck.details as { privateUploadFiles?: number } | undefined)?.privateUploadFiles || 0
  );

  const checks: ReadinessCheckResult[] = [
    baselineCheck,
    checkRenderConfig(rootDir),
    checkGitHubBackupWorkflow(rootDir),
    stagingOnly
      ? checkStagingEnvVars(env, privateUploadFiles)
      : checkEnvVars(env, Boolean(options.includeBackupEnv)),
  ];

  if (!options.localOnly) {
    if (stagingOnly) {
      checks.push(await checkStagingDatabaseConnectivity(env));
      const allB2VarsSet = STAGING_B2_VARS.every((k) => Boolean((env[k] || '').trim()));
      if (privateUploadFiles > 0 || allB2VarsSet) {
        checks.push(await checkB2Access(env));
      } else {
        checks.push({
          id: 'backblaze-b2',
          category: 'b2',
          status: 'PASS',
          summary: 'Skipped live B2 check for staging: 0 local private-uploads files present (B2 not required).',
          details: { privateUploadFiles: 0, requiredForStaging: false },
        });
      }
    } else {
      checks.push(await checkDatabaseConnectivity(env));
      checks.push(await checkB2Access(env));
      checks.push(await checkGmailRefresh(env));
    }
  }

  const interimJson = JSON.stringify(checks);
  checks.push(assertNoSecretLeaks(interimJson, env));

  const counts = {
    pass: checks.filter((c) => c.status === 'PASS').length,
    fail: checks.filter((c) => c.status === 'FAIL').length,
    blocked: checks.filter((c) => c.status === 'BLOCKED').length,
    warn: checks.filter((c) => c.status === 'WARN').length,
  };

  const dbCheckId = stagingOnly ? 'neon-staging-database' : 'neon-database';

  return {
    checkedAt: new Date().toISOString(),
    localOnly: Boolean(options.localOnly),
    stagingOnly,
    counts,
    readyForDryRun:
      counts.fail === 0 &&
      checks.find((c) => c.id === dbCheckId)?.status === 'PASS' &&
      checks.find((c) => c.id === 'backblaze-b2')?.status === 'PASS',
    checks,
  };
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const localOnly = args.has('--local-only');
  const stagingOnly = args.has('--staging-only');
  const includeBackupEnv = args.has('--include-backup-env');
  const requireLive = args.has('--require-live');

  const report = await runExternalReadinessChecks({
    localOnly,
    stagingOnly,
    includeBackupEnv,
  });

  console.log(JSON.stringify(report, null, 2));

  if (report.counts.fail > 0) {
    process.exit(1);
  }
  if (requireLive && report.counts.blocked > 0) {
    process.exit(2);
  }
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  main().catch((err) => {
    console.error('[PIKKO Readiness Error]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
