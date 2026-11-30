import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ObjectStorageUnavailableError } from './types.ts';

export interface StoredObjectResult {
  objectKey: string;
  sizeBytes: number;
  sha256: string;
}

export interface RetrievedObjectResult {
  buffer: Buffer;
  contentType: string;
  sha256?: string;
  sizeBytes: number;
}

export interface ObjectStorageAdapter {
  getMode(): 'local' | 'b2';
  getBucketSummary(): { provider: 'local' | 'b2'; bucketOrDir: string; prefix: string };
  putObject(params: {
    objectKey: string;
    buffer: Buffer;
    contentType: string;
  }): Promise<StoredObjectResult>;
  getObject(objectKey: string): Promise<RetrievedObjectResult | null>;
  headObject(objectKey: string): Promise<{ exists: boolean; sizeBytes?: number; sha256?: string }>;
  deleteObject(objectKey: string): Promise<void>;
}

export interface S3ClientLike {
  send(command: unknown): Promise<unknown>;
}

function sanitizeObjectKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (
    !trimmed ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    trimmed.startsWith('.') ||
    !/^[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    throw new ObjectStorageUnavailableError('Invalid private object key.', 'INVALID_OBJECT_KEY');
  }
  return trimmed;
}

function sha256Buffer(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export class LocalObjectStorage implements ObjectStorageAdapter {
  private readonly uploadsDir: string;

  constructor(dataDir: string) {
    this.uploadsDir = path.resolve(dataDir, 'private-uploads');
  }

  getMode(): 'local' | 'b2' {
    return 'local';
  }

  getBucketSummary() {
    return {
      provider: 'local' as const,
      bucketOrDir: this.uploadsDir,
      prefix: '',
    };
  }

  private resolveSafePath(objectKey: string): string {
    const safeKey = sanitizeObjectKey(objectKey);
    const resolved = path.resolve(this.uploadsDir, safeKey);
    if (!resolved.startsWith(this.uploadsDir + path.sep)) {
      throw new ObjectStorageUnavailableError('Invalid local storage path.', 'INVALID_OBJECT_KEY');
    }
    return resolved;
  }

  async putObject(params: {
    objectKey: string;
    buffer: Buffer;
    contentType: string;
  }): Promise<StoredObjectResult> {
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
    const target = this.resolveSafePath(params.objectKey);
    fs.writeFileSync(target, params.buffer);
    return {
      objectKey: sanitizeObjectKey(params.objectKey),
      sizeBytes: params.buffer.length,
      sha256: sha256Buffer(params.buffer),
    };
  }

  async getObject(objectKey: string): Promise<RetrievedObjectResult | null> {
    const target = this.resolveSafePath(objectKey);
    if (!fs.existsSync(target)) {
      return null;
    }
    const buffer = fs.readFileSync(target);
    const ext = path.extname(target).toLowerCase();
    const contentType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return {
      buffer,
      contentType,
      sha256: sha256Buffer(buffer),
      sizeBytes: buffer.length,
    };
  }

  async headObject(objectKey: string): Promise<{ exists: boolean; sizeBytes?: number; sha256?: string }> {
    const target = this.resolveSafePath(objectKey);
    if (!fs.existsSync(target)) {
      return { exists: false };
    }
    const buf = fs.readFileSync(target);
    return {
      exists: true,
      sizeBytes: buf.length,
      sha256: sha256Buffer(buf),
    };
  }

  async deleteObject(objectKey: string): Promise<void> {
    const target = this.resolveSafePath(objectKey);
    if (fs.existsSync(target)) {
      try {
        fs.unlinkSync(target);
      } catch {
        // Ignore cleanup failure for deleted avatars in local mode
      }
    }
  }
}

export interface B2Config {
  endpoint: string;
  region: string;
  bucketName: string;
  keyId: string;
  appKey: string;
  prefix: string;
}

function normalizeEndpoint(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function isS3NotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    e.name === 'NoSuchKey' ||
    e.name === 'NotFound' ||
    e.Code === 'NoSuchKey' ||
    e.$metadata?.httpStatusCode === 404
  );
}

async function bodyToBuffer(body: unknown): Promise<Buffer> {
  if (!body) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof (body as { transformToByteArray?: () => Promise<Uint8Array> }).transformToByteArray === 'function') {
    const arr = await (body as { transformToByteArray: () => Promise<Uint8Array> }).transformToByteArray();
    return Buffer.from(arr);
  }
  if (typeof (body as AsyncIterable<Uint8Array>)[Symbol.asyncIterator] === 'function') {
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  throw new ObjectStorageUnavailableError('Unsupported object stream payload from B2.');
}

export class B2ObjectStorage implements ObjectStorageAdapter {
  private readonly bucketName: string;
  private readonly prefix: string;
  private readonly client: S3ClientLike;

  constructor(config: B2Config, clientOverride?: S3ClientLike) {
    this.bucketName = config.bucketName;
    this.prefix = config.prefix.replace(/^\/+|\/+$/g, '');
    this.client =
      clientOverride ||
      new S3Client({
        endpoint: normalizeEndpoint(config.endpoint),
        region: config.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.keyId,
          secretAccessKey: config.appKey,
        },
      });
  }

  getMode(): 'local' | 'b2' {
    return 'b2';
  }

  getBucketSummary() {
    return {
      provider: 'b2' as const,
      bucketOrDir: this.bucketName,
      prefix: this.prefix,
    };
  }

  public buildFullKey(objectKey: string): string {
    const safeKey = sanitizeObjectKey(objectKey);
    return this.prefix ? `${this.prefix}/${safeKey}` : safeKey;
  }

  async putObject(params: {
    objectKey: string;
    buffer: Buffer;
    contentType: string;
  }): Promise<StoredObjectResult> {
    const safeKey = sanitizeObjectKey(params.objectKey);
    const fullKey = this.buildFullKey(safeKey);
    const sha256 = sha256Buffer(params.buffer);
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: fullKey,
          Body: params.buffer,
          ContentType: params.contentType,
          CacheControl: 'private, no-store',
          Metadata: {
            sha256,
          },
        })
      );
      return {
        objectKey: safeKey,
        sizeBytes: params.buffer.length,
        sha256,
      };
    } catch (err) {
      throw new ObjectStorageUnavailableError(
        `Private object storage upload failed: ${err instanceof Error ? err.message : 'B2 error'}`
      );
    }
  }

  async getObject(objectKey: string): Promise<RetrievedObjectResult | null> {
    const fullKey = this.buildFullKey(objectKey);
    try {
      const resp = (await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucketName,
          Key: fullKey,
        })
      )) as {
        Body?: unknown;
        ContentType?: string;
        Metadata?: Record<string, string>;
      };

      const buffer = await bodyToBuffer(resp.Body);
      if (buffer.length === 0) {
        return null;
      }
      const computedSha = sha256Buffer(buffer);
      const expectedSha = resp.Metadata?.sha256;
      if (expectedSha && expectedSha !== computedSha) {
        throw new ObjectStorageUnavailableError('Downloaded object integrity check failed.');
      }

      return {
        buffer,
        contentType: resp.ContentType || 'image/png',
        sha256: computedSha,
        sizeBytes: buffer.length,
      };
    } catch (err) {
      if (err instanceof ObjectStorageUnavailableError) {
        throw err;
      }
      if (isS3NotFoundError(err)) {
        return null;
      }
      throw new ObjectStorageUnavailableError(
        `Private object storage read failed: ${err instanceof Error ? err.message : 'B2 error'}`
      );
    }
  }

  async headObject(objectKey: string): Promise<{ exists: boolean; sizeBytes?: number; sha256?: string }> {
    const fullKey = this.buildFullKey(objectKey);
    try {
      const resp = (await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: fullKey,
        })
      )) as {
        ContentLength?: number;
        Metadata?: Record<string, string>;
      };
      return {
        exists: true,
        sizeBytes: typeof resp.ContentLength === 'number' ? resp.ContentLength : undefined,
        sha256: resp.Metadata?.sha256,
      };
    } catch (err) {
      if (isS3NotFoundError(err)) {
        return { exists: false };
      }
      throw new ObjectStorageUnavailableError(
        `Private object storage metadata check failed: ${err instanceof Error ? err.message : 'B2 error'}`
      );
    }
  }

  async deleteObject(objectKey: string): Promise<void> {
    const fullKey = this.buildFullKey(objectKey);
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName,
          Key: fullKey,
        })
      );
    } catch (err) {
      if (isS3NotFoundError(err)) {
        return;
      }
      throw new ObjectStorageUnavailableError(
        `Private object storage delete failed: ${err instanceof Error ? err.message : 'B2 error'}`
      );
    }
  }
}

export function resolveB2ConfigFromEnv(env: NodeJS.ProcessEnv = process.env): B2Config {
  const endpoint = (env.B2_ENDPOINT || '').trim();
  const region = (env.B2_REGION || '').trim();
  const bucketName = (env.B2_BUCKET_NAME || '').trim();
  const keyId = (env.B2_KEY_ID || '').trim();
  const appKey = (env.B2_APP_KEY || '').trim();
  const prefix = (env.B2_KEY_PREFIX || 'private-avatars').trim() || 'private-avatars';

  const missing: string[] = [];
  if (!endpoint) missing.push('B2_ENDPOINT');
  if (!region) missing.push('B2_REGION');
  if (!bucketName) missing.push('B2_BUCKET_NAME');
  if (!keyId) missing.push('B2_KEY_ID');
  if (!appKey) missing.push('B2_APP_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Backblaze B2 object storage is selected or required, but missing environment variables: ${missing.join(', ')}. Local private-uploads fallback is disabled.`
    );
  }

  return {
    endpoint,
    region,
    bucketName,
    keyId,
    appKey,
    prefix,
  };
}

export function createObjectStorageFromEnv(options: {
  dataDir: string;
  objectStorageOverride?: ObjectStorageAdapter;
  s3ClientOverride?: S3ClientLike;
  env?: NodeJS.ProcessEnv;
}): ObjectStorageAdapter {
  if (options.objectStorageOverride) {
    return options.objectStorageOverride;
  }
  const env = options.env || process.env;
  const provider = (env.OBJECT_STORAGE_PROVIDER || '').trim().toLowerCase();
  const hasAnyB2Var = Boolean(
    env.B2_ENDPOINT?.trim() ||
      env.B2_REGION?.trim() ||
      env.B2_BUCKET_NAME?.trim() ||
      env.B2_KEY_ID?.trim() ||
      env.B2_APP_KEY?.trim()
  );
  const isProd = env.NODE_ENV === 'production';
  const allowLocalDev = env.PIKKO_ALLOW_LOCAL_STORAGE_DEV === '1';

  if (provider === 'b2' || hasAnyB2Var || (isProd && !allowLocalDev)) {
    const cfg = resolveB2ConfigFromEnv(env);
    return new B2ObjectStorage(cfg, options.s3ClientOverride);
  }

  if (provider && provider !== 'local') {
    throw new Error(`Unsupported OBJECT_STORAGE_PROVIDER "${provider}". Expected "b2" or "local".`);
  }

  return new LocalObjectStorage(options.dataDir);
}
