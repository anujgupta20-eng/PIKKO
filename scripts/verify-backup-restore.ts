import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ quiet: true });

const REQUIRED_APPLICATION_TABLES = [
  'parents',
  'used_pin_reset_tokens',
  'children',
  'child_daily_allocations',
  'saved_artworks',
  'shared_artworks',
  'registered_devices',
  'revoked_tokens',
  'rate_limit_buckets',
  'app_config',
  'library_illustrations',
  'analytics_visitor_sessions',
  'analytics_events',
] as const;

const REQUIRED_COMPOSITE_FKS = [
  'fk_child_daily_owner',
  'fk_saved_artworks_owner',
  'fk_shared_artworks_owner',
  'fk_registered_devices_owner',
] as const;

export interface RestoreDrillSummary {
  encryptedArchivePath: string;
  decryptedByteLength: number;
  sha256Match: boolean;
  restoredToDatabase: boolean;
  verifiedTables?: Record<string, number>;
  missingTables?: string[];
  compositeOwnerFkCount?: number;
  compositeOwnershipViolations?: number;
}

function commandExists(cmd: string): boolean {
  try {
    execFileSync(cmd, ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function normalizeDbTargetKey(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const unpooledHost = parsed.hostname.toLowerCase().replace(/-pooler\./i, '.');
    return `${parsed.protocol}//${unpooledHost}:${parsed.port || '5432'}${parsed.pathname}`;
  } catch {
    return rawUrl.trim();
  }
}

export async function runBackupRestoreDrill(options: {
  sourceDatabaseUrl?: string;
  restoreTargetDatabaseUrl?: string;
  encryptedFilePath?: string;
  passphrase?: string;
  allowEmptyLibrary?: boolean;
} = {}): Promise<RestoreDrillSummary> {
  const passphrase = (
    options.passphrase ||
    process.env.PIKKO_BACKUP_ENCRYPTION_PASSPHRASE ||
    ''
  ).trim();
  if (!passphrase) {
    throw new Error('PIKKO_BACKUP_ENCRYPTION_PASSPHRASE is required.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pikko-backup-drill-'));
  let encPath = options.encryptedFilePath ? path.resolve(options.encryptedFilePath) : '';
  let originalSha = '';

  try {
    if (!encPath) {
      const sourceDb = (
        options.sourceDatabaseUrl ||
        process.env.MIGRATION_DATABASE_URL ||
        ''
      ).trim();
      if (!sourceDb) {
        throw new Error('Provide --file <path.dump.gpg> or set MIGRATION_DATABASE_URL.');
      }
      if (!commandExists('pg_dump') || !commandExists('gpg')) {
        throw new Error('pg_dump and gpg binaries are required to run a live dump & encryption drill.');
      }
      const rawDump = path.join(tmpDir, 'source.dump');
      encPath = path.join(tmpDir, 'source.dump.gpg');

      execFileSync('pg_dump', ['--format=custom', '--no-owner', '--no-acl', `--file=${rawDump}`, sourceDb], {
        stdio: 'pipe',
      });
      originalSha = crypto.createHash('sha256').update(fs.readFileSync(rawDump)).digest('hex');

      execFileSync(
        'gpg',
        [
          '--batch',
          '--yes',
          '--pinentry-mode',
          'loopback',
          '--passphrase-fd',
          '0',
          '--symmetric',
          '--cipher-algo',
          'AES256',
          '--output',
          encPath,
          rawDump,
        ],
        { input: passphrase, stdio: ['pipe', 'pipe', 'pipe'] }
      );
      fs.unlinkSync(rawDump);
    } else if (!fs.existsSync(encPath)) {
      throw new Error(`Encrypted backup archive does not exist: "${encPath}".`);
    }

    if (!commandExists('gpg')) {
      throw new Error('gpg binary is required to verify backup decryption.');
    }

    const decryptedPath = path.join(tmpDir, 'restored.dump');
    execFileSync(
      'gpg',
      [
        '--batch',
        '--yes',
        '--pinentry-mode',
        'loopback',
        '--passphrase-fd',
        '0',
        '--decrypt',
        '--output',
        decryptedPath,
        encPath,
      ],
      { input: passphrase, stdio: ['pipe', 'pipe', 'pipe'] }
    );

    const decBuf = fs.readFileSync(decryptedPath);
    const decSha = crypto.createHash('sha256').update(decBuf).digest('hex');
    const sha256Match = originalSha ? decSha === originalSha : decBuf.length > 0;
    if (!sha256Match) {
      throw new Error('Backup decryption SHA-256 verification failed.');
    }

    if (commandExists('pg_restore')) {
      const toc = execFileSync('pg_restore', ['--list', decryptedPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const hasTableData = REQUIRED_APPLICATION_TABLES.some((tbl) =>
        toc.includes(`TABLE DATA public ${tbl}`) || toc.includes(`TABLE public ${tbl}`)
      );
      if (!hasTableData) {
        throw new Error(
          'Decrypted archive contains zero PIKKO application tables! Production schema/data migration has likely not been applied yet.'
        );
      }
    }

    const restoreUrl = (
      options.restoreTargetDatabaseUrl ||
      process.env.VERIFY_RESTORE_DATABASE_URL ||
      ''
    ).trim();

    if (!restoreUrl) {
      return {
        encryptedArchivePath: encPath,
        decryptedByteLength: decBuf.length,
        sha256Match: true,
        restoredToDatabase: false,
      };
    }

    const prodCandidates = [
      (process.env.MIGRATION_DATABASE_URL || '').trim(),
      (process.env.DATABASE_URL || '').trim(),
    ].filter(Boolean);
    const restoreTargetKey = normalizeDbTargetKey(restoreUrl);
    for (const prodUrl of prodCandidates) {
      if (normalizeDbTargetKey(prodUrl) === restoreTargetKey) {
        throw new Error(
          'Safety abort: VERIFY_RESTORE_DATABASE_URL resolves to the same database target as MIGRATION_DATABASE_URL/DATABASE_URL. Restore drills must run ONLY against an isolated test branch (e.g. pikko-restore-test).'
        );
      }
    }

    if (!commandExists('pg_restore')) {
      throw new Error('pg_restore binary is required when VERIFY_RESTORE_DATABASE_URL is set.');
    }

    execFileSync(
      'pg_restore',
      ['--clean', '--if-exists', '--no-owner', '--no-acl', `--dbname=${restoreUrl}`, decryptedPath],
      { stdio: 'pipe' }
    );

    const pool = new Pool({ connectionString: restoreUrl, max: 2, connectionTimeoutMillis: 15_000 });
    try {
      const tablesRes = await pool.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
      );
      const presentTables = new Set(tablesRes.rows.map((r) => String(r.table_name)));
      const missingTables = REQUIRED_APPLICATION_TABLES.filter((t) => !presentTables.has(t));
      if (missingTables.length > 0) {
        throw new Error(
          `Restored database is missing ${missingTables.length} required application table(s): ${missingTables.join(', ')}`
        );
      }

      const counts: Record<string, number> = {};
      for (const tbl of REQUIRED_APPLICATION_TABLES) {
        const res = await pool.query(`SELECT COUNT(*)::int AS cnt FROM ${tbl}`);
        counts[tbl] = Number(res.rows[0]?.cnt || 0);
      }

      if (!options.allowEmptyLibrary && counts.library_illustrations === 0) {
        throw new Error(
          'Restore verification failed: "library_illustrations" has 0 rows (expected seeded RIE illustrations).'
        );
      }

      const fkRes = await pool.query(
        `SELECT constraint_name FROM information_schema.table_constraints
         WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY'
           AND constraint_name IN (
             'fk_child_daily_owner',
             'fk_saved_artworks_owner',
             'fk_shared_artworks_owner',
             'fk_registered_devices_owner'
           )`
      );
      const compositeOwnerFkCount = fkRes.rows.length;
      if (compositeOwnerFkCount !== REQUIRED_COMPOSITE_FKS.length) {
        throw new Error(
          `Restore verification failed: expected ${REQUIRED_COMPOSITE_FKS.length} composite ownership FKs, found ${compositeOwnerFkCount}.`
        );
      }

      const ownershipChecks = [
        'SELECT COUNT(*)::int AS cnt FROM child_daily_allocations d LEFT JOIN children c ON c.parent_id = d.parent_id AND c.id = d.child_id WHERE c.id IS NULL',
        'SELECT COUNT(*)::int AS cnt FROM saved_artworks s LEFT JOIN children c ON c.parent_id = s.parent_id AND c.id = s.child_id WHERE c.id IS NULL',
        'SELECT COUNT(*)::int AS cnt FROM shared_artworks s LEFT JOIN children c ON c.parent_id = s.parent_id AND c.id = s.child_id WHERE c.id IS NULL',
        'SELECT COUNT(*)::int AS cnt FROM registered_devices d LEFT JOIN children c ON c.parent_id = d.parent_id AND c.id = d.child_id WHERE c.id IS NULL',
      ];
      let violations = 0;
      for (const sql of ownershipChecks) {
        const violRes = await pool.query(sql);
        violations += Number(violRes.rows[0]?.cnt || 0);
      }
      if (violations > 0) {
        throw new Error(`Restore verification failed: found ${violations} composite ownership violation(s).`);
      }

      return {
        encryptedArchivePath: encPath,
        decryptedByteLength: decBuf.length,
        sha256Match: true,
        restoredToDatabase: true,
        verifiedTables: counts,
        missingTables: [],
        compositeOwnerFkCount,
        compositeOwnershipViolations: violations,
      };
    } finally {
      await pool.end();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let encryptedFilePath: string | undefined;
  let restoreTargetDatabaseUrl: string | undefined;
  let allowEmptyLibrary = false;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--file' && args[i + 1]) {
      encryptedFilePath = args[i + 1];
      i += 1;
    } else if (args[i] === '--restore-url' && args[i + 1]) {
      restoreTargetDatabaseUrl = args[i + 1];
      i += 1;
    } else if (args[i] === '--allow-empty-library') {
      allowEmptyLibrary = true;
    }
  }
  const summary = await runBackupRestoreDrill({
    encryptedFilePath,
    restoreTargetDatabaseUrl,
    allowEmptyLibrary,
  });
  console.log(JSON.stringify(summary, null, 2));
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  main().catch((err) => {
    console.error('[PIKKO Backup Verify Error]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
