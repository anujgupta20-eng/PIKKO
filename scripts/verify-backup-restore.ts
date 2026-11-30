import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ quiet: true });

export interface RestoreDrillSummary {
  encryptedArchivePath: string;
  decryptedByteLength: number;
  sha256Match: boolean;
  restoredToDatabase: boolean;
  verifiedTables?: Record<string, number>;
  compositeOwnershipViolations?: number;
}

function commandExists(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export async function runBackupRestoreDrill(options: {
  sourceDatabaseUrl?: string;
  restoreTargetDatabaseUrl?: string;
  encryptedFilePath?: string;
  passphrase?: string;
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

    if (!commandExists('pg_restore')) {
      throw new Error('pg_restore binary is required when VERIFY_RESTORE_DATABASE_URL is set.');
    }

    execFileSync(
      'pg_restore',
      ['--clean', '--if-exists', '--no-owner', '--no-acl', `--dbname=${restoreUrl}`, decryptedPath],
      { stdio: 'pipe' }
    );

    const pool = new Pool({ connectionString: restoreUrl, max: 2 });
    try {
      const counts: Record<string, number> = {};
      for (const tbl of ['parents', 'children', 'saved_artworks', 'shared_artworks', 'registered_devices', 'library_illustrations']) {
        const res = await pool.query(`SELECT COUNT(*)::int AS cnt FROM ${tbl}`);
        counts[tbl] = Number(res.rows[0]?.cnt || 0);
      }
      const violRes = await pool.query(
        'SELECT COUNT(*)::int AS cnt FROM saved_artworks s LEFT JOIN children c ON c.parent_id = s.parent_id AND c.id = s.child_id WHERE c.id IS NULL'
      );
      return {
        encryptedArchivePath: encPath,
        decryptedByteLength: decBuf.length,
        sha256Match: true,
        restoredToDatabase: true,
        verifiedTables: counts,
        compositeOwnershipViolations: Number(violRes.rows[0]?.cnt || 0),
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
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--file' && args[i + 1]) {
      encryptedFilePath = args[i + 1];
      i += 1;
    }
  }
  const summary = await runBackupRestoreDrill({ encryptedFilePath });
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
