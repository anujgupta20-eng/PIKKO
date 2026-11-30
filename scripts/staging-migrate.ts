import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import type { ObjectStorageAdapter, S3ClientLike } from '../server/storage/objectStorage.ts';
import type { PgPoolLike } from '../server/storage/types.ts';
import {
  normalizeDbSignature,
  runExternalMigration,
  type MigrationSummary,
} from './migrate-to-external.ts';
import { runExternalReadinessChecks } from './verify-external-readiness.ts';

const B2_STAGING_VARS = [
  'B2_ENDPOINT',
  'B2_REGION',
  'B2_BUCKET_NAME',
  'B2_KEY_ID',
  'B2_APP_KEY',
] as const;

const B2_SENSITIVE_VARS = new Set<string>(['B2_KEY_ID', 'B2_APP_KEY']);

const REDACT_ENV_KEYS = [
  'VERIFY_RESTORE_DATABASE_URL',
  'STAGING_DATABASE_URL',
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'PIKKO_SESSION_SECRET',
  'PIKKO_ADMIN_PASSCODE',
  'B2_KEY_ID',
  'B2_APP_KEY',
  'B2_BACKUP_KEY_ID',
  'B2_BACKUP_APP_KEY',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
  'PIKKO_BACKUP_ENCRYPTION_PASSPHRASE',
] as const;

export interface StagingRunnerOptions {
  rootDir?: string;
  dataDir?: string;
  envFilePath?: string;
  backupDir?: string;
  dryRunOnly?: boolean;
  verifyOnly?: boolean;
  env?: NodeJS.ProcessEnv;
  poolOverride?: PgPoolLike;
  objectStorageOverride?: ObjectStorageAdapter;
  s3ClientOverride?: S3ClientLike;
  interactiveInput?: (promptLabel: string, sensitive?: boolean) => Promise<string>;
}

interface DataChecksumSnapshot {
  files: Record<string, { present: boolean; sha256: string | null; sizeBytes: number }>;
  privateFiles: Array<{ filename: string; sha256: string; sizeBytes: number }>;
}

function sha256File(filePath: string): { sha256: string; sizeBytes: number } {
  const buf = fs.readFileSync(filePath);
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    sizeBytes: buf.length,
  };
}

export function captureDataSnapshotReadOnly(dataDir: string): DataChecksumSnapshot {
  const resolved = path.resolve(dataDir);
  const files: DataChecksumSnapshot['files'] = {};
  for (const name of ['pikko-store.json', 'pikko-library.json', 'pikko-analytics.json']) {
    const full = path.join(resolved, name);
    if (fs.existsSync(full)) {
      const info = sha256File(full);
      files[name] = { present: true, sha256: info.sha256, sizeBytes: info.sizeBytes };
    } else {
      files[name] = { present: false, sha256: null, sizeBytes: 0 };
    }
  }

  const uploadsDir = path.join(resolved, 'private-uploads');
  const privateFiles: DataChecksumSnapshot['privateFiles'] = [];
  if (fs.existsSync(uploadsDir)) {
    const entries = fs
      .readdirSync(uploadsDir, { withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => e.name)
      .sort();
    for (const filename of entries) {
      const info = sha256File(path.join(uploadsDir, filename));
      privateFiles.push({ filename, sha256: info.sha256, sizeBytes: info.sizeBytes });
    }
  }

  return { files, privateFiles };
}

function assertDataPreserved(
  before: DataChecksumSnapshot,
  after: DataChecksumSnapshot
): { preserved: boolean; differences: string[] } {
  const differences: string[] = [];
  for (const key of Object.keys(before.files)) {
    const b = before.files[key];
    const a = after.files[key];
    if (b.present !== a.present || b.sha256 !== a.sha256 || b.sizeBytes !== a.sizeBytes) {
      differences.push(`data/${key} modified during execution`);
    }
  }
  if (before.privateFiles.length !== after.privateFiles.length) {
    differences.push('data/private-uploads file count changed');
  } else {
    for (let i = 0; i < before.privateFiles.length; i += 1) {
      const b = before.privateFiles[i];
      const a = after.privateFiles[i];
      if (!a || b.filename !== a.filename || b.sha256 !== a.sha256 || b.sizeBytes !== a.sizeBytes) {
        differences.push(`data/private-uploads/${b.filename} changed`);
      }
    }
  }
  return { preserved: differences.length === 0, differences };
}

export function assertGitignoreProtectsEnv(rootDir: string): void {
  const gitignorePath = path.resolve(rootDir, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    throw new Error('Safety abort: .gitignore is missing; refusing to write or load .env secrets.');
  }
  const lines = fs
    .readFileSync(gitignorePath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const protectsEnv = lines.some((line) => line === '.env' || line === '.env*' || line === '.env.*');
  if (!protectsEnv) {
    throw new Error('Safety abort: .gitignore does not ignore .env files. Add ".env*" to .gitignore first.');
  }
}

function formatEnvValue(raw: string): string {
  const escaped = raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

export function upsertEnvFileVars(envFilePath: string, updates: Record<string, string>): void {
  const resolved = path.resolve(envFilePath);
  const exists = fs.existsSync(resolved);
  const existingContent = exists ? fs.readFileSync(resolved, 'utf8') : '';
  const eol = existingContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = existingContent ? existingContent.split(/\r?\n/) : [];

  for (const [key, rawValue] of Object.entries(updates)) {
    const cleanVal = rawValue.trim();
    const formatted = `${key}=${formatEnvValue(cleanVal)}`;
    const lineRegex = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`);
    const idx = lines.findIndex((l) => lineRegex.test(l));
    if (idx >= 0) {
      lines[idx] = formatted;
    } else {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      if (!exists && lines.length === 0) {
        lines.push('# Local PIKKO environment (gitignored; staging branch only)');
      }
      lines.push(formatted);
    }
  }

  let output = lines.join(eol);
  if (!output.endsWith(eol)) {
    output += eol;
  }

  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, output, { encoding: 'utf8', mode: 0o600 });
  if (process.platform !== 'win32') {
    try {
      fs.chmodSync(resolved, 0o600);
    } catch {
      // ignore chmod failures on restricted filesystems
    }
  }
}

export function validateStagingUrlOrThrow(
  rawUrl: string,
  env: NodeJS.ProcessEnv
): { sanitizedHost: string; databaseName: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Staging Neon URL cannot be empty.');
  }
  if (!/^postgres(ql)?:\/\//i.test(trimmed)) {
    throw new Error('Staging Neon URL must begin with postgres:// or postgresql://.');
  }

  let databaseName = 'unknown';
  try {
    const parsed = new URL(trimmed);
    databaseName = parsed.pathname.replace(/^\/+/, '') || 'postgres';
  } catch {
    throw new Error('Staging Neon URL could not be parsed as a valid URL.');
  }

  const sig = normalizeDbSignature(trimmed);
  if (sig.isPoolerHost) {
    throw new Error(
      'Refused pooled host (-pooler.): use the DIRECT (unpooled) Neon connection string for pikko-restore-test.'
    );
  }

  for (const prodVar of ['MIGRATION_DATABASE_URL', 'DATABASE_URL'] as const) {
    const prodRaw = (env[prodVar] || '').trim();
    if (!prodRaw) continue;
    const prodSig = normalizeDbSignature(prodRaw);
    if (prodSig.endpointSignature === sig.endpointSignature) {
      throw new Error(
        `Safety abort: entered URL matches production ${prodVar} (${sig.sanitizedHost}). Only pikko-restore-test is permitted.`
      );
    }
  }

  return { sanitizedHost: sig.sanitizedHost, databaseName };
}

function defaultInteractivePrompt(): (promptLabel: string) => Promise<string> {
  return async (promptLabel: string) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      const answer = await rl.question(promptLabel);
      return answer.trim();
    } finally {
      rl.close();
    }
  };
}

function assertNoSecretsInString(text: string, env: NodeJS.ProcessEnv): void {
  for (const key of REDACT_ENV_KEYS) {
    const val = (env[key] || '').trim();
    if (val.length >= 6 && text.includes(val)) {
      throw new Error(`Security guard triggered: raw value of ${key} appeared in output.`);
    }
  }
}

export async function runStagingMigrationWorkflow(options: StagingRunnerOptions = {}) {
  const rootDir = path.resolve(options.rootDir || process.cwd());
  const envFilePath = path.resolve(options.envFilePath || path.join(rootDir, '.env'));
  assertGitignoreProtectsEnv(rootDir);

  const fileEnv: Record<string, string> = fs.existsSync(envFilePath)
    ? dotenv.parse(fs.readFileSync(envFilePath, 'utf8'))
    : {};

  const effectiveEnv: NodeJS.ProcessEnv = {
    ...fileEnv,
    ...(options.env || process.env),
  };

  // Explicit env vars passed via options.env/process.env take priority, but fall back cleanly to .env file
  for (const [k, v] of Object.entries(fileEnv)) {
    if (!(effectiveEnv[k] || '').trim() && v.trim()) {
      effectiveEnv[k] = v.trim();
    }
  }

  const dataDir = path.resolve(options.dataDir || effectiveEnv.PIKKO_DATA_DIR || path.join(rootDir, 'data'));
  const beforeData = captureDataSnapshotReadOnly(dataDir);
  const needB2 = beforeData.privateFiles.length > 0;

  let activeStagingVar = (effectiveEnv.STAGING_DATABASE_URL || '').trim()
    ? 'STAGING_DATABASE_URL'
    : 'VERIFY_RESTORE_DATABASE_URL';
  let stagingUrl = (
    effectiveEnv.STAGING_DATABASE_URL ||
    effectiveEnv.VERIFY_RESTORE_DATABASE_URL ||
    ''
  ).trim();

  const missingB2 = needB2
    ? B2_STAGING_VARS.filter((k) => !(effectiveEnv[k] || '').trim())
    : [];

  const envUpdates: Record<string, string> = {};
  const canPrompt = Boolean(options.interactiveInput || (process.stdin.isTTY && process.stdout.isTTY));

  if (!stagingUrl || missingB2.length > 0) {
    if (!canPrompt) {
      const missingList = [
        ...(!stagingUrl ? ['VERIFY_RESTORE_DATABASE_URL'] : []),
        ...missingB2,
      ];
      throw new Error(
        `Missing required staging credential(s) in ${path.basename(envFilePath)}: ${missingList.join(', ')}. ` +
          'Run `npm run staging:migrate` in an interactive terminal to configure .env securely for pikko-restore-test only.'
      );
    }

    const ask = options.interactiveInput || defaultInteractivePrompt();
    console.log('');
    console.log('=== PIKKO Staging Configuration (pikko-restore-test ONLY) ===');
    console.log('Production Neon, Gmail OAuth, session secrets, and backup keys are NOT needed.');

    if (!stagingUrl) {
      console.log('Paste the DIRECT (unpooled, no -pooler host) Neon URL for branch `pikko-restore-test`.');
      const entered = await ask('VERIFY_RESTORE_DATABASE_URL (pikko-restore-test direct URL): ', true);
      const { sanitizedHost, databaseName } = validateStagingUrlOrThrow(entered, effectiveEnv);
      stagingUrl = entered.trim();
      activeStagingVar = 'VERIFY_RESTORE_DATABASE_URL';
      effectiveEnv.VERIFY_RESTORE_DATABASE_URL = stagingUrl;
      envUpdates.VERIFY_RESTORE_DATABASE_URL = stagingUrl;
      console.log(`Accepted staging target host=${sanitizedHost} db=${databaseName} (value saved to .env, not printed).`);
    }

    if (missingB2.length > 0) {
      console.log(`Detected ${beforeData.privateFiles.length} local file(s) in data/private-uploads/. Enter missing Backblaze B2 vars:`);
      for (const key of missingB2) {
        const val = await ask(`${key}: `, B2_SENSITIVE_VARS.has(key));
        if (!val.trim()) {
          throw new Error(`${key} is required because local data/private-uploads/ is non-empty.`);
        }
        effectiveEnv[key] = val.trim();
        envUpdates[key] = val.trim();
      }
    }

    if (Object.keys(envUpdates).length > 0) {
      upsertEnvFileVars(envFilePath, envUpdates);
    }
  } else {
    validateStagingUrlOrThrow(stagingUrl, effectiveEnv);
  }

  // Step 1: Staging-only readiness verification (skips if poolOverride mock is supplied for unit tests)
  let readinessReport: Awaited<ReturnType<typeof runExternalReadinessChecks>> | null = null;
  if (!options.poolOverride) {
    readinessReport = await runExternalReadinessChecks({
      rootDir,
      env: effectiveEnv,
      stagingOnly: true,
    });
    if (readinessReport.counts.fail > 0 || readinessReport.counts.blocked > 0) {
      const problems = readinessReport.checks
        .filter((c) => c.status === 'FAIL' || c.status === 'BLOCKED')
        .map((c) => `${c.id}: ${c.summary}`)
        .join('; ');
      throw new Error(`Staging readiness check failed/blocked: ${problems}`);
    }
  }

  // Step 2: Read-only dry-run against pikko-restore-test
  const dryRunSummary: MigrationSummary = await runExternalMigration({
    dataDir,
    target: 'staging',
    dryRun: true,
    requireTarget: true,
    env: effectiveEnv,
    poolOverride: options.poolOverride,
    objectStorageOverride: options.objectStorageOverride,
    s3ClientOverride: options.s3ClientOverride,
  });

  let migrationSummary: MigrationSummary | null = null;
  let verifySummary: MigrationSummary | null = null;

  if (!options.dryRunOnly && !options.verifyOnly) {
    // Step 3: Transactional staging migration (pre-migration snapshot saved strictly outside project dir)
    migrationSummary = await runExternalMigration({
      dataDir,
      backupDir: options.backupDir,
      target: 'staging',
      env: effectiveEnv,
      poolOverride: options.poolOverride,
      objectStorageOverride: options.objectStorageOverride,
      s3ClientOverride: options.s3ClientOverride,
    });
  }

  if (!options.dryRunOnly) {
    // Step 4: Post-migration read-only verification
    verifySummary = await runExternalMigration({
      dataDir,
      target: 'staging',
      verifyOnly: true,
      env: effectiveEnv,
      poolOverride: options.poolOverride,
      objectStorageOverride: options.objectStorageOverride,
      s3ClientOverride: options.s3ClientOverride,
    });
  }

  const afterData = captureDataSnapshotReadOnly(dataDir);
  const preservation = assertDataPreserved(beforeData, afterData);
  if (!preservation.preserved) {
    throw new Error(`Data preservation check failed: ${preservation.differences.join('; ')}`);
  }

  const output = {
    mode: options.dryRunOnly
      ? 'staging-dry-run-only'
      : options.verifyOnly
      ? 'staging-verify-only'
      : 'staging-migrate-and-verify',
    targetBranch: 'pikko-restore-test',
    activeStagingVar,
    targetDatabaseHost: dryRunSummary.targetDatabaseHost,
    envFileUpdated: Object.keys(envUpdates),
    b2Required: needB2,
    productionDatabaseTouched: false,
    dataPreservedByteForByte: preservation.preserved,
    storeHistoricalContentsUnverified: dryRunSummary.sourceFiles.storeHistoricalContentsUnverified,
    ...(dryRunSummary.sourceFiles.storeResolutionNote || dryRunSummary.sourceCounts.libraryIllustrations === 0
      ? {
          warnings: [
            ...(dryRunSummary.sourceFiles.storeResolutionNote ? [dryRunSummary.sourceFiles.storeResolutionNote] : []),
            ...(dryRunSummary.sourceCounts.libraryIllustrations === 0
              ? [
                  'pikko-library.json contains 0 items; schema and library_config will migrate cleanly, and baseline illustrations will seed automatically when the server starts against PostgreSQL.',
                ]
              : []),
          ],
        }
      : {}),
    dataSha256Checksums: beforeData.files,
    readinessSummary: readinessReport
      ? {
          pass: readinessReport.counts.pass,
          fail: readinessReport.counts.fail,
          blocked: readinessReport.counts.blocked,
          warn: readinessReport.counts.warn,
        }
      : { skippedLiveCheckDueToMockPool: true },
    dryRunSummary: {
      schemaTablesFound: dryRunSummary.dryRunTargetCheck?.schemaTablesFound ?? 0,
      missingSchemaTables: dryRunSummary.dryRunTargetCheck?.missingSchemaTables ?? [],
      sourceFiles: dryRunSummary.sourceFiles,
      sourceCounts: dryRunSummary.sourceCounts,
    },
    ...(migrationSummary
      ? {
          backupPath: migrationSummary.backupPath,
          insertedCounts: migrationSummary.insertedCounts,
          verifiedExistingCounts: migrationSummary.verifiedExistingCounts,
        }
      : {}),
    ...(verifySummary
      ? {
          postVerification: verifySummary.postVerification,
        }
      : {}),
  };

  assertNoSecretsInString(JSON.stringify(output), effectiveEnv);
  return output;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let dryRunOnly = false;
  let verifyOnly = false;
  let envFilePath: string | undefined;
  let rootDir: string | undefined;
  let dataDir: string | undefined;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--dry-run-only') dryRunOnly = true;
    else if (arg === '--verify-only') verifyOnly = true;
    else if (arg === '--env-file' && args[i + 1]) {
      envFilePath = args[i + 1];
      i += 1;
    } else if (arg === '--root-dir' && args[i + 1]) {
      rootDir = args[i + 1];
      i += 1;
    } else if (arg === '--data-dir' && args[i + 1]) {
      dataDir = args[i + 1];
      i += 1;
    }
  }

  const result = await runStagingMigrationWorkflow({
    rootDir,
    dataDir,
    envFilePath,
    dryRunOnly,
    verifyOnly,
  });

  console.log(JSON.stringify(result, null, 2));
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  main().catch((err) => {
    console.error('[PIKKO Staging Error]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
