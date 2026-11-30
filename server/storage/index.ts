import { JsonStorageAdapter } from './jsonAdapter.ts';
import { PostgresStorageAdapter } from './postgresAdapter.ts';
import { createObjectStorageFromEnv } from './objectStorage.ts';
import type { ObjectStorageAdapter, S3ClientLike } from './objectStorage.ts';
import type { PgPoolLike, PikkoStorageAdapter } from './types.ts';

export interface ResolvedRuntimeStorage {
  storage: PikkoStorageAdapter;
  objectStorage: ObjectStorageAdapter;
}

export function createRuntimeStorage(options: {
  dataDir: string;
  databaseUrl?: string;
  poolOverride?: PgPoolLike;
  objectStorageOverride?: ObjectStorageAdapter;
  s3ClientOverride?: S3ClientLike;
  env?: NodeJS.ProcessEnv;
}): ResolvedRuntimeStorage {
  const env = options.env || process.env;
  const isProd = env.NODE_ENV === 'production';
  const allowLocalDev = env.PIKKO_ALLOW_LOCAL_STORAGE_DEV === '1';
  const resolvedDbUrl = (options.databaseUrl ?? env.DATABASE_URL ?? '').trim();

  let storage: PikkoStorageAdapter;
  if (options.poolOverride) {
    storage = new PostgresStorageAdapter(options.poolOverride);
  } else if (resolvedDbUrl) {
    storage = new PostgresStorageAdapter(resolvedDbUrl);
  } else if (isProd && !allowLocalDev) {
    throw new Error(
      'Production startup aborted: DATABASE_URL is required in NODE_ENV=production (JSON fallback is disabled).'
    );
  } else {
    storage = new JsonStorageAdapter(options.dataDir);
  }

  const objectStorage = createObjectStorageFromEnv({
    dataDir: options.dataDir,
    objectStorageOverride: options.objectStorageOverride,
    s3ClientOverride: options.s3ClientOverride,
    env,
  });

  if (storage.getMode() === 'postgres' && objectStorage.getMode() === 'local' && isProd && !allowLocalDev) {
    throw new Error(
      'Production startup aborted: Backblaze B2 object storage is required alongside PostgreSQL (local private-uploads fallback is disabled).'
    );
  }

  return { storage, objectStorage };
}
