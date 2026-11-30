import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  getCategoryLabel,
  isValidAgeComplexity,
  isValidRieCategory,
} from './src/data/rieEngine.ts';
import type {
  AgeComplexityLevel,
  DailyAllocationItem,
  RieCategoryId,
  RieIllustration,
} from './src/data/rieEngine.ts';
import { validatePromptSafety } from './src/data/contentSafety.ts';
import {
  assignDailyFromLibraryAsync,
  generateBatchInLibraryAsync,
  getAdminEngineStatusAsync,
  getLibraryCategoryItemsAsync,
  initializeAndSeedLibraryAsync,
  navigateLibraryCategoryAsync,
  resolveStoredOrEngineIllustrationAsync,
  reviewAdminLibraryItemAsync,
  startLibraryLifecycleAsync,
  toDeliveredRie,
  updateAdminFactoryControlAsync,
} from './server/illustrationFactory.ts';
import {
  classifyReferrer,
  getUtcDayKey,
  parseUserAgentSummary,
  resolveApproximateCountry,
  resolveDateRangeBounds,
  sanitizeAnalyticsPage,
} from './server/analyticsStore.ts';
import {
  getEmailConfigStatus,
  PIKKO_CONTACT_EMAIL,
  sendPikkoTemplateEmail,
} from './server/emailService.ts';
import type { EmailDeliveryResult, FetchLike, MailTransportLike } from './server/emailService.ts';
import { createRuntimeStorage } from './server/storage/index.ts';
import type { ObjectStorageAdapter, S3ClientLike } from './server/storage/objectStorage.ts';
import {
  ObjectStorageUnavailableError,
  StorageUnavailableError,
} from './server/storage/types.ts';
import type {
  ChildAgeGroup,
  DeviceTypeOption,
  PgPoolLike,
  PikkoStorageAdapter,
  PikkoStoreData,
  RegisteredDeviceStatus,
  StoredCanvasAction,
  StoredChildProfile,
  StoredParent,
  StoredRegisteredDevice,
  StoredSavedArtwork,
  StoredSharedArtwork,
  SubscriptionPlanId,
  SubscriptionStatus,
} from './server/storage/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
let activeDataDirOverride: string | null = null;

export function getDataDir(): string {
  if (activeDataDirOverride) return activeDataDirOverride;
  const envDir = (process.env.PIKKO_DATA_DIR || '').trim();
  return envDir ? path.resolve(envDir) : path.resolve(__dirname, 'data');
}

const SESSION_SECRET =
  (process.env.PIKKO_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const DEFAULT_TIMEZONE = 'Asia/Kolkata';
const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const PARENT_UNLOCK_TTL_MS = 15 * 60 * 1000; // 15 minutes
const PIN_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes
const PIN_RECOVERY_WINDOW_MS = 15 * 60 * 1000;
const MAX_PIN_RECOVERY_REQUESTS_PER_WINDOW = 3;
const DEVICE_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days sliding TTL
const DEVICE_INSTALL_COOKIE_TTL_SEC = 180 * 24 * 60 * 60; // 180 days
const DEVICE_SESSION_COOKIE_NAME = 'pikko_device_session';
const DEVICE_INSTALL_COOKIE_NAME = 'pikko_install_id';
const DEVICE_REG_WINDOW_MS = 10 * 60 * 1000;
const MAX_DEVICE_REG_ATTEMPTS_PER_WINDOW = 12;
const ADMIN_TOKEN_TTL_MS = 4 * 60 * 60 * 1000;

export type {
  ChildAgeGroup,
  DeviceTypeOption,
  RegisteredDeviceStatus,
  StoredCanvasAction,
  SubscriptionPlanId,
  SubscriptionStatus,
};

export interface CreatePikkoAppOptions {
  dataDir?: string;
  databaseUrl?: string;
  poolOverride?: PgPoolLike;
  objectStorageOverride?: ObjectStorageAdapter;
  s3ClientOverride?: S3ClientLike;
  mailTransportOverride?: MailTransportLike;
  emailFetchOverride?: FetchLike;
  disableBackgroundFactory?: boolean;
  env?: NodeJS.ProcessEnv;
}

export interface PikkoRuntime {
  app: express.Express;
  storage: PikkoStorageAdapter;
  objectStorage: ObjectStorageAdapter;
  startLibrary: () => Promise<void>;
  close: () => Promise<void>;
}

interface AuthedRequest extends Request {
  authParentId?: string;
  authScope?: 'session' | 'child-device';
  authChildId?: string;
  authDeviceId?: string;
  authTokenJti?: string;
  authTokenExp?: number;
  authSessionVersion?: number;
}

function asyncRoute(
  fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function isEmailDeliveryFailure(delivery: EmailDeliveryResult): boolean {
  return (
    delivery.reason === 'SMTP_DELIVERY_FAILED' ||
    delivery.reason === 'GMAIL_API_FAILED'
  );
}

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(secret, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function isValidSixDigitPin(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{6}$/.test(pin);
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getEffectiveSessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  return (env.PIKKO_SESSION_SECRET || '').trim() || SESSION_SECRET;
}

function signToken(payloadObj: Record<string, unknown>, env: NodeJS.ProcessEnv = process.env): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getEffectiveSessionSecret(env))
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string, env: NodeJS.ProcessEnv = process.env): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getEffectiveSessionSecret(env))
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as Record<string, unknown>;
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function signSessionToken(parentId: string, sessionVersion = 1, env: NodeJS.ProcessEnv = process.env): string {
  return signToken(
    {
      sub: parentId,
      scope: 'session',
      ver: sessionVersion,
      jti: crypto.randomUUID(),
      iat: Date.now(),
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    },
    env
  );
}

function signChildDeviceBearerToken(
  parentId: string,
  childId: string,
  deviceId: string,
  sessionVersion: number,
  env: NodeJS.ProcessEnv = process.env
): string {
  return signToken(
    {
      sub: parentId,
      ch: childId,
      dev: deviceId,
      ver: sessionVersion,
      scope: 'child-device',
      iat: Date.now(),
      exp: Date.now() + 8 * 60 * 60 * 1000,
    },
    env
  );
}

function signDeviceSessionCookieToken(
  payload: {
    deviceId: string;
    parentId: string;
    childId: string;
    sessionVersion: number;
    rawSecret: string;
    exp: number;
  },
  env: NodeJS.ProcessEnv = process.env
): string {
  return signToken(
    {
      typ: 'device-session',
      dev: payload.deviceId,
      par: payload.parentId,
      ch: payload.childId,
      ver: payload.sessionVersion,
      sec: payload.rawSecret,
      exp: payload.exp,
    },
    env
  );
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const fwdProto = req.headers['x-forwarded-proto'];
  if (typeof fwdProto === 'string') {
    return fwdProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

function appendHttpOnlyCookie(
  req: Request,
  res: Response,
  name: string,
  value: string,
  maxAgeSeconds: number
): void {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', `Max-Age=${maxAgeSeconds}`];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearHttpOnlyCookie(req: Request, res: Response, name: string): void {
  appendHttpOnlyCookie(req, res, name, '', 0);
}

function verifySameOriginCookieMutation(req: Request): boolean {
  const hostHeader = (
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
    req.headers.host ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      return Boolean(hostHeader && originHost === hostHeader);
    } catch {
      return false;
    }
  }
  if (refererHeader) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      return Boolean(hostHeader && refHost === hostHeader);
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'pikko-app';
}

function signParentUnlockToken(
  parentId: string,
  sessionVersion = 1,
  env: NodeJS.ProcessEnv = process.env
): string {
  return signToken(
    {
      sub: parentId,
      scope: 'parent-pin',
      ver: sessionVersion,
      jti: crypto.randomUUID(),
      iat: Date.now(),
      exp: Date.now() + PARENT_UNLOCK_TTL_MS,
    },
    env
  );
}

async function verifyParentUnlockToken(
  storage: PikkoStorageAdapter,
  token: string,
  expectedParentId: string,
  expectedSessionVersion = 1,
  env: NodeJS.ProcessEnv = process.env
): Promise<boolean> {
  const decoded = verifyToken(token, env);
  if (!decoded || decoded.scope !== 'parent-pin' || decoded.sub !== expectedParentId) {
    return false;
  }
  if (typeof decoded.jti === 'string' && (await storage.isTokenRevoked(decoded.jti))) {
    return false;
  }
  const tokenVer = typeof decoded.ver === 'number' ? decoded.ver : 1;
  return tokenVer === expectedSessionVersion;
}

function signAdminToken(env: NodeJS.ProcessEnv = process.env): string {
  return signToken(
    {
      sub: 'pikko-admin',
      scope: 'admin',
      iat: Date.now(),
      exp: Date.now() + ADMIN_TOKEN_TTL_MS,
    },
    env
  );
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  return null;
}

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function getDateKeyForTimezone(tz?: string, nowDate: Date = new Date()): { dateKey: string; timezone: string } {
  const safeTz = tz && isValidTimezone(tz) ? tz : DEFAULT_TIMEZONE;
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(nowDate);
  return { dateKey, timezone: safeTz };
}

function sanitizeCanvasActions(raw: unknown): StoredCanvasAction[] | null {
  if (!Array.isArray(raw) || raw.length > 2500) return null;
  const cleaned: StoredCanvasAction[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.slice(0, 80) : `act-${cleaned.length}`;
    const regionId = typeof obj.regionId === 'string' ? obj.regionId.slice(0, 60) : '';
    const color =
      typeof obj.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.color)
        ? obj.color.toUpperCase()
        : '#0F172A';
    if (!regionId) return null;

    if (obj.type === 'fill') {
      cleaned.push({ id, type: 'fill', regionId, color });
    } else if (obj.type === 'stroke') {
      const tool =
        obj.tool === 'crayon' || obj.tool === 'paintbrush' || obj.tool === 'eraser'
          ? obj.tool
          : 'crayon';
      const size =
        typeof obj.size === 'number' && Number.isFinite(obj.size)
          ? Math.max(2, Math.min(60, obj.size))
          : 20;
      if (!Array.isArray(obj.points) || obj.points.length === 0 || obj.points.length > 1500) {
        return null;
      }
      const pts: { x: number; y: number }[] = [];
      for (const p of obj.points) {
        if (
          !p ||
          typeof p !== 'object' ||
          typeof (p as Record<string, unknown>).x !== 'number' ||
          typeof (p as Record<string, unknown>).y !== 'number'
        ) {
          return null;
        }
        const px = Number((p as Record<string, unknown>).x);
        const py = Number((p as Record<string, unknown>).y);
        if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
        pts.push({
          x: Math.max(0, Math.min(640, Math.round(px * 10) / 10)),
          y: Math.max(0, Math.min(400, Math.round(py * 10) / 10)),
        });
      }
      cleaned.push({ id, type: 'stroke', tool, regionId, color, size, points: pts });
    } else {
      return null;
    }
  }
  return cleaned;
}

async function validateAndSavePrivatePicture(
  objectStorage: ObjectStorageAdapter,
  dataUrl: string
): Promise<{ filename: string; mime: string } | { error: string }> {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return { error: 'Child picture must be a valid PNG, JPEG, or WebP image.' };
  }
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
    return { error: 'Child picture must be 2 MB or smaller.' };
  }

  const isPng =
    mime === 'image/png' &&
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    mime === 'image/jpeg' &&
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isWebp =
    mime === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isPng && !isJpeg && !isWebp) {
    return { error: 'Uploaded image content does not match its file format.' };
  }

  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const filename = `child-${crypto.randomUUID()}.${ext}`;
  await objectStorage.putObject({
    objectKey: filename,
    buffer,
    contentType: mime,
  });
  return { filename, mime };
}

async function removePrivatePictureIfExists(
  objectStorage: ObjectStorageAdapter,
  filename?: string
): Promise<void> {
  if (!filename) return;
  try {
    await objectStorage.deleteObject(filename);
  } catch {
    // Cleanup error should not mask primary operation
  }
}

function getNextMonthResetIso(): string {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() + 1, 1);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

function getFreeDailyImageAllowance(env: NodeJS.ProcessEnv = process.env): number {
  const raw = Number(env.PIKKO_FREE_DAILY_ALLOWANCE);
  if (Number.isFinite(raw) && raw >= 1 && raw <= 14) {
    return Math.floor(raw);
  }
  return 5;
}

function getCreditAllowance(plan: SubscriptionPlanId): number {
  return plan === 'creative-plus' ? 60 : 0;
}

function getDeviceLimitForPlan(plan: SubscriptionPlanId): number {
  if (plan === 'creative-plus') return 3;
  if (plan === 'basic') return 2;
  return 1;
}

function getSubscriptionEntitlements(plan: SubscriptionPlanId, env: NodeJS.ProcessEnv = process.env) {
  return {
    canSelectCategories: plan === 'basic' || plan === 'creative-plus',
    canNavigateGallery: plan === 'basic' || plan === 'creative-plus',
    canUseAiGeneration: plan === 'creative-plus',
    canUseAiBooks: plan === 'creative-plus',
    watermarkOnPrint: plan === 'free',
    dailyPictureLimit: plan === 'free' ? getFreeDailyImageAllowance(env) : null,
    monthlyAiLimit: getCreditAllowance(plan),
    maxDevices: getDeviceLimitForPlan(plan),
  };
}

function recalculateDevicesListForParent(
  devices: StoredRegisteredDevice[],
  parent: StoredParent
): {
  limit: number;
  activeCount: number;
  selectionRequired: boolean;
  changedDevices: StoredRegisteredDevice[];
} {
  const limit = getDeviceLimitForPlan(parent.subscriptionPlan);
  const nonRevoked = devices
    .filter((d) => d.parentId === parent.id && d.status !== 'revoked')
    .sort((a, b) => a.registeredAt.localeCompare(b.registeredAt));

  const changedDevices: StoredRegisteredDevice[] = [];
  const selectionRequired = nonRevoked.length > limit;

  if (selectionRequired) {
    nonRevoked.forEach((dev, index) => {
      const targetStatus: RegisteredDeviceStatus = index < limit ? 'active' : 'selection-required';
      if (dev.status !== targetStatus) {
        dev.status = targetStatus;
        changedDevices.push(dev);
      }
    });
  } else {
    for (const dev of nonRevoked) {
      if (dev.status !== 'active') {
        dev.status = 'active';
        changedDevices.push(dev);
      }
    }
  }

  return {
    limit,
    activeCount: nonRevoked.length,
    selectionRequired,
    changedDevices,
  };
}

function sanitizeRegisteredDevice(
  device: StoredRegisteredDevice,
  children: StoredChildProfile[],
  currentInstallHash: string | null
) {
  const child = children.find((c) => c.id === device.childId && c.parentId === device.parentId);
  return {
    id: device.id,
    childId: device.childId,
    childName: child?.childName || 'Child',
    deviceName: device.deviceName,
    deviceType: device.deviceType,
    registeredAt: device.registeredAt,
    lastUsedAt: device.lastUsedAt,
    status: device.status,
    revokedAt: device.revokedAt || null,
    isCurrentDevice: Boolean(currentInstallHash && device.installIdHash === currentInstallHash),
    hasActiveShortcutSession: Boolean(device.sessionTokenHash && device.status === 'active'),
  };
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const maskedLocal =
    local.length <= 2
      ? `${local[0] || '*'}***`
      : `${local.slice(0, 2)}***${local[local.length - 1]}`;
  const dotIdx = domain.lastIndexOf('.');
  if (dotIdx <= 1) return `${maskedLocal}@***`;
  const host = domain.slice(0, dotIdx);
  const tld = domain.slice(dotIdx);
  const maskedHost =
    host.length <= 2 ? `${host[0] || '*'}**` : `${host[0]}***${host[host.length - 1]}`;
  return `${maskedLocal}@${maskedHost}${tld}`;
}

function buildAppOrigin(req: Request, env: NodeJS.ProcessEnv = process.env): string {
  const envUrl = env.APP_URL?.trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin.replace(/[\r\n]/g, '');
      }
    } catch {
      // fallback to request host
    }
  }
  const rawHost =
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
    req.headers.host ||
    '';
  const firstHost = rawHost.split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(firstHost) ? firstHost : `localhost:${PORT}`;
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  return `${proto}://${safeHost}`.replace(/[\r\n]/g, '');
}

function sanitizeParent(
  p: StoredParent,
  devices?: StoredRegisteredDevice[],
  env: NodeJS.ProcessEnv = process.env
) {
  const allowance = getCreditAllowance(p.subscriptionPlan);
  const deviceLimit = getDeviceLimitForPlan(p.subscriptionPlan);
  const activeDeviceCount = devices
    ? devices.filter((d) => d.parentId === p.id && d.status !== 'revoked').length
    : 0;
  return {
    id: p.id,
    parentName: p.parentName,
    email: p.email,
    emailVerified: p.emailVerified,
    hasParentPin: Boolean(p.parentPinHash),
    pinConfirmed: Boolean(p.pinConfirmed),
    timezone: p.timezone || DEFAULT_TIMEZONE,
    subscriptionPlan: p.subscriptionPlan,
    selectedPlan: p.selectedPlan || p.subscriptionPlan,
    subscriptionStatus: p.subscriptionStatus || 'active',
    canSwitchTiersWithoutPayment: false,
    entitlements: getSubscriptionEntitlements(p.subscriptionPlan, env),
    creditsAllowance: allowance,
    creditsUsedThisMonth: p.creditsUsedThisMonth,
    creditsRemaining: Math.max(0, allowance - p.creditsUsedThisMonth),
    creditsResetDate: p.creditsResetDate,
    dailyFreeLimit: p.subscriptionPlan === 'free' ? getFreeDailyImageAllowance(env) : null,
    deviceLimit,
    activeDeviceCount,
    deviceSelectionRequired: devices ? activeDeviceCount > deviceLimit : false,
    isTestAccount: Boolean(p.isTestAccount),
    accountStatus: p.accountStatus || 'active',
    createdAt: p.createdAt,
  };
}

function sanitizeChild(c: StoredChildProfile) {
  return {
    id: c.id,
    parentId: c.parentId,
    childName: c.childName,
    ageGroup: c.ageGroup,
    hasPicture: Boolean(c.pictureFile),
    pictureUrl: c.pictureFile
      ? `/api/account/child-picture/${c.id}?v=${encodeURIComponent(c.pictureFile)}`
      : null,
    customColors: c.customColors,
    interests: c.interests,
    favoriteCategories: Array.isArray(c.favoriteCategories)
      ? c.favoriteCategories.filter(isValidRieCategory).slice(0, 2)
      : [],
    musicPreferences: {
      muted: Boolean(c.musicPreferences?.muted),
      paused: c.musicPreferences?.paused ?? true,
    },
  };
}

async function resolveIllustrationsList(
  storage: PikkoStorageAdapter,
  entries: {
    categoryId: RieCategoryId;
    imageId: string;
    variantSeed?: number;
    ageComplexity?: AgeComplexityLevel;
  }[]
): Promise<RieIllustration[]> {
  const seen = new Set<string>();
  const resolved: RieIllustration[] = [];
  for (const entry of entries) {
    if (!entry.imageId || !isValidRieCategory(entry.categoryId)) continue;
    const key = `${entry.categoryId}:${entry.imageId}`;
    if (seen.has(key)) continue;
    const ill = await resolveStoredOrEngineIllustrationAsync(
      storage,
      entry.categoryId,
      entry.imageId,
      entry.variantSeed || 0,
      entry.ageComplexity
    );
    if (ill) {
      seen.add(key);
      resolved.push(ill);
    }
  }
  return resolved;
}

async function ensureDailyAllocationForChild(
  storage: PikkoStorageAdapter,
  parent: StoredParent,
  child: StoredChildProfile,
  options: {
    forceRegenerate?: boolean;
    salt?: string;
    now?: Date;
    skipWrite?: boolean;
    env?: NodeJS.ProcessEnv;
  } = {}
): Promise<{
  dateKey: string;
  timezone: string;
  items: DailyAllocationItem[];
  accessedImageIds: string[];
  dailyAllowance: number | null;
  dailyUsedCount: number;
  dailyRemainingCount: number | null;
  resolvedIllustrations: RieIllustration[];
}> {
  const env = options.env || process.env;
  const { dateKey, timezone } = getDateKeyForTimezone(parent.timezone, options.now);
  const favs = (child.favoriteCategories || []).filter(isValidRieCategory).slice(0, 2);
  const ageGroup: AgeComplexityLevel = isValidAgeComplexity(child.ageGroup) ? child.ageGroup : '5-6';
  const targetCount = getFreeDailyImageAllowance(env);

  const buildUsageStats = (items: DailyAllocationItem[], accessedRaw?: string[]) => {
    const validItemIds = new Set(items.map((item) => item.imageId));
    const accessedImageIds = Array.from(
      new Set((accessedRaw || []).filter((id) => typeof id === 'string' && validItemIds.has(id)))
    );
    const dailyAllowance = parent.subscriptionPlan === 'free' ? targetCount : null;
    const dailyUsedCount = accessedImageIds.length;
    const dailyRemainingCount =
      dailyAllowance !== null ? Math.max(0, dailyAllowance - dailyUsedCount) : null;
    return { accessedImageIds, dailyAllowance, dailyUsedCount, dailyRemainingCount };
  };

  if (
    !options.forceRegenerate &&
    child.dailyAllocation &&
    child.dailyAllocation.dateKey === dateKey &&
    child.dailyAllocation.timezone === timezone &&
    Array.isArray(child.dailyAllocation.items) &&
    child.dailyAllocation.items.length > 0
  ) {
    let repairedOrToppedUp = false;
    const existingCount = child.dailyAllocation.items.length;
    const preserveCount = Math.min(existingCount, targetCount);
    const validItems: DailyAllocationItem[] = [];
    const resolvedIllustrations: RieIllustration[] = [];
    const seenIds = new Set<string>();

    for (let idx = 0; idx < preserveCount; idx++) {
      const slot = child.dailyAllocation.items[idx];
      const resolved =
        slot && isValidRieCategory(slot.categoryId) && !seenIds.has(slot.imageId)
          ? await resolveStoredOrEngineIllustrationAsync(
              storage,
              slot.categoryId,
              slot.imageId,
              slot.variantSeed,
              ageGroup
            )
          : null;
      if (resolved) {
        seenIds.add(slot.imageId);
        validItems.push(slot);
        resolvedIllustrations.push(resolved);
      } else {
        repairedOrToppedUp = true;
        const fallbackFavs = favs.length > 0 ? [favs[idx % favs.length]] : [];
        const repairPlan = await assignDailyFromLibraryAsync(storage, {
          favoriteCategories: fallbackFavs,
          ageGroup,
          dateKey,
          childId: child.id,
          count: 1,
          excludeIds: Array.from(seenIds),
          recentIds: [...(child.recentDailyImageIds || []), ...Array.from(seenIds)],
          salt: `repair:${idx}`,
        });
        if (repairPlan.items[0] && repairPlan.resolvedIllustrations[0]) {
          seenIds.add(repairPlan.items[0].imageId);
          validItems.push(repairPlan.items[0]);
          resolvedIllustrations.push(repairPlan.resolvedIllustrations[0]);
        }
      }
    }

    if (validItems.length < targetCount) {
      repairedOrToppedUp = true;
      const missingCount = targetCount - validItems.length;
      const topupPlan = await assignDailyFromLibraryAsync(storage, {
        favoriteCategories: favs,
        ageGroup,
        dateKey,
        childId: child.id,
        count: missingCount,
        excludeIds: Array.from(seenIds),
        recentIds: child.recentDailyImageIds || [],
        salt: `topup:${targetCount}`,
      });
      for (let i = 0; i < topupPlan.items.length; i++) {
        const item = topupPlan.items[i];
        const ill = topupPlan.resolvedIllustrations[i];
        if (item && ill && !seenIds.has(item.imageId)) {
          seenIds.add(item.imageId);
          validItems.push(item);
          resolvedIllustrations.push(ill);
        }
      }
      child.recentDailyImageIds = Array.from(
        new Set([...(child.recentDailyImageIds || []), ...validItems.map((i) => i.imageId)])
      ).slice(-40);
    } else if (existingCount !== targetCount) {
      repairedOrToppedUp = true;
    }

    const usageStats = buildUsageStats(validItems, child.dailyAllocation.accessedImageIds);
    if (repairedOrToppedUp) {
      child.dailyAllocation = {
        dateKey,
        timezone,
        items: validItems,
        accessedImageIds: usageStats.accessedImageIds,
      };
      if (!options.skipWrite) {
        await storage.saveChildDailyAllocation({
          parentId: parent.id,
          childId: child.id,
          dailyAllocation: child.dailyAllocation,
          recentDailyImageIds: child.recentDailyImageIds || [],
        });
      }
    }
    return {
      dateKey,
      timezone,
      items: validItems,
      accessedImageIds: usageStats.accessedImageIds,
      dailyAllowance: usageStats.dailyAllowance,
      dailyUsedCount: usageStats.dailyUsedCount,
      dailyRemainingCount: usageStats.dailyRemainingCount,
      resolvedIllustrations,
    };
  }

  const assigned = await assignDailyFromLibraryAsync(storage, {
    favoriteCategories: favs,
    ageGroup,
    dateKey,
    childId: child.id,
    count: targetCount,
    recentIds: child.recentDailyImageIds || [],
    salt: options.salt || 'daily',
  });

  child.dailyAllocation = {
    dateKey,
    timezone,
    items: assigned.items,
    accessedImageIds: [],
  };
  child.recentDailyImageIds = Array.from(
    new Set([...(child.recentDailyImageIds || []), ...assigned.items.map((i) => i.imageId)])
  ).slice(-40);

  if (!options.skipWrite) {
    await storage.saveChildDailyAllocation({
      parentId: parent.id,
      childId: child.id,
      dailyAllocation: child.dailyAllocation,
      recentDailyImageIds: child.recentDailyImageIds,
    });
  }

  const usageStats = buildUsageStats(assigned.items, []);
  return {
    dateKey,
    timezone,
    items: assigned.items,
    accessedImageIds: usageStats.accessedImageIds,
    dailyAllowance: usageStats.dailyAllowance,
    dailyUsedCount: usageStats.dailyUsedCount,
    dailyRemainingCount: usageStats.dailyRemainingCount,
    resolvedIllustrations: assigned.resolvedIllustrations,
  };
}

async function recordDailyImageAccess(
  storage: PikkoStorageAdapter,
  parent: StoredParent,
  child: StoredChildProfile,
  imageId: string,
  options: { skipWrite?: boolean; env?: NodeJS.ProcessEnv } = {}
) {
  const env = options.env || process.env;
  const allocation = await ensureDailyAllocationForChild(storage, parent, child, {
    skipWrite: true,
    env,
  });
  const isAllocatedToday = allocation.items.some((item) => item.imageId === imageId);
  let changed = false;

  if (isAllocatedToday && child.dailyAllocation) {
    const prev = Array.isArray(child.dailyAllocation.accessedImageIds)
      ? child.dailyAllocation.accessedImageIds
      : [];
    if (!prev.includes(imageId)) {
      child.dailyAllocation.accessedImageIds = [...prev, imageId];
      changed = true;
    }
  }

  if (changed && !options.skipWrite && child.dailyAllocation) {
    await storage.saveChildDailyAllocation({
      parentId: parent.id,
      childId: child.id,
      dailyAllocation: child.dailyAllocation,
      recentDailyImageIds: child.recentDailyImageIds || [],
    });
  }

  const accessedImageIds = Array.from(
    new Set(child.dailyAllocation?.accessedImageIds || allocation.accessedImageIds)
  );
  const dailyAllowance =
    parent.subscriptionPlan === 'free' ? getFreeDailyImageAllowance(env) : null;
  const dailyUsedCount = accessedImageIds.length;
  const dailyRemainingCount =
    dailyAllowance !== null ? Math.max(0, dailyAllowance - dailyUsedCount) : null;

  return {
    allocation,
    accessedImageIds,
    dailyAllowance,
    dailyUsedCount,
    dailyRemainingCount,
  };
}

function resolveScopedChildId(
  req: AuthedRequest,
  requestedChildId: string
): { ok: true; childId: string } | { ok: false } {
  if (req.authScope === 'child-device' && req.authChildId) {
    if (requestedChildId && requestedChildId !== req.authChildId) {
      return { ok: false };
    }
    return { ok: true, childId: req.authChildId };
  }
  return { ok: true, childId: requestedChildId };
}

function requireParentSession(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.authScope !== 'session') {
    res.status(403).json({
      error: 'Parent sign-in is required to access parent settings or device management.',
      code: 'PARENT_LOGIN_REQUIRED',
    });
    return;
  }
  next();
}

export async function createPikkoRuntime(options: CreatePikkoAppOptions = {}): Promise<PikkoRuntime> {
  const env = options.env || process.env;
  if (options.dataDir) {
    activeDataDirOverride = path.resolve(options.dataDir);
  }
  const dataDir = options.dataDir ? path.resolve(options.dataDir) : getDataDir();

  if (
    env.NODE_ENV === 'production' &&
    env.PIKKO_ALLOW_LOCAL_STORAGE_DEV !== '1' &&
    !(env.PIKKO_SESSION_SECRET || '').trim()
  ) {
    throw new Error(
      'Production startup aborted: PIKKO_SESSION_SECRET is required in NODE_ENV=production.'
    );
  }

  const { storage, objectStorage } = createRuntimeStorage({
    dataDir,
    databaseUrl: options.databaseUrl,
    poolOverride: options.poolOverride,
    objectStorageOverride: options.objectStorageOverride,
    s3ClientOverride: options.s3ClientOverride,
    env,
  });

  await storage.init();
  await initializeAndSeedLibraryAsync(storage);

  const sendTemplateEmail = (
    to: string,
    type: Parameters<typeof sendPikkoTemplateEmail>[1],
    params: Parameters<typeof sendPikkoTemplateEmail>[2]
  ) =>
    sendPikkoTemplateEmail(
      to,
      type,
      params,
      options.mailTransportOverride,
      options.emailFetchOverride,
      env
    );

  const requireAuth = asyncRoute(async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const decoded = verifyToken(token, env);
    if (!decoded || typeof decoded.sub !== 'string') {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }

    if (decoded.scope === 'session') {
      if (typeof decoded.jti === 'string' && (await storage.isTokenRevoked(decoded.jti))) {
        res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
        return;
      }
      const parent = await storage.getParentById(decoded.sub);
      const currentVersion = parent?.sessionVersion || 1;
      const tokenVersion = typeof decoded.ver === 'number' ? decoded.ver : 1;
      if (
        !parent ||
        (parent.accountStatus && parent.accountStatus !== 'active') ||
        tokenVersion !== currentVersion
      ) {
        res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
        return;
      }
      req.authParentId = decoded.sub;
      req.authScope = 'session';
      req.authTokenJti = typeof decoded.jti === 'string' ? decoded.jti : undefined;
      req.authTokenExp = typeof decoded.exp === 'number' ? decoded.exp : undefined;
      req.authSessionVersion = currentVersion;
      next();
      return;
    }

    if (
      decoded.scope === 'child-device' &&
      typeof decoded.ch === 'string' &&
      typeof decoded.dev === 'string' &&
      typeof decoded.ver === 'number'
    ) {
      const record = await storage.getDeviceAuthRecord(decoded.sub, decoded.ch, decoded.dev);
      if (
        !record ||
        (record.parent.accountStatus && record.parent.accountStatus !== 'active') ||
        record.device.status !== 'active' ||
        record.device.sessionVersion !== decoded.ver ||
        !record.device.sessionTokenHash ||
        record.device.sessionExpiresAt <= Date.now()
      ) {
        res.status(401).json({
          error: 'This device shortcut session has expired or been signed out. Please sign in again.',
          code: 'DEVICE_SESSION_INVALID',
        });
        return;
      }
      req.authParentId = decoded.sub;
      req.authScope = 'child-device';
      req.authChildId = decoded.ch;
      req.authDeviceId = decoded.dev;
      next();
      return;
    }

    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  });

  const requireParentPin = asyncRoute(async (req, res, next) => {
    const parentId = req.authParentId;
    if (!parentId || req.authScope !== 'session') {
      res.status(403).json({
        error: 'Parent authentication is required.',
        code: 'PARENT_LOGIN_REQUIRED',
      });
      return;
    }
    const pinTokenHeader = req.headers['x-parent-pin-token'];
    const pinToken = typeof pinTokenHeader === 'string' ? pinTokenHeader.trim() : '';
    const expectedVer = req.authSessionVersion || 1;
    if (
      !pinToken ||
      !(await verifyParentUnlockToken(storage, pinToken, parentId, expectedVer, env))
    ) {
      res.status(403).json({
        error: 'Please enter your 6-digit Parent PIN to unlock parent controls.',
        code: 'PARENT_PIN_REQUIRED',
      });
      return;
    }
    next();
  });

  const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const decoded = verifyToken(token, env);
    if (!decoded) {
      res.status(401).json({ error: 'Admin session expired or invalid. Please sign in again.' });
      return;
    }
    if (decoded.scope !== 'admin' || decoded.sub !== 'pikko-admin') {
      res.status(403).json({ error: 'Forbidden: admin authorization required.' });
      return;
    }
    next();
  };

  const createPersistentIpRateLimiter = (opts: {
    prefix: string;
    maxAttempts: number;
    windowMs: number;
    code: string;
    message: string;
  }) => {
    return asyncRoute(async (req, res, next) => {
      const ip = req.ip || 'local';
      const bucketKey = `${opts.prefix}:${sha256Hex(ip)}`;
      const outcome = await storage.consumeRateLimit(bucketKey, opts.maxAttempts, opts.windowMs);
      if (!outcome.allowed) {
        res.setHeader('Retry-After', String(outcome.retryAfterSeconds));
        res.status(429).json({
          error: opts.message,
          code: opts.code,
          retryAfterSeconds: outcome.retryAfterSeconds,
        });
        return;
      }
      next();
    });
  };

  const checkPinResetIpRateLimit = async (req: Request, res: Response): Promise<boolean> => {
    const ip = req.ip || 'local';
    const outcome = await storage.consumeRateLimit(
      `pin-reset-ip:${sha256Hex(ip)}`,
      12,
      15 * 60 * 1000
    );
    if (!outcome.allowed) {
      res.status(429).json({
        error: 'Too many PIN recovery attempts. Please wait a few minutes and try again.',
        code: 'PIN_RESET_RATE_LIMITED',
        retryAfterSeconds: outcome.retryAfterSeconds,
      });
      return false;
    }
    return true;
  };

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (env.NODE_ENV === 'production' && isHttpsRequest(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (req, res, next) => {
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (originHeader) {
      const hostHeader = (
        (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
        req.headers.host ||
        ''
      )
        .split(',')[0]
        .trim()
        .toLowerCase();
      let allowed = false;
      try {
        const parsedOrigin = new URL(originHeader);
        if (hostHeader && parsedOrigin.host.toLowerCase() === hostHeader) {
          allowed = true;
        }
        const envUrl = env.APP_URL?.trim();
        if (!allowed && envUrl) {
          const parsedApp = new URL(envUrl);
          if (parsedApp.origin === parsedOrigin.origin) {
            allowed = true;
          }
        }
      } catch {
        allowed = false;
      }

      if (!allowed) {
        if (req.method === 'OPTIONS') {
          res.status(403).end();
          return;
        }
      } else {
        res.setHeader('Access-Control-Allow-Origin', originHeader);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Parent-Pin-Token, X-Requested-With'
        );
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '4mb' }));

  const loginRateLimit = createPersistentIpRateLimiter({
    prefix: 'login',
    maxAttempts: 20,
    windowMs: 10 * 60 * 1000,
    code: 'LOGIN_RATE_LIMITED',
    message: 'Too many sign-in attempts from this network. Please wait a few minutes and try again.',
  });
  const registerRateLimit = createPersistentIpRateLimiter({
    prefix: 'register',
    maxAttempts: 15,
    windowMs: 15 * 60 * 1000,
    code: 'REGISTER_RATE_LIMITED',
    message: 'Too many account creation attempts from this network. Please wait a few minutes and try again.',
  });
  const forgotPasswordRateLimit = createPersistentIpRateLimiter({
    prefix: 'forgot-pw',
    maxAttempts: 8,
    windowMs: 15 * 60 * 1000,
    code: 'PASSWORD_RESET_RATE_LIMITED',
    message: 'Too many password reset requests. Please wait a few minutes and try again.',
  });
  const shareLookupRateLimit = createPersistentIpRateLimiter({
    prefix: 'share',
    maxAttempts: 60,
    windowMs: 5 * 60 * 1000,
    code: 'SHARE_RATE_LIMITED',
    message: 'Too many shared link lookups. Please wait a moment and try again.',
  });

  app.get(
    '/api/health',
    asyncRoute(async (_req, res) => {
      const dbOk = await storage.ping();
      const emailStatus = getEmailConfigStatus(env);
      if (!dbOk) {
        res.status(503).json({
          ok: false,
          service: 'pikko-api',
          storageMode: storage.getMode(),
          objectStorageMode: objectStorage.getMode(),
          error: 'Database connectivity check failed.',
        });
        return;
      }
      res.json({
        ok: true,
        service: 'pikko-api',
        storageMode: storage.getMode(),
        objectStorageMode: objectStorage.getMode(),
        emailProvider: emailStatus.provider,
        emailConfigured: emailStatus.configured,
        supportEmail: PIKKO_CONTACT_EMAIL,
        freeDailyAllowance: getFreeDailyImageAllowance(env),
      });
    })
  );

  // 1. Parent Registration
  app.post(
    '/api/auth/register',
    registerRateLimit,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const parentName = typeof body.parentName === 'string' ? body.parentName.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const parentPin = typeof body.parentPin === 'string' ? body.parentPin.trim() : '';
      const confirmParentPin =
        typeof body.confirmParentPin === 'string' ? body.confirmParentPin.trim() : '';
      const childName = typeof body.childName === 'string' ? body.childName.trim() : '';
      const requestedAge = isValidAgeComplexity(body.ageGroup) ? body.ageGroup : '5-6';
      const consentAccepted = body.consentAccepted === true;
      const childPictureDataUrl =
        typeof body.childPictureDataUrl === 'string' && body.childPictureDataUrl.length > 0
          ? body.childPictureDataUrl
          : null;

      const rawPlan = body.subscriptionPlan;
      if (rawPlan !== undefined && rawPlan !== 'free') {
        if (rawPlan === 'basic' || rawPlan === 'creative-plus') {
          res.status(403).json({
            error:
              'Paid plans are coming soon. Only Free ($0) registration is open during the Soft Launch.',
            code: 'PAYMENT_REQUIRED',
          });
          return;
        }
        res.status(400).json({ error: 'Invalid subscription option selected.' });
        return;
      }

      const selectedPlan: SubscriptionPlanId = 'free';
      const activePlan: SubscriptionPlanId = 'free';
      const subscriptionStatus: SubscriptionStatus = 'active';

      if (parentName.length < 2 || parentName.length > 80) {
        res.status(400).json({ error: 'Please enter a parent or guardian name (2–80 characters).' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const pwError = validatePasswordStrength(password);
      if (pwError) {
        res.status(400).json({ error: pwError });
        return;
      }
      if (!isValidSixDigitPin(parentPin)) {
        res.status(400).json({ error: 'Please create a 6-digit numeric Parent PIN (0–9 only).' });
        return;
      }
      if (parentPin !== confirmParentPin) {
        res.status(400).json({ error: 'Parent PIN and Confirm Parent PIN do not match.' });
        return;
      }
      if (childName.length < 1 || childName.length > 60) {
        res.status(400).json({ error: 'Please enter your child’s first name or nickname.' });
        return;
      }
      if (!consentAccepted) {
        res.status(400).json({
          error: 'Parental consent is required before creating a child creative profile.',
        });
        return;
      }

      if (await storage.getParentByEmail(email)) {
        res.status(409).json({
          error: 'An account with this email address already exists. Please sign in instead.',
        });
        return;
      }

      let savedPicture: { filename: string; mime: string } | undefined;
      if (childPictureDataUrl) {
        const result = await validateAndSavePrivatePicture(objectStorage, childPictureDataUrl);
        if ('error' in result) {
          res.status(400).json({ error: result.error });
          return;
        }
        savedPicture = result;
      }

      const geo = await resolveApproximateCountry(req);
      const parentId = `par_${crypto.randomUUID()}`;
      const childId = `ch_${crypto.randomUUID()}`;
      const rawVerifyToken = crypto.randomBytes(24).toString('hex');
      const nowIso = new Date().toISOString();

      const newParent: StoredParent = {
        id: parentId,
        parentName,
        email,
        passwordHash: hashSecret(password),
        parentPinHash: hashSecret(parentPin),
        pinConfirmed: true,
        pinFailedAttempts: 0,
        timezone: DEFAULT_TIMEZONE,
        emailVerified: false,
        verificationTokenHash: sha256Hex(rawVerifyToken),
        verificationExpiresAt: Date.now() + 24 * 60 * 60 * 1000,
        parentConsentAcceptedAt: nowIso,
        subscriptionPlan: activePlan,
        selectedPlan,
        subscriptionStatus,
        creditsUsedThisMonth: 0,
        creditsResetDate: getNextMonthResetIso(),
        isTestAccount: false,
        accountStatus: 'active',
        sessionVersion: 1,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        createdAt: nowIso,
      };

      const newChild: StoredChildProfile = {
        id: childId,
        parentId,
        childName,
        ageGroup: requestedAge,
        pictureFile: savedPicture?.filename,
        pictureMime: savedPicture?.mime,
        customColors: [],
        interests: ['Dinosaurs', 'Space'],
        favoriteCategories: [],
        recentDailyImageIds: [],
        createdAt: nowIso,
      };

      let initialDaily: Awaited<ReturnType<typeof ensureDailyAllocationForChild>>;
      try {
        initialDaily = await ensureDailyAllocationForChild(storage, newParent, newChild, {
          skipWrite: true,
          env,
        });
        await storage.registerFamily({ parent: newParent, child: newChild });
        await storage.recordRegistrationEvent({
          parentId,
          registeredAt: nowIso,
          dayKey: getUtcDayKey(),
          countryCode: geo.countryCode,
          countryName: geo.countryName,
          initialPlan: selectedPlan,
        });
      } catch (err) {
        await removePrivatePictureIfExists(objectStorage, savedPicture?.filename);
        throw err;
      }

      const origin = buildAppOrigin(req, env);
      const verifyUrl = `${origin}/#verify-email=${rawVerifyToken}`;
      const emailDelivery: EmailDeliveryResult = await sendTemplateEmail(
        email,
        'registration-welcome-verify',
        {
          parentName,
          childName,
          actionUrl: verifyUrl,
        }
      );

      const token = signSessionToken(parentId, newParent.sessionVersion || 1, env);
      const parentUnlockToken = signParentUnlockToken(
        parentId,
        newParent.sessionVersion || 1,
        env
      );
      let statusMessage = '';
      if (emailDelivery.sent) {
        statusMessage = `Free family account created! We sent a confirmation and verification link from PIKKO (${PIKKO_CONTACT_EMAIL}) to ${email}.`;
      } else if (emailDelivery.reason === 'MISSING_SMTP_CONFIG') {
        statusMessage = `Free family account created with your 6-digit Parent PIN! Email delivery is not configured on this server yet, so use the verification preview link below or contact ${PIKKO_CONTACT_EMAIL}.`;
      } else {
        statusMessage = `Free family account created, but our confirmation email to ${email} could not be delivered (${emailDelivery.error || 'Email delivery error'}). You can resend verification from Parent Settings or email ${PIKKO_CONTACT_EMAIL}.`;
      }

      res.status(201).json({
        token,
        parentUnlockToken,
        parent: sanitizeParent(newParent, [], env),
        children: [sanitizeChild(newChild)],
        resolvedIllustrations: initialDaily.resolvedIllustrations,
        emailDelivery,
        verificationPreviewToken:
          env.NODE_ENV !== 'production' && emailDelivery.reason === 'MISSING_SMTP_CONFIG'
            ? rawVerifyToken
            : undefined,
        message: statusMessage,
      });
    })
  );

  // 1b. Confirm Parent PIN Saved
  app.post(
    '/api/auth/confirm-pin',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      family.parent.pinConfirmed = true;
      await storage.saveParent(family.parent);
      res.json({ parent: sanitizeParent(family.parent, family.registeredDevices, env) });
    })
  );

  // 1c. Verify 6-Digit Parent PIN (With Atomic Brute-Force Lockout)
  app.post(
    '/api/auth/verify-pin',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, registeredDevices } = family;

      if (!parent.parentPinHash) {
        res.status(400).json({
          error: 'This account does not have a Parent PIN yet. Please set one using your password.',
          code: 'PIN_NOT_INITIALIZED',
        });
        return;
      }

      if (parent.pinLockedUntil && parent.pinLockedUntil > Date.now()) {
        const retryAfterSeconds = Math.ceil((parent.pinLockedUntil - Date.now()) / 1000);
        res.status(429).json({
          error: `Too many incorrect PIN attempts. Please wait ${Math.ceil(
            retryAfterSeconds / 60
          )} minute(s) before trying again.`,
          retryAfterSeconds,
        });
        return;
      }

      if (!isValidSixDigitPin(pin)) {
        res.status(400).json({ error: 'Please enter a 6-digit numeric Parent PIN.' });
        return;
      }

      if (!verifySecret(pin, parent.parentPinHash)) {
        const failRes = await storage.recordFailedPinAttempt(
          parent.id,
          MAX_PIN_ATTEMPTS,
          PIN_LOCKOUT_MS
        );
        if (failRes.locked) {
          res.status(429).json({
            error:
              'Too many incorrect PIN attempts. Parent access is temporarily locked for 5 minutes.',
            retryAfterSeconds: failRes.retryAfterSeconds,
          });
          return;
        }
        const remaining = MAX_PIN_ATTEMPTS - failRes.attempts;
        res.status(401).json({
          error: `Incorrect Parent PIN. ${remaining} attempt${
            remaining === 1 ? '' : 's'
          } remaining before temporary lockout.`,
          remainingAttempts: remaining,
        });
        return;
      }

      const updatedParent = (await storage.clearPinFailuresAndConfirm(parent.id)) || parent;
      const parentUnlockToken = signParentUnlockToken(
        updatedParent.id,
        updatedParent.sessionVersion || 1,
        env
      );
      res.json({
        parentUnlockToken,
        expiresInSeconds: Math.floor(PARENT_UNLOCK_TTL_MS / 1000),
        parent: sanitizeParent(updatedParent, registeredDevices, env),
      });
    })
  );

  // 1d. Initialize Legacy PIN
  app.post(
    '/api/auth/setup-legacy-pin',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const password = typeof body.password === 'string' ? body.password : '';
      const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';
      const confirmPin = typeof body.confirmPin === 'string' ? body.confirmPin.trim() : '';

      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, registeredDevices } = family;

      if (parent.parentPinHash) {
        res.status(400).json({ error: 'A Parent PIN is already configured for this account.' });
        return;
      }
      if (!password || !verifySecret(password, parent.passwordHash)) {
        res.status(401).json({ error: 'Incorrect account password.' });
        return;
      }
      if (!isValidSixDigitPin(newPin)) {
        res.status(400).json({ error: 'Parent PIN must be exactly 6 numeric digits (0–9).' });
        return;
      }
      if (newPin !== confirmPin) {
        res.status(400).json({ error: 'Parent PIN and Confirm PIN do not match.' });
        return;
      }

      parent.parentPinHash = hashSecret(newPin);
      parent.pinConfirmed = true;
      parent.pinFailedAttempts = 0;
      await storage.saveParent(parent);

      const parentUnlockToken = signParentUnlockToken(parent.id, parent.sessionVersion || 1, env);
      res.json({
        parentUnlockToken,
        parent: sanitizeParent(parent, registeredDevices, env),
      });
    })
  );

  // 1e. Change 6-Digit Parent PIN
  app.post(
    '/api/auth/change-pin',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const currentPin = typeof body.currentPin === 'string' ? body.currentPin.trim() : '';
      const currentPassword =
        typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';

      if (!isValidSixDigitPin(newPin)) {
        res.status(400).json({ error: 'New Parent PIN must be exactly 6 digits (000000–999999).' });
        return;
      }

      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, registeredDevices } = family;

      const pinValid =
        parent.parentPinHash &&
        isValidSixDigitPin(currentPin) &&
        verifySecret(currentPin, parent.parentPinHash);
      const passwordValid =
        Boolean(currentPassword) && verifySecret(currentPassword, parent.passwordHash);

      if (!pinValid && !passwordValid) {
        res.status(401).json({
          error:
            'Please verify your current 6-digit PIN or account password before changing your PIN.',
        });
        return;
      }

      parent.parentPinHash = hashSecret(newPin);
      parent.pinConfirmed = true;
      parent.pinFailedAttempts = 0;
      delete parent.pinLockedUntil;
      parent.lastPinChangedNotificationAt = new Date().toISOString();
      await storage.saveParent(parent);

      const emailDelivery = await sendTemplateEmail(parent.email, 'security-pin-changed', {
        parentName: parent.parentName,
      });

      const parentUnlockToken = signParentUnlockToken(parent.id, parent.sessionVersion || 1, env);
      res.json({
        parentUnlockToken,
        parent: sanitizeParent(parent, registeredDevices, env),
        emailDelivery,
        message: emailDelivery.sent
          ? `Your 6-digit Parent PIN has been updated and a security alert was sent from PIKKO (${PIKKO_CONTACT_EMAIL}).`
          : 'Your 6-digit Parent PIN has been updated securely.',
      });
    })
  );

  // 1f. Forgot Parent PIN
  app.post(
    '/api/auth/forgot-pin',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      if (body.confirmEmailOwnership !== true) {
        res.status(400).json({
          error: 'Please confirm that the displayed masked email belongs to your parent account.',
        });
        return;
      }

      const parent = await storage.getParentById(req.authParentId!);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const now = Date.now();
      const recentRequests = (parent.pinResetRequestTimestamps || []).filter(
        (ts) => now - ts < PIN_RECOVERY_WINDOW_MS
      );
      if (recentRequests.length >= MAX_PIN_RECOVERY_REQUESTS_PER_WINDOW) {
        const oldest = recentRequests[0];
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((oldest + PIN_RECOVERY_WINDOW_MS - now) / 1000)
        );
        res.status(429).json({
          error: `Recovery link limit reached (${MAX_PIN_RECOVERY_REQUESTS_PER_WINDOW} requests per 15 minutes). Please wait ${Math.ceil(
            retryAfterSeconds / 60
          )} minute(s) before requesting another link.`,
          code: 'PIN_RECOVERY_RATE_LIMITED',
          retryAfterSeconds,
        });
        return;
      }

      const rawResetToken = crypto.randomBytes(32).toString('hex');
      parent.pinResetTokenHash = sha256Hex(rawResetToken);
      parent.pinResetExpiresAt = now + PIN_RESET_TTL_MS;
      parent.pinResetRequestTimestamps = [...recentRequests, now];
      await storage.saveParent(parent);

      const maskedEmail = maskEmailAddress(parent.email);
      const resetUrl = `${buildAppOrigin(req, env)}/#pin-reset=${rawResetToken}`;
      const emailDelivery = await sendTemplateEmail(parent.email, 'pin-recovery', {
        parentName: parent.parentName,
        actionUrl: resetUrl,
        expiresInText: '15 minutes',
      });

      if (isEmailDeliveryFailure(emailDelivery)) {
        res.status(502).json({
          error: `We could not deliver the PIN recovery email to ${maskedEmail} right now (${emailDelivery.error || 'Email delivery error'}). Please contact ${PIKKO_CONTACT_EMAIL} if this persists.`,
          maskedEmail,
          emailDelivery,
        });
        return;
      }

      res.json({
        maskedEmail,
        expiresInMinutes: 15,
        emailDeliveryMode: emailDelivery.sent ? 'smtp' : 'development-preview',
        emailDelivery,
        pinRecoveryPreviewToken:
          env.NODE_ENV !== 'production' && emailDelivery.reason === 'MISSING_SMTP_CONFIG'
            ? rawResetToken
            : undefined,
        message: emailDelivery.sent
          ? `A single-use PIN recovery link (valid for 15 minutes) has been sent from PIKKO (${PIKKO_CONTACT_EMAIL}) to ${maskedEmail}.`
          : `Development Preview Mode: No external email credentials are configured, so no real email was sent to ${maskedEmail}. Use the secure one-time recovery link below (expires in 15 minutes).`,
      });
    })
  );

  // 1g. Verify Parent PIN Recovery Token Validity
  app.get(
    '/api/auth/verify-pin-reset-token',
    asyncRoute(async (req, res) => {
      if (!(await checkPinResetIpRateLimit(req, res))) return;
      const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
        res.status(400).json({ error: 'This PIN recovery link is invalid or has expired.' });
        return;
      }

      const tokenHash = sha256Hex(token);
      const parent = await storage.findParentByPinResetTokenHash(tokenHash, Date.now());
      if (!parent) {
        res.status(400).json({ error: 'This PIN recovery link is invalid, expired, or already used.' });
        return;
      }

      res.json({
        valid: true,
        maskedEmail: maskEmailAddress(parent.email),
      });
    })
  );

  // 1h. Complete Parent PIN Reset with Single-Use Recovery Token
  app.post(
    '/api/auth/reset-pin-with-token',
    asyncRoute(async (req, res) => {
      if (!(await checkPinResetIpRateLimit(req, res))) return;
      const body = req.body as Record<string, unknown>;
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';
      const confirmPin = typeof body.confirmPin === 'string' ? body.confirmPin.trim() : '';

      if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
        res.status(400).json({ error: 'This PIN recovery link is invalid, expired, or already used.' });
        return;
      }
      if (!isValidSixDigitPin(newPin) || !isValidSixDigitPin(confirmPin)) {
        res.status(400).json({ error: 'Both PIN entries must be exactly 6 numeric digits.' });
        return;
      }
      if (newPin !== confirmPin) {
        res.status(400).json({ error: 'The two 6-digit PIN entries do not match.' });
        return;
      }

      const tokenHash = sha256Hex(token);
      const parent = await storage.findParentByPinResetTokenHash(tokenHash, Date.now());
      if (!parent) {
        res.status(400).json({ error: 'This PIN recovery link is invalid, expired, or already used.' });
        return;
      }

      const completed = await storage.completePinResetWithToken({
        parentId: parent.id,
        tokenHash,
        newPinHash: hashSecret(newPin),
        changedAtIso: new Date().toISOString(),
      });
      if (!completed) {
        res.status(400).json({ error: 'This PIN recovery link is invalid, expired, or already used.' });
        return;
      }

      const maskedEmail = maskEmailAddress(parent.email);
      const emailDelivery = await sendTemplateEmail(parent.email, 'security-pin-changed', {
        parentName: parent.parentName,
      });

      res.json({
        ok: true,
        maskedEmail,
        emailDeliveryMode: emailDelivery.sent ? 'smtp' : 'development-preview',
        emailDelivery,
        message: emailDelivery.sent
          ? `Your new 6-digit Parent PIN is saved and a security alert was emailed from PIKKO (${PIKKO_CONTACT_EMAIL}) to ${maskedEmail}.`
          : `Your new 6-digit Parent PIN is saved and your previous PIN no longer works. (${
              emailDelivery.reason === 'MISSING_SMTP_CONFIG'
                ? 'Transactional email is not configured on this server yet.'
                : `Email alert could not be sent: ${emailDelivery.error || 'Email delivery error'}`
            })`,
      });
    })
  );

  // 2. Verify Email Ownership
  app.post(
    '/api/auth/verify-email',
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!token) {
        res.status(400).json({ error: 'Verification token is required.' });
        return;
      }

      const tokenHash = sha256Hex(token);
      const parent = await storage.findParentByVerificationTokenHash(tokenHash, Date.now());
      if (!parent || (parent.accountStatus && parent.accountStatus !== 'active')) {
        res.status(400).json({ error: 'Verification link is invalid or has expired.' });
        return;
      }

      parent.emailVerified = true;
      delete parent.verificationTokenHash;
      delete parent.verificationExpiresAt;
      await storage.saveParent(parent);

      const emailDelivery = await sendTemplateEmail(parent.email, 'parent-notification', {
        parentName: parent.parentName,
        detailText: `Your email (${parent.email}) has been verified for your PIKKO family account. If you ever need assistance, write to ${PIKKO_CONTACT_EMAIL}.`,
      });

      const family = await storage.getParentFamily(parent.id);
      res.json({
        parent: sanitizeParent(parent, family?.registeredDevices || [], env),
        children: (family?.children || []).map(sanitizeChild),
        emailDelivery,
        message: 'Email verified successfully!',
      });
    })
  );

  // 3. Resend Verification Email
  app.post(
    '/api/auth/resend-verification',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const parentId = req.authParentId!;
      const cooldown = await storage.consumeRateLimit(`resend-verify:${parentId}`, 1, 30_000);
      if (!cooldown.allowed) {
        res.status(429).json({
          error: 'Please wait a moment before requesting another verification email.',
          retryAfterSeconds: cooldown.retryAfterSeconds,
        });
        return;
      }
      const parent = await storage.getParentById(parentId);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const rawVerifyToken = crypto.randomBytes(24).toString('hex');
      parent.verificationTokenHash = sha256Hex(rawVerifyToken);
      parent.verificationExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
      await storage.saveParent(parent);

      const verifyUrl = `${buildAppOrigin(req, env)}/#verify-email=${rawVerifyToken}`;
      const emailDelivery = await sendTemplateEmail(parent.email, 'email-verification', {
        parentName: parent.parentName,
        actionUrl: verifyUrl,
      });

      if (isEmailDeliveryFailure(emailDelivery)) {
        res.status(502).json({
          error: `We could not deliver your verification email (${emailDelivery.error || 'Email delivery error'}). Please contact ${PIKKO_CONTACT_EMAIL} if this continues.`,
          emailDelivery,
        });
        return;
      }

      res.json({
        emailDelivery,
        verificationPreviewToken:
          env.NODE_ENV !== 'production' && emailDelivery.reason === 'MISSING_SMTP_CONFIG'
            ? rawVerifyToken
            : undefined,
        message: emailDelivery.sent
          ? `A new verification email from PIKKO (${PIKKO_CONTACT_EMAIL}) has been sent to ${parent.email}.`
          : 'Email delivery is not configured on this server yet, so a local verification preview link was prepared below.',
      });
    })
  );

  // 4. Sign In
  app.post(
    '/api/auth/login',
    loginRateLimit,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const sessionId =
        typeof body.sessionId === 'string' && body.sessionId.trim()
          ? body.sessionId.trim().slice(0, 80)
          : `sess_${crypto.randomUUID()}`;

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Please enter both your email address and password.' });
        return;
      }

      const geo = await resolveApproximateCountry(req);
      const ua = parseUserAgentSummary(req.headers['user-agent']);
      const parent = await storage.getParentByEmail(email);
      const nowIso = new Date().toISOString();
      const dayKey = getUtcDayKey();

      if (!parent || !verifySecret(password, parent.passwordHash)) {
        await storage.recordFailedSignInEvent({
          id: `fail_${crypto.randomUUID()}`,
          attemptedAt: nowIso,
          dayKey,
          emailMasked: maskEmailAddress(email),
          reason: parent ? 'invalid_password' : 'unknown_account',
          countryCode: geo.countryCode,
          countryName: geo.countryName,
          deviceCategory: ua.deviceCategory,
        });
        res.status(401).json({ error: 'Invalid email address or password.' });
        return;
      }

      if (parent.accountStatus === 'suspended' || parent.accountStatus === 'deleted') {
        await storage.recordFailedSignInEvent({
          id: `fail_${crypto.randomUUID()}`,
          attemptedAt: nowIso,
          dayKey,
          emailMasked: maskEmailAddress(email),
          reason: `account_${parent.accountStatus}`,
          countryCode: geo.countryCode,
          countryName: geo.countryName,
          deviceCategory: ua.deviceCategory,
        });
        res.status(403).json({
          error: `This account is currently inactive. Please contact PIKKO support at ${PIKKO_CONTACT_EMAIL}.`,
        });
        return;
      }

      parent.lastLoginAt = nowIso;
      if (!parent.countryCode || parent.countryCode === 'LOCAL' || parent.countryCode === 'ZZ') {
        parent.countryCode = geo.countryCode;
        parent.countryName = geo.countryName;
      }
      await storage.saveParent(parent);

      const family = await storage.getParentFamily(parent.id);
      const parentChildren = family?.children || [];
      const registeredDevices = family?.registeredDevices || [];

      const resolvedDailyIllustrations: RieIllustration[] = [];
      for (const child of parentChildren) {
        const allocation = await ensureDailyAllocationForChild(storage, parent, child, { env });
        resolvedDailyIllustrations.push(...allocation.resolvedIllustrations);
      }

      const cookies = parseCookies(req);
      const installId = cookies[DEVICE_INSTALL_COOKIE_NAME];
      if (installId) {
        const installHash = sha256Hex(installId);
        const existingDev = registeredDevices.find(
          (d) =>
            d.parentId === parent.id &&
            d.status !== 'revoked' &&
            d.installIdHash === installHash
        );
        if (existingDev) {
          existingDev.lastUsedAt = nowIso;
          await storage.saveRegisteredDevices([existingDev]);
        }
      }

      const devRecalc = recalculateDevicesListForParent(registeredDevices, parent);
      if (devRecalc.changedDevices.length > 0) {
        await storage.saveRegisteredDevices(devRecalc.changedDevices);
      }

      await storage.recordSignInEvent({
        id: `sin_${crypto.randomUUID()}`,
        parentId: parent.id,
        signedInAt: nowIso,
        dayKey,
        sessionId,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        deviceCategory: ua.deviceCategory,
        browserCategory: ua.browserCategory,
        subscriptionPlan: parent.subscriptionPlan,
      });

      const token = signSessionToken(parent.id, parent.sessionVersion || 1, env);
      res.json({
        token,
        parent: sanitizeParent(parent, registeredDevices, env),
        children: parentChildren.map(sanitizeChild),
        resolvedIllustrations: resolvedDailyIllustrations,
      });
    })
  );

  // 4b. Server-Side Sign Out
  app.post(
    '/api/auth/logout',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (req.authScope === 'session' && req.authTokenJti) {
        await storage.revokeToken(
          req.authTokenJti,
          typeof req.authTokenExp === 'number'
            ? req.authTokenExp
            : Date.now() + 7 * 24 * 60 * 60 * 1000
        );
      }
      const pinTokenHeader = req.headers['x-parent-pin-token'];
      const pinToken = typeof pinTokenHeader === 'string' ? pinTokenHeader.trim() : '';
      if (pinToken) {
        const decodedPin = verifyToken(pinToken, env);
        if (typeof decodedPin?.jti === 'string') {
          await storage.revokeToken(
            decodedPin.jti,
            typeof decodedPin.exp === 'number'
              ? decodedPin.exp
              : Date.now() + PARENT_UNLOCK_TTL_MS
          );
        }
      }
      res.json({ ok: true });
    })
  );

  // 5. Forgot Password
  app.post(
    '/api/auth/forgot-password',
    forgotPasswordRateLimit,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid registered email address.' });
        return;
      }

      const candidate = await storage.getParentByEmail(email);
      const parent =
        candidate && (!candidate.accountStatus || candidate.accountStatus === 'active')
          ? candidate
          : null;

      let rawResetToken: string | undefined;
      let emailDelivery: EmailDeliveryResult;

      if (parent) {
        const now = Date.now();
        const recentRequests = (parent.passwordResetRequestTimestamps || []).filter(
          (ts) => now - ts < PIN_RECOVERY_WINDOW_MS
        );
        if (recentRequests.length >= MAX_PIN_RECOVERY_REQUESTS_PER_WINDOW) {
          res.status(429).json({
            error:
              'Too many password reset requests for this account. Please wait a few minutes before trying again.',
            code: 'PASSWORD_RESET_RATE_LIMITED',
          });
          return;
        }

        rawResetToken = crypto.randomBytes(24).toString('hex');
        parent.resetTokenHash = sha256Hex(rawResetToken);
        parent.resetExpiresAt = now + 30 * 60 * 1000;
        parent.passwordResetRequestTimestamps = [...recentRequests, now];
        await storage.saveParent(parent);

        const resetUrl = `${buildAppOrigin(req, env)}/#reset-password=${rawResetToken}`;
        emailDelivery = await sendTemplateEmail(parent.email, 'password-reset', {
          parentName: parent.parentName,
          actionUrl: resetUrl,
          expiresInText: '30 minutes',
        });

        if (isEmailDeliveryFailure(emailDelivery)) {
          res.status(502).json({
            error: `We could not deliver your password reset email (${emailDelivery.error || 'Email delivery error'}). Please contact ${PIKKO_CONTACT_EMAIL} if you need assistance.`,
            emailDelivery,
          });
          return;
        }
      } else {
        const cfg = getEmailConfigStatus(env);
        emailDelivery = {
          attempted: cfg.configured,
          sent: cfg.configured,
          provider: cfg.provider,
          fromAddress: cfg.fromAddress,
          fromName: cfg.fromName,
          replyTo: cfg.replyTo,
          reason: cfg.configured ? undefined : 'MISSING_SMTP_CONFIG',
          missingEnvVars: cfg.configured ? undefined : cfg.missingEnvVars,
        };
      }

      const mailConfigured = getEmailConfigStatus(env).configured;
      res.json({
        emailDelivery,
        resetPreviewToken:
          env.NODE_ENV !== 'production' && !mailConfigured && rawResetToken
            ? rawResetToken
            : undefined,
        message: mailConfigured
          ? `If an account exists for that email, a password-reset link from PIKKO (${PIKKO_CONTACT_EMAIL}) has been sent.`
          : env.NODE_ENV !== 'production'
          ? 'Email delivery is not configured in this local environment, so no real email was sent. If your email matched an account, use the local preview token below.'
          : `Email delivery is not configured on this server. Please contact ${PIKKO_CONTACT_EMAIL} for assistance.`,
      });
    })
  );

  // 5b. Verify Password Reset Token Validity
  app.get(
    '/api/auth/verify-password-reset-token',
    asyncRoute(async (req, res) => {
      if (!(await checkPinResetIpRateLimit(req, res))) return;
      const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
        res.status(400).json({ error: 'This password-reset link is invalid or has expired.' });
        return;
      }

      const tokenHash = sha256Hex(token);
      const parent = await storage.findParentByPasswordResetTokenHash(tokenHash, Date.now());
      if (!parent) {
        res.status(400).json({ error: 'This password-reset link is invalid or has expired.' });
        return;
      }

      res.json({
        valid: true,
        maskedEmail: maskEmailAddress(parent.email),
      });
    })
  );

  // 6. Reset Password with Token
  app.post(
    '/api/auth/reset-password',
    asyncRoute(async (req, res) => {
      if (!(await checkPinResetIpRateLimit(req, res))) return;
      const body = req.body as Record<string, unknown>;
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
        res.status(400).json({ error: 'This password-reset link is invalid or has expired.' });
        return;
      }
      const pwError = validatePasswordStrength(newPassword);
      if (pwError) {
        res.status(400).json({ error: pwError });
        return;
      }

      const tokenHash = sha256Hex(token);
      const parent = await storage.findParentByPasswordResetTokenHash(tokenHash, Date.now());
      if (!parent) {
        res.status(400).json({ error: 'This password-reset link is invalid or has expired.' });
        return;
      }

      parent.passwordHash = hashSecret(newPassword);
      parent.sessionVersion = (parent.sessionVersion || 1) + 1;
      delete parent.resetTokenHash;
      delete parent.resetExpiresAt;
      await storage.saveParent(parent);

      const emailDelivery = await sendTemplateEmail(parent.email, 'security-password-changed', {
        parentName: parent.parentName,
      });

      res.json({
        emailDelivery,
        message: emailDelivery.sent
          ? `Your password has been updated and a security confirmation was sent from PIKKO (${PIKKO_CONTACT_EMAIL}).`
          : 'Your password has been updated. You can now sign in with your new password.',
      });
    })
  );

  // 7. Get Current Authenticated Account
  app.get(
    '/api/auth/me',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, children: parentChildren, registeredDevices } = family;
      const devCalc = recalculateDevicesListForParent(registeredDevices, parent);
      if (devCalc.changedDevices.length > 0) {
        await storage.saveRegisteredDevices(devCalc.changedDevices);
      }

      const resolvedIllustrations: RieIllustration[] = [];
      for (const child of parentChildren) {
        const allocation = await ensureDailyAllocationForChild(storage, parent, child, { env });
        resolvedIllustrations.push(...allocation.resolvedIllustrations);
      }

      res.json({
        parent: sanitizeParent(parent, registeredDevices, env),
        children: parentChildren.map(sanitizeChild),
        resolvedIllustrations,
      });
    })
  );

  // 8. Change Subscription Plan
  app.post(
    '/api/account/subscription',
    requireAuth,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const plan = body.subscriptionPlan;
      if (plan !== 'free' && plan !== 'basic' && plan !== 'creative-plus') {
        res.status(400).json({ error: 'Invalid subscription plan selected.' });
        return;
      }

      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, registeredDevices } = family;

      if (plan !== 'free') {
        res.status(403).json({
          error:
            'Paid subscriptions are coming soon and are not active yet. Only Free ($0) accounts are open right now.',
          code: 'PAYMENT_REQUIRED',
        });
        return;
      }

      parent.subscriptionPlan = 'free';
      parent.selectedPlan = 'free';
      parent.subscriptionStatus = 'active';
      if (!parent.creditsResetDate) {
        parent.creditsResetDate = getNextMonthResetIso();
      }
      await storage.saveParent(parent);

      const devCalc = recalculateDevicesListForParent(registeredDevices, parent);
      if (devCalc.changedDevices.length > 0) {
        await storage.saveRegisteredDevices(devCalc.changedDevices);
      }

      res.json({
        parent: sanitizeParent(parent, registeredDevices, env),
        deviceSelectionRequired: devCalc.selectionRequired,
        message: devCalc.selectionRequired
          ? `Account plan is Free ($0/month). You currently have ${devCalc.activeCount} registered devices, which exceeds your limit of ${devCalc.limit}.`
          : 'Your Free ($0/month) plan is active.',
      });
    })
  );

  // 9. Update Child Profile
  app.post(
    '/api/account/child-profile',
    requireAuth,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const childId = typeof body.childId === 'string' ? body.childId : '';
      const childName = typeof body.childName === 'string' ? body.childName.trim() : undefined;
      const rawAgeGroup = body.ageGroup;
      const removePicture = body.removePicture === true;
      const childPictureDataUrl =
        typeof body.childPictureDataUrl === 'string' && body.childPictureDataUrl.length > 0
          ? body.childPictureDataUrl
          : undefined;

      if (rawAgeGroup !== undefined && !isValidAgeComplexity(rawAgeGroup)) {
        res.status(400).json({ error: 'Invalid child age complexity tier.' });
        return;
      }

      const parent = await storage.getParentById(req.authParentId!);
      const child = childId ? await storage.getChildForParent(req.authParentId!, childId) : null;
      if (!parent || !child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      if (childName !== undefined) {
        if (childName.length < 1 || childName.length > 60) {
          res.status(400).json({ error: 'Child name must be 1–60 characters.' });
          return;
        }
        child.childName = childName;
      }

      let ageChanged = false;
      if (rawAgeGroup !== undefined && rawAgeGroup !== child.ageGroup) {
        child.ageGroup = rawAgeGroup;
        ageChanged = true;
      }

      let previousPictureToRemove: string | undefined;
      if (removePicture) {
        previousPictureToRemove = child.pictureFile;
        delete child.pictureFile;
        delete child.pictureMime;
      } else if (childPictureDataUrl) {
        const saved = await validateAndSavePrivatePicture(objectStorage, childPictureDataUrl);
        if ('error' in saved) {
          res.status(400).json({ error: saved.error });
          return;
        }
        previousPictureToRemove = child.pictureFile;
        child.pictureFile = saved.filename;
        child.pictureMime = saved.mime;
      }

      const allocation = await ensureDailyAllocationForChild(storage, parent, child, {
        forceRegenerate: ageChanged,
        salt: ageChanged ? `age-${Date.now()}` : undefined,
        skipWrite: true,
        env,
      });

      await storage.saveChildProfile(child);
      if (previousPictureToRemove) {
        await removePrivatePictureIfExists(objectStorage, previousPictureToRemove);
      }

      res.json({
        child: sanitizeChild(child),
        dailyAllocation: {
          dateKey: allocation.dateKey,
          timezone: allocation.timezone,
          items: allocation.items,
          accessedImageIds: allocation.accessedImageIds,
        },
        dailyAllowance: allocation.dailyAllowance,
        dailyUsedCount: allocation.dailyUsedCount,
        dailyRemainingCount: allocation.dailyRemainingCount,
        resolvedIllustrations: allocation.resolvedIllustrations,
      });
    })
  );

  // 9b. Update Parent Settings: Favourite Categories & Timezone
  app.put(
    '/api/account/child-preferences',
    requireAuth,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const childId = typeof body.childId === 'string' ? body.childId : '';
      const rawFavorites = body.favoriteCategories;
      const timezone = typeof body.timezone === 'string' ? body.timezone.trim() : undefined;

      if (!Array.isArray(rawFavorites)) {
        res.status(400).json({ error: 'favoriteCategories must be an array.' });
        return;
      }

      const dedupedFavs: RieCategoryId[] = [];
      for (const item of rawFavorites) {
        if (typeof item !== 'string' || !isValidRieCategory(item)) {
          res.status(400).json({ error: `Invalid category selected: ${String(item)}` });
          return;
        }
        if (!dedupedFavs.includes(item)) {
          dedupedFavs.push(item);
        }
      }

      if (dedupedFavs.length > 2) {
        res.status(400).json({
          error: 'You can select up to 2 favourite categories for your child.',
        });
        return;
      }

      if (timezone !== undefined && !isValidTimezone(timezone)) {
        res.status(400).json({ error: 'Please select a valid timezone.' });
        return;
      }

      const family = await storage.getParentFamily(req.authParentId!);
      const child = family?.children.find((c) => c.id === childId) || null;
      if (!family || !child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      if (timezone !== undefined) {
        family.parent.timezone = timezone;
        await storage.saveParent(family.parent);
      }

      const prevFavKey = (child.favoriteCategories || []).join(',');
      const nextFavKey = dedupedFavs.join(',');
      child.favoriteCategories = dedupedFavs;

      const allocation = await ensureDailyAllocationForChild(storage, family.parent, child, {
        forceRegenerate: prevFavKey !== nextFavKey || timezone !== undefined,
        salt: `pref-${Date.now()}`,
        skipWrite: true,
        env,
      });
      await storage.saveChildProfile(child);

      res.json({
        parent: sanitizeParent(family.parent, family.registeredDevices, env),
        child: sanitizeChild(child),
        dailyAllocation: {
          dateKey: allocation.dateKey,
          timezone: allocation.timezone,
          items: allocation.items,
          accessedImageIds: allocation.accessedImageIds,
        },
        dailyAllowance: allocation.dailyAllowance,
        dailyUsedCount: allocation.dailyUsedCount,
        dailyRemainingCount: allocation.dailyRemainingCount,
        resolvedIllustrations: allocation.resolvedIllustrations,
        message: 'Parent preferences & favourite categories saved!',
      });
    })
  );

  // 9c. Get Today's Daily Assigned Pictures
  app.get(
    '/api/account/daily-allocation',
    requireAuth,
    asyncRoute(async (req, res) => {
      const requestedChildId = typeof req.query.childId === 'string' ? req.query.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'This device shortcut can only access its assigned child profile.' });
        return;
      }
      const parent = await storage.getParentById(req.authParentId!);
      const child = await storage.getChildForParent(
        req.authParentId!,
        scoped.childId || undefined
      );
      if (!parent || !child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      const allocation = await ensureDailyAllocationForChild(storage, parent, child, { env });
      res.json({
        dailyAllocation: {
          dateKey: allocation.dateKey,
          timezone: allocation.timezone,
          items: allocation.items,
          accessedImageIds: allocation.accessedImageIds,
        },
        dailyAllowance: allocation.dailyAllowance,
        dailyUsedCount: allocation.dailyUsedCount,
        dailyRemainingCount: allocation.dailyRemainingCount,
        resolvedIllustrations: allocation.resolvedIllustrations,
        favoriteCategories: sanitizeChild(child).favoriteCategories,
      });
    })
  );

  // 9d. Record Daily Picture Usage
  app.post(
    '/api/account/daily-usage',
    requireAuth,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const requestedChildId = typeof body.childId === 'string' ? body.childId : '';
      const imageId = typeof body.imageId === 'string' ? body.imageId.trim().slice(0, 80) : '';
      if (!imageId) {
        res.status(400).json({ error: 'imageId is required.' });
        return;
      }

      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'This device shortcut can only access its assigned child profile.' });
        return;
      }

      const parent = await storage.getParentById(req.authParentId!);
      const child = await storage.getChildForParent(
        req.authParentId!,
        scoped.childId || undefined
      );
      if (!parent || !child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      const recorded = await recordDailyImageAccess(storage, parent, child, imageId, { env });
      res.json({
        dailyAllocation: {
          dateKey: recorded.allocation.dateKey,
          timezone: recorded.allocation.timezone,
          items: recorded.allocation.items,
          accessedImageIds: recorded.accessedImageIds,
        },
        dailyAllowance: recorded.dailyAllowance,
        dailyUsedCount: recorded.dailyUsedCount,
        dailyRemainingCount: recorded.dailyRemainingCount,
      });
    })
  );

  // 10. Private Authenticated Child Picture Endpoint (Local Disk or Private Backblaze B2)
  app.get(
    '/api/account/child-picture/:childId',
    requireAuth,
    asyncRoute(async (req, res) => {
      const { childId } = req.params;
      const scoped = resolveScopedChildId(req, childId);
      if (!scoped.ok) {
        res.status(403).end();
        return;
      }
      const child = await storage.getChildForParent(req.authParentId!, scoped.childId);
      if (!child || !child.pictureFile) {
        res.status(404).end();
        return;
      }
      const retrieved = await objectStorage.getObject(child.pictureFile);
      if (!retrieved) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', child.pictureMime || retrieved.contentType || 'image/png');
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(retrieved.buffer);
    })
  );

  // 11. Save Custom Colour Palette
  app.put(
    '/api/account/child-palette',
    requireAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const requestedChildId = typeof body.childId === 'string' ? body.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'This device shortcut can only update its assigned child profile.' });
        return;
      }
      const rawColors = body.customColors;

      if (!Array.isArray(rawColors) || rawColors.length > 20) {
        res.status(400).json({ error: 'Custom palette supports up to 20 additional colours.' });
        return;
      }

      const validColors: string[] = [];
      for (const item of rawColors) {
        if (typeof item !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(item)) {
          res.status(400).json({ error: 'All custom colours must be valid 6-digit hex colours.' });
          return;
        }
        const upper = item.toUpperCase();
        if (!validColors.includes(upper)) {
          validColors.push(upper);
        }
      }

      const child = await storage.getChildForParent(req.authParentId!, scoped.childId);
      if (!child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      child.customColors = validColors;
      await storage.saveChildProfile(child);
      res.json({ child: sanitizeChild(child) });
    })
  );

  // 11b. Persist Child Background Music Preferences
  app.put(
    '/api/account/child-music-preferences',
    requireAuth,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const requestedChildId = typeof body.childId === 'string' ? body.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({
          error: 'This device shortcut can only update music settings for its assigned child.',
        });
        return;
      }

      const child = await storage.getChildForParent(req.authParentId!, scoped.childId);
      if (!child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      const currentMuted = Boolean(child.musicPreferences?.muted);
      const currentPaused = child.musicPreferences?.paused ?? true;
      child.musicPreferences = {
        muted: typeof body.muted === 'boolean' ? body.muted : currentMuted,
        paused: typeof body.paused === 'boolean' ? body.paused : currentPaused,
      };
      await storage.saveChildProfile(child);
      res.json({ child: sanitizeChild(child) });
    })
  );

  // 12. Saved Artwork Gallery
  app.get(
    '/api/artwork/saved',
    requireAuth,
    asyncRoute(async (req, res) => {
      const requestedChildId = typeof req.query.childId === 'string' ? req.query.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'This device shortcut can only view its assigned child artworks.' });
        return;
      }
      const child = await storage.getChildForParent(
        req.authParentId!,
        scoped.childId || undefined
      );
      if (!child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      const artworks = await storage.listSavedArtworks(req.authParentId!, child.id);
      const resolvedIllustrations = await resolveIllustrationsList(
        storage,
        artworks.map((a) => ({
          categoryId: a.categoryId,
          imageId: a.imageId,
          variantSeed: a.variantSeed,
        }))
      );
      res.json({ artworks, resolvedIllustrations });
    })
  );

  app.post(
    '/api/artwork/saved',
    requireAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const requestedChildId = typeof body.childId === 'string' ? body.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'This device shortcut can only save artwork for its assigned child.' });
        return;
      }
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
      const imageId = typeof body.imageId === 'string' ? body.imageId.trim().slice(0, 80) : '';
      const categoryId = typeof body.categoryId === 'string' ? body.categoryId.trim() : '';
      const variantSeed =
        typeof body.variantSeed === 'number' && Number.isFinite(body.variantSeed)
          ? Math.max(0, Math.min(10000, Math.floor(body.variantSeed)))
          : 0;
      const actions = sanitizeCanvasActions(body.actions);

      if (!isValidRieCategory(categoryId) || !imageId || !title || !actions) {
        res.status(400).json({ error: 'Invalid artwork payload.' });
        return;
      }

      const parent = await storage.getParentById(req.authParentId!);
      const child = await storage.getChildForParent(req.authParentId!, scoped.childId);
      if (!parent || !child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const artworkId =
        typeof body.artworkId === 'string' && body.artworkId.startsWith('art_')
          ? body.artworkId
          : `art_${crypto.randomUUID()}`;

      const savedRecord = await storage.upsertSavedArtwork(
        {
          id: artworkId,
          parentId: req.authParentId!,
          childId: child.id,
          title,
          imageId,
          categoryId,
          variantSeed,
          actions,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        100
      );

      const usageStats = await recordDailyImageAccess(storage, parent, child, imageId, { env });
      res.status(201).json({
        artwork: savedRecord,
        dailyAllowance: usageStats.dailyAllowance,
        dailyUsedCount: usageStats.dailyUsedCount,
        dailyRemainingCount: usageStats.dailyRemainingCount,
        message: `Saved "${title}" to your gallery!`,
      });
    })
  );

  app.delete(
    '/api/artwork/saved/:artworkId',
    requireAuth,
    asyncRoute(async (req, res) => {
      const { artworkId } = req.params;
      const deleted = await storage.deleteSavedArtwork(
        req.authParentId!,
        artworkId,
        req.authScope === 'child-device' ? req.authChildId : undefined
      );
      if (!deleted) {
        res.status(404).json({ error: 'Artwork not found.' });
        return;
      }
      res.json({ ok: true });
    })
  );

  // 12b. Parent Dashboard: Child Activity Feed
  app.get(
    '/api/account/child-activity',
    requireAuth,
    requireParentSession,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const requestedChildId = typeof req.query.childId === 'string' ? req.query.childId.trim() : '';
      const family = await storage.getParentFamily(req.authParentId!);
      const child = family?.children.find((c) =>
        requestedChildId ? c.id === requestedChildId : true
      );
      if (!family || !child) {
        res.status(404).json({ error: 'Child profile not found.' });
        return;
      }
      const { parent, registeredDevices } = family;

      const allocation = await ensureDailyAllocationForChild(storage, parent, child, { env });
      const recentThresholdMs = Date.now() - 48 * 60 * 60 * 1000;

      const [rawSaved, childShared] = await Promise.all([
        storage.listSavedArtworks(parent.id, child.id),
        storage.listChildSharedArtworks(parent.id, child.id),
      ]);

      const childArtworks = rawSaved.map((a) => {
        const updatedMs = Date.parse(a.updatedAt) || 0;
        const isRecent = updatedMs >= recentThresholdMs;
        return {
          ...a,
          categoryLabel: getCategoryLabel(a.categoryId),
          actionCount: Array.isArray(a.actions) ? a.actions.length : 0,
          completionStatus: isRecent ? ('recently-saved' as const) : ('previously-saved' as const),
        };
      });

      const childDevices = registeredDevices
        .filter((d) => d.parentId === parent.id && d.childId === child.id)
        .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt));

      const resolvedIllustrations = await resolveIllustrationsList(storage, [
        ...childArtworks.map((a) => ({
          categoryId: a.categoryId,
          imageId: a.imageId,
          variantSeed: a.variantSeed,
        })),
        ...allocation.items.map((item) => ({
          categoryId: item.categoryId,
          imageId: item.imageId,
          variantSeed: item.variantSeed,
        })),
      ]);

      type ActivityItem = {
        id: string;
        type: 'artwork-saved' | 'artwork-shared' | 'daily-allocation' | 'device-activity';
        title: string;
        categoryLabel?: string;
        timestamp: string;
        detail: string;
      };

      const activityHistory: ActivityItem[] = [];

      for (const art of childArtworks) {
        const wasEdited = art.updatedAt !== art.createdAt;
        activityHistory.push({
          id: `hist-art-${art.id}`,
          type: 'artwork-saved',
          title: art.title,
          categoryLabel: art.categoryLabel,
          timestamp: art.updatedAt,
          detail: wasEdited
            ? `Updated saved artwork (${art.actionCount} strokes/fills)`
            : `Saved new artwork (${art.actionCount} strokes/fills)`,
        });
      }

      for (const shr of childShared) {
        activityHistory.push({
          id: `hist-shr-${shr.id}`,
          type: 'artwork-shared',
          title: shr.title,
          categoryLabel: shr.categoryLabel,
          timestamp: shr.createdAt,
          detail: shr.externalShareEnabled
            ? 'Sent to Parent Dashboard · Safe family link active'
            : 'Sent to Parent Dashboard for review',
        });
      }

      if (allocation.items.length > 0) {
        activityHistory.push({
          id: `hist-daily-${allocation.dateKey}-${child.id}`,
          type: 'daily-allocation',
          title: `Daily Pictures Assigned (${allocation.dateKey})`,
          timestamp: `${allocation.dateKey}T00:00:00.000Z`,
          detail: `${allocation.items.length} pictures assigned for ${child.childName}`,
        });
      }

      for (const dev of childDevices) {
        activityHistory.push({
          id: `hist-dev-${dev.id}`,
          type: 'device-activity',
          title: dev.deviceName,
          timestamp: dev.lastUsedAt || dev.registeredAt,
          detail: `${dev.deviceType} shortcut (${dev.status === 'active' ? 'Active' : dev.status})`,
        });
      }

      activityHistory.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

      res.json({
        child: sanitizeChild(child),
        savedArtworks: childArtworks,
        dailyAllocation: {
          dateKey: allocation.dateKey,
          timezone: allocation.timezone,
          items: allocation.items,
          accessedImageIds: allocation.accessedImageIds,
        },
        dailyAllowance: allocation.dailyAllowance,
        dailyUsedCount: allocation.dailyUsedCount,
        dailyRemainingCount: allocation.dailyRemainingCount,
        resolvedIllustrations,
        activityHistory: activityHistory.slice(0, 50),
      });
    })
  );

  // 13. Tier 1 Share: Child-to-Parent Submission
  app.post(
    '/api/artwork/share-to-parent',
    requireAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const requestedChildId = typeof body.childId === 'string' ? body.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({
          error: 'This device shortcut can only submit artwork for its assigned child.',
        });
        return;
      }
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
      const imageId = typeof body.imageId === 'string' ? body.imageId.trim().slice(0, 80) : '';
      const categoryId = typeof body.categoryId === 'string' ? body.categoryId.trim() : '';
      const variantSeed =
        typeof body.variantSeed === 'number' && Number.isFinite(body.variantSeed)
          ? Math.max(0, Math.min(10000, Math.floor(body.variantSeed)))
          : 0;
      const actions = sanitizeCanvasActions(body.actions);

      if (!isValidRieCategory(categoryId) || !imageId || !title || !actions) {
        res.status(400).json({ error: 'Invalid artwork share payload.' });
        return;
      }

      const parent = await storage.getParentById(req.authParentId!);
      const child = await storage.getChildForParent(req.authParentId!, scoped.childId);
      if (!parent || !child) {
        res.status(404).json({ error: 'Family profile not found.' });
        return;
      }

      const sharedRecord: StoredSharedArtwork = {
        id: `shr_${crypto.randomUUID()}`,
        parentId: parent.id,
        childId: child.id,
        title,
        imageId,
        categoryId,
        categoryLabel: getCategoryLabel(categoryId),
        variantSeed,
        actions,
        shareToken: crypto.randomBytes(16).toString('hex'),
        externalShareEnabled: false,
        createdAt: new Date().toISOString(),
      };

      await storage.createSharedArtwork(sharedRecord);
      res.status(201).json({
        sharedId: sharedRecord.id,
        message: `Shared with ${parent.parentName}!`,
      });
    })
  );

  // 14. Tier 2 Share: Parent Inbox & External Sharing
  app.get(
    '/api/artwork/parent-shared',
    requireAuth,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const sharedList = await storage.listSharedArtworks(req.authParentId!);
      const items = sharedList.map((s) => ({
        id: s.id,
        title: s.title,
        imageId: s.imageId,
        categoryId: s.categoryId,
        categoryLabel: s.categoryLabel,
        variantSeed: s.variantSeed,
        actions: s.actions,
        externalShareEnabled: s.externalShareEnabled,
        shareToken: s.externalShareEnabled ? s.shareToken : null,
        createdAt: s.createdAt,
      }));
      const resolvedIllustrations = await resolveIllustrationsList(
        storage,
        items.map((s) => ({
          categoryId: s.categoryId,
          imageId: s.imageId,
          variantSeed: s.variantSeed,
        }))
      );
      res.json({ sharedArtworks: items, resolvedIllustrations });
    })
  );

  app.post(
    '/api/artwork/parent-share-link',
    requireAuth,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const body = req.body as Record<string, unknown>;
      const sharedId = typeof body.sharedId === 'string' ? body.sharedId : '';
      const savedArtworkId = typeof body.savedArtworkId === 'string' ? body.savedArtworkId : '';

      const target = await storage.enableExternalShareLink({
        parentId: req.authParentId!,
        sharedId: sharedId || undefined,
        savedArtworkId: savedArtworkId || undefined,
        newSharedRecordFactory: (saved) => ({
          id: `shr_${crypto.randomUUID()}`,
          parentId: saved.parentId,
          childId: saved.childId,
          title: saved.title,
          imageId: saved.imageId,
          categoryId: saved.categoryId,
          categoryLabel: getCategoryLabel(saved.categoryId),
          variantSeed: saved.variantSeed,
          actions: saved.actions,
          shareToken: crypto.randomBytes(16).toString('hex'),
          externalShareEnabled: true,
          createdAt: new Date().toISOString(),
        }),
      });

      if (!target) {
        res.status(404).json({ error: 'Artwork not found.' });
        return;
      }

      res.json({
        shareToken: target.shareToken,
        safeTitle: target.title,
        categoryLabel: target.categoryLabel,
      });
    })
  );

  // 15. Privacy-Safe Anonymous Public Share Viewer
  app.get(
    '/api/shared/:shareToken',
    shareLookupRateLimit,
    asyncRoute(async (req, res) => {
      const token = typeof req.params.shareToken === 'string' ? req.params.shareToken.trim() : '';
      if (!token || !/^[a-f0-9]{16,64}$/i.test(token)) {
        res.status(404).json({ error: 'Shared artwork not found.' });
        return;
      }
      const shared = await storage.getPublicSharedArtwork(token);
      if (!shared) {
        res.status(404).json({ error: 'Shared artwork link is unavailable.' });
        return;
      }
      const illustration = await resolveStoredOrEngineIllustrationAsync(
        storage,
        shared.categoryId,
        shared.imageId,
        shared.variantSeed
      );
      res.json({
        title: shared.title,
        categoryId: shared.categoryId,
        categoryLabel: shared.categoryLabel,
        imageId: shared.imageId,
        variantSeed: shared.variantSeed,
        actions: shared.actions,
        illustration,
        createdAt: shared.createdAt,
      });
    })
  );

  // 16. Subscription Entitlements & Category Gallery / Navigation
  app.get(
    '/api/account/entitlements',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const parent = await storage.getParentById(req.authParentId!);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({
        subscriptionPlan: parent.subscriptionPlan,
        selectedPlan: parent.selectedPlan || parent.subscriptionPlan,
        subscriptionStatus: parent.subscriptionStatus || 'active',
        canSwitchTiersWithoutPayment: false,
        entitlements: getSubscriptionEntitlements(parent.subscriptionPlan, env),
        creditsRemaining: Math.max(
          0,
          getCreditAllowance(parent.subscriptionPlan) - parent.creditsUsedThisMonth
        ),
        creditsAllowance: getCreditAllowance(parent.subscriptionPlan),
      });
    })
  );

  app.get(
    '/api/illustrations/gallery',
    requireAuth,
    asyncRoute(async (req, res) => {
      const parent = await storage.getParentById(req.authParentId!);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (parent.subscriptionPlan === 'free') {
        res.status(403).json({
          error: `Category selection and full library browsing require a paid plan (coming soon). Free accounts colour their ${getFreeDailyImageAllowance(env)} daily allocated pictures.`,
          code: 'SUBSCRIPTION_UPGRADE_REQUIRED',
        });
        return;
      }

      const categoryParam =
        typeof req.query.categoryId === 'string' ? req.query.categoryId : 'dinosaurs';
      if (!isValidRieCategory(categoryParam)) {
        res.status(400).json({ error: 'Invalid illustration category.' });
        return;
      }

      const requestedChildId = typeof req.query.childId === 'string' ? req.query.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'Child scope mismatch.' });
        return;
      }
      const activeChild = await storage.getChildForParent(
        req.authParentId!,
        scoped.childId || undefined
      );
      const ageComplexity: AgeComplexityLevel =
        activeChild && isValidAgeComplexity(activeChild.ageGroup) ? activeChild.ageGroup : '5-6';

      const seedRaw = Number(req.query.seed);
      const seed = Number.isFinite(seedRaw) ? Math.max(0, Math.floor(seedRaw)) : 0;
      const avoidRaw = typeof req.query.avoid === 'string' ? req.query.avoid : '';
      const avoidIds = avoidRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const items = await getLibraryCategoryItemsAsync(storage, categoryParam, {
        ageComplexity,
        avoidIds,
        seed,
      });

      res.json({
        categoryId: categoryParam,
        ageComplexity,
        items,
      });
    })
  );

  app.post(
    '/api/illustrations/navigate',
    requireAuth,
    asyncRoute(async (req, res) => {
      const parent = await storage.getParentById(req.authParentId!);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (parent.subscriptionPlan === 'free') {
        res.status(403).json({
          error: `Next and Previous Image browsing are part of upcoming paid plans. Free accounts use their ${getFreeDailyImageAllowance(env)} daily allocated pictures.`,
          code: 'SUBSCRIPTION_UPGRADE_REQUIRED',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const categoryId = typeof body.categoryId === 'string' ? body.categoryId : '';
      const currentImageId = typeof body.currentImageId === 'string' ? body.currentImageId : '';
      const direction = body.direction === 'prev' ? 'prev' : 'next';
      const requestedChildId = typeof body.childId === 'string' ? body.childId : '';
      const scoped = resolveScopedChildId(req, requestedChildId);
      if (!scoped.ok) {
        res.status(403).json({ error: 'Child scope mismatch.' });
        return;
      }
      const seed =
        typeof body.seed === 'number' && Number.isFinite(body.seed) ? Math.floor(body.seed) : 0;
      const recentIds = Array.isArray(body.recentIds)
        ? body.recentIds.filter((x): x is string => typeof x === 'string').slice(-16)
        : [];

      if (!isValidRieCategory(categoryId)) {
        res.status(400).json({ error: 'Invalid illustration category.' });
        return;
      }

      const activeChild = await storage.getChildForParent(
        req.authParentId!,
        scoped.childId || undefined
      );
      const ageComplexity: AgeComplexityLevel =
        activeChild && isValidAgeComplexity(activeChild.ageGroup) ? activeChild.ageGroup : '5-6';

      const navResult = await navigateLibraryCategoryAsync(storage, {
        categoryId,
        currentImageId,
        direction,
        ageComplexity,
        recentIds,
        seed,
      });

      res.json(navResult);
    })
  );

  // 17. Creative Plus Exclusive AI Routes
  app.post(
    '/api/ai/generate-illustration',
    requireAuth,
    asyncRoute(async (req, res) => {
      const parent = await storage.getParentById(req.authParentId!);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (parent.subscriptionPlan !== 'creative-plus') {
        res.status(403).json({
          error:
            'AI-assisted illustration generation is reserved for future Creative Plus plans (Coming Soon).',
          code: 'CREATIVE_PLUS_REQUIRED',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const categoryId =
        typeof body.categoryId === 'string' && isValidRieCategory(body.categoryId)
          ? body.categoryId
          : 'fantasy';
      const customThemePrompt =
        typeof body.customThemePrompt === 'string' ? body.customThemePrompt.trim().slice(0, 80) : '';
      const childId = typeof body.childId === 'string' ? body.childId : '';

      const promptCheck = validatePromptSafety(customThemePrompt);
      if (!promptCheck.safe) {
        res.status(400).json({
          error: promptCheck.reason || 'That theme cannot be created in PIKKO.',
          code: 'UNSAFE_PROMPT',
        });
        return;
      }

      const allowance = getCreditAllowance(parent.subscriptionPlan);
      if (parent.creditsUsedThisMonth >= allowance) {
        res.status(429).json({
          error: `Monthly 60-image Creative Plus allowance reached. Your credits reset on ${parent.creditsResetDate}.`,
          code: 'MONTHLY_AI_LIMIT_REACHED',
        });
        return;
      }

      const activeChild = await storage.getChildForParent(
        req.authParentId!,
        childId || undefined
      );
      const ageComplexity: AgeComplexityLevel =
        activeChild && isValidAgeComplexity(activeChild.ageGroup) ? activeChild.ageGroup : '5-6';

      const generated = await generateBatchInLibraryAsync(storage, {
        categoryId,
        count: 1,
        ageComplexity,
        source: 'ai-assisted',
        requireApproval: false,
        reason: 'creative-plus-ai',
        customPrompt: customThemePrompt || undefined,
      });

      if (generated.created.length === 0) {
        res.status(400).json({
          error:
            generated.rejectedReason ||
            'Could not generate a unique child-safe sketch right now. Try again.',
          code: generated.safetyRejected > 0 ? 'UNSAFE_PROMPT' : 'GENERATION_FAILED',
        });
        return;
      }

      const illustration = toDeliveredRie(generated.created[0]);
      parent.creditsUsedThisMonth += 1;
      await storage.saveParent(parent);

      const remaining = Math.max(0, allowance - parent.creditsUsedThisMonth);
      res.json({
        illustration,
        parent: req.authScope === 'session' ? sanitizeParent(parent, [], env) : undefined,
        message: `Generated fresh scene using 1 Creative Plus credit (${remaining}/${allowance} remaining).`,
      });
    })
  );

  app.post(
    '/api/ai/generate-book-page',
    requireAuth,
    requireParentSession,
    asyncRoute(async (req, res) => {
      const parent = await storage.getParentById(req.authParentId!);
      if (!parent) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (parent.subscriptionPlan !== 'creative-plus') {
        res.status(403).json({
          error:
            'AI-assisted book page generation is reserved for future Creative Plus plans (Coming Soon).',
          code: 'CREATIVE_PLUS_REQUIRED',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const customThemePrompt =
        typeof body.customThemePrompt === 'string' ? body.customThemePrompt.trim().slice(0, 80) : '';
      const promptCheck = validatePromptSafety(customThemePrompt);
      if (!promptCheck.safe) {
        res.status(400).json({
          error: promptCheck.reason || 'That theme cannot be created in PIKKO.',
          code: 'UNSAFE_PROMPT',
        });
        return;
      }

      const allowance = getCreditAllowance(parent.subscriptionPlan);
      if (parent.creditsUsedThisMonth >= allowance) {
        res.status(429).json({
          error: `Monthly 60-image Creative Plus allowance reached. Credits reset on ${parent.creditsResetDate}.`,
          code: 'MONTHLY_AI_LIMIT_REACHED',
        });
        return;
      }

      parent.creditsUsedThisMonth += 1;
      await storage.saveParent(parent);

      const remaining = Math.max(0, allowance - parent.creditsUsedThisMonth);
      res.json({
        variantSeed: crypto.randomInt(1, 1000),
        parent: sanitizeParent(parent, [], env),
        message: `Personalised AI book variation created using 1 credit (${remaining}/${allowance} remaining).`,
      });
    })
  );

  // 18. Privacy-First Public Visitor Analytics
  app.post(
    '/api/analytics/visit',
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawVisitorId =
        typeof body.visitorId === 'string' && body.visitorId.trim()
          ? body.visitorId.trim().slice(0, 80)
          : `anon_${crypto.randomUUID()}`;
      const rawSessionId =
        typeof body.sessionId === 'string' && body.sessionId.trim()
          ? body.sessionId.trim().slice(0, 80)
          : `sess_${crypto.randomUUID()}`;
      const page = sanitizeAnalyticsPage(body.page);
      const consentGranted = body.consentGranted === true;

      const geo = await resolveApproximateCountry(req);
      const ua = parseUserAgentSummary(req.headers['user-agent']);
      const referrerSource = classifyReferrer(body.referrer, req.headers.host);
      const nowIso = new Date().toISOString();
      const dayKey = getUtcDayKey();

      await storage.recordVisitorPageView({
        visitorId: rawVisitorId,
        sessionId: rawSessionId,
        page,
        consentGranted,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        deviceCategory: ua.deviceCategory,
        browserCategory: ua.browserCategory,
        referrerSource,
        nowIso,
        dayKey,
        pageViewEvent: {
          id: `pv_${crypto.randomUUID()}`,
          visitorId: rawVisitorId,
          sessionId: rawSessionId,
          timestamp: nowIso,
          dayKey,
          page,
          countryCode: geo.countryCode,
          countryName: geo.countryName,
          deviceCategory: ua.deviceCategory,
          browserCategory: ua.browserCategory,
          referrerSource,
        },
      });

      res.status(201).json({
        ok: true,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
      });
    })
  );

  // 19. Private Admin Authentication & Analytics
  function isAdminEnvConfigured(): boolean {
    return Boolean(env.PIKKO_ADMIN_PASSCODE && env.PIKKO_ADMIN_PASSCODE.trim().length > 0);
  }

  app.get(
    '/api/admin/auth/status',
    asyncRoute(async (_req, res) => {
      const adminConfig = await storage.getAdminConfig();
      const envConfigured = isAdminEnvConfigured();
      const storeConfigured = Boolean(adminConfig?.passcodeHash);
      res.json({
        envConfigured,
        storeConfigured,
        needsFirstRunSetup: !envConfigured && !storeConfigured,
        configured: envConfigured || storeConfigured,
      });
    })
  );

  app.post(
    '/api/admin/auth/claim',
    asyncRoute(async (req, res) => {
      if (isAdminEnvConfigured()) {
        res.status(409).json({
          error: 'Admin passcode is already managed via server environment configuration.',
        });
        return;
      }
      const existing = await storage.getAdminConfig();
      if (existing?.passcodeHash) {
        res.status(409).json({
          error: 'Admin passcode has already been claimed. Please sign in with your passcode.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      if (passcode.length < 10 || passcode.length > 128) {
        res.status(400).json({
          error: 'Please choose an admin passcode with at least 10 characters.',
        });
        return;
      }

      const claimed = await storage.claimAdminConfig({
        passcodeHash: hashSecret(passcode),
        claimedAt: new Date().toISOString(),
      });
      if (!claimed) {
        res.status(409).json({
          error: 'Admin passcode has already been claimed. Please sign in with your passcode.',
        });
        return;
      }

      const adminToken = signAdminToken(env);
      res.status(201).json({
        adminToken,
        expiresInSeconds: Math.floor(ADMIN_TOKEN_TTL_MS / 1000),
        message: 'Admin passcode saved securely! Keep it private.',
      });
    })
  );

  app.post(
    '/api/admin/auth/login',
    asyncRoute(async (req, res) => {
      const ipKey = sha256Hex(req.ip || 'local');
      const lockCheck = await storage.isRateLimited(`admin-fail:${ipKey}`, 4);
      if (!lockCheck.allowed) {
        res.status(429).json({
          error: 'Too many failed admin attempts. Locked for 5 minutes.',
          retryAfterSeconds: lockCheck.retryAfterSeconds,
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      if (!passcode) {
        res.status(400).json({ error: 'Please enter the admin passcode.' });
        return;
      }

      const adminConfig = await storage.getAdminConfig();
      const envPass = env.PIKKO_ADMIN_PASSCODE?.trim();
      let valid = false;

      if (envPass) {
        const a = Buffer.from(sha256Hex(passcode), 'hex');
        const b = Buffer.from(sha256Hex(envPass), 'hex');
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (adminConfig?.passcodeHash) {
        valid = verifySecret(passcode, adminConfig.passcodeHash);
      } else {
        res.status(409).json({
          error: 'Admin access has not been initialized yet. Complete first-run setup first.',
          code: 'ADMIN_SETUP_REQUIRED',
        });
        return;
      }

      if (!valid) {
        const failBucket = await storage.consumeRateLimit(`admin-fail:${ipKey}`, 4, 5 * 60_000);
        if (!failBucket.allowed) {
          res.status(429).json({
            error: 'Too many failed admin attempts. Locked for 5 minutes.',
            retryAfterSeconds: failBucket.retryAfterSeconds,
          });
          return;
        }
        res.status(401).json({
          error: `Incorrect admin passcode. ${Math.max(0, 5 - failBucket.attemptCount)} attempt(s) remaining.`,
        });
        return;
      }

      await storage.clearRateLimit(`admin-fail:${ipKey}`);
      const adminToken = signAdminToken(env);
      res.json({
        adminToken,
        expiresInSeconds: Math.floor(ADMIN_TOKEN_TTL_MS / 1000),
      });
    })
  );

  app.get(
    '/api/admin/analytics',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const [store, analytics] = await Promise.all([
        storage.readStoreSnapshot(),
        storage.readAnalyticsSnapshot(),
      ]);

      const bounds = resolveDateRangeBounds(req.query.range, req.query.from, req.query.to);
      const search =
        typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const planFilter =
        typeof req.query.plan === 'string' ? req.query.plan.trim().toLowerCase() : 'all';
      const countryFilter =
        typeof req.query.country === 'string' ? req.query.country.trim().toUpperCase() : 'ALL';
      const statusFilter =
        typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : 'all';

      const inRange = (dayKey: string) =>
        dayKey >= bounds.fromDayKey && dayKey <= bounds.toDayKey;

      const now = new Date();
      const todayKey = getUtcDayKey(now);
      const d7 = new Date(now);
      d7.setUTCDate(d7.getUTCDate() - 6);
      const d7Key = getUtcDayKey(d7);
      const d30 = new Date(now);
      d30.setUTCDate(d30.getUTCDate() - 29);
      const d30Key = getUtcDayKey(d30);

      const sessionsInRange = analytics.visitorSessions.filter(
        (s) => inRange(s.dayKey) && (countryFilter === 'ALL' || s.countryCode === countryFilter)
      );
      const pageViewsInRange = analytics.pageViewEvents.filter(
        (e) => inRange(e.dayKey) && (countryFilter === 'ALL' || e.countryCode === countryFilter)
      );

      const uniqueVisitorsToday = new Set(
        analytics.visitorSessions.filter((s) => s.dayKey === todayKey).map((s) => s.visitorId)
      ).size;
      const uniqueVisitors7d = new Set(
        analytics.visitorSessions.filter((s) => s.dayKey >= d7Key).map((s) => s.visitorId)
      ).size;
      const uniqueVisitors30d = new Set(
        analytics.visitorSessions.filter((s) => s.dayKey >= d30Key).map((s) => s.visitorId)
      ).size;
      const uniqueVisitorsAllTime = new Set(
        analytics.visitorSessions.map((s) => s.visitorId)
      ).size;

      const uniqueVisitorsInRange = new Set(sessionsInRange.map((s) => s.visitorId)).size;
      const returningVisitorsInRange = new Set(
        sessionsInRange.filter((s) => s.isReturningVisitor).map((s) => s.visitorId)
      ).size;

      const countryMap = new Map<
        string,
        {
          countryCode: string;
          countryName: string;
          visits: number;
          visitorIds: Set<string>;
          registrations: number;
        }
      >();
      for (const s of analytics.visitorSessions.filter((item) => inRange(item.dayKey))) {
        const existing = countryMap.get(s.countryCode) || {
          countryCode: s.countryCode,
          countryName: s.countryName,
          visits: 0,
          visitorIds: new Set<string>(),
          registrations: 0,
        };
        existing.visits += s.pageViewCount;
        existing.visitorIds.add(s.visitorId);
        countryMap.set(s.countryCode, existing);
      }
      for (const reg of analytics.registrationEvents.filter((r) => inRange(r.dayKey))) {
        const existing = countryMap.get(reg.countryCode) || {
          countryCode: reg.countryCode,
          countryName: reg.countryName,
          visits: 0,
          visitorIds: new Set<string>(),
          registrations: 0,
        };
        existing.registrations += 1;
        countryMap.set(reg.countryCode, existing);
      }

      const totalRangeVisits = Array.from(countryMap.values()).reduce(
        (sum, item) => sum + item.visits,
        0
      );
      const countriesBreakdown = Array.from(countryMap.values())
        .map((item) => ({
          countryCode: item.countryCode,
          countryName: item.countryName,
          visits: item.visits,
          uniqueVisitors: item.visitorIds.size,
          registrations: item.registrations,
          percentShare:
            totalRangeVisits > 0
              ? Math.round((item.visits / totalRangeVisits) * 1000) / 10
              : 0,
        }))
        .sort((a, b) => b.visits - a.visits || b.registrations - a.registrations);

      const regEventMap = new Map(analytics.registrationEvents.map((r) => [r.parentId, r]));

      const registrationReport = store.parents
        .map((p) => {
          const regEvent = regEventMap.get(p.id);
          const childCount = store.children.filter((c) => c.parentId === p.id).length;
          const status = p.accountStatus || 'active';
          return {
            parentId: p.id,
            parentName: p.parentName,
            email: p.email,
            registeredAt: p.createdAt,
            dayKey: p.createdAt.slice(0, 10),
            countryCode: p.countryCode || regEvent?.countryCode || 'LOCAL',
            countryName: p.countryName || regEvent?.countryName || 'Local / Preview',
            initialPlan: regEvent?.initialPlan || p.subscriptionPlan,
            currentPlan: p.subscriptionPlan,
            emailVerified: p.emailVerified,
            accountStatus: status,
            isTestAccount: Boolean(p.isTestAccount),
            lastLoginAt: p.lastLoginAt || null,
            childCount,
          };
        })
        .filter((row) => {
          if (planFilter !== 'all' && row.currentPlan !== planFilter) return false;
          if (statusFilter !== 'all' && row.accountStatus !== statusFilter) return false;
          if (countryFilter !== 'ALL' && row.countryCode !== countryFilter) return false;
          if (
            search &&
            !row.email.toLowerCase().includes(search) &&
            !row.parentName.toLowerCase().includes(search) &&
            !row.parentId.toLowerCase().includes(search)
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));

      const parentById = new Map(store.parents.map((p) => [p.id, p]));
      const signInReport = analytics.signInEvents
        .filter((ev) => {
          if (!inRange(ev.dayKey)) return false;
          if (countryFilter !== 'ALL' && ev.countryCode !== countryFilter) return false;
          const p = parentById.get(ev.parentId);
          if (planFilter !== 'all' && (p?.subscriptionPlan || ev.subscriptionPlan) !== planFilter) {
            return false;
          }
          if (search) {
            const emailMatch = p?.email.toLowerCase().includes(search);
            const nameMatch = p?.parentName.toLowerCase().includes(search);
            const idMatch = ev.parentId.toLowerCase().includes(search);
            if (!emailMatch && !nameMatch && !idMatch) return false;
          }
          return true;
        })
        .map((ev) => {
          const p = parentById.get(ev.parentId);
          return {
            id: ev.id,
            signedInAt: ev.signedInAt,
            parentId: ev.parentId,
            parentName: p?.parentName || 'Removed Account',
            email: p?.email || '—',
            countryCode: ev.countryCode,
            countryName: ev.countryName,
            deviceCategory: ev.deviceCategory,
            browserCategory: ev.browserCategory,
            subscriptionPlan: p?.subscriptionPlan || ev.subscriptionPlan,
            sessionId: ev.sessionId,
          };
        })
        .sort((a, b) => b.signedInAt.localeCompare(a.signedInAt))
        .slice(0, 200);

      const failedSignInReport = analytics.failedSignInEvents
        .filter((ev) => {
          if (!inRange(ev.dayKey)) return false;
          if (countryFilter !== 'ALL' && ev.countryCode !== countryFilter) return false;
          if (search && !ev.emailMasked.toLowerCase().includes(search) && !ev.reason.includes(search)) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt))
        .slice(0, 200);

      const pageCounts: Record<string, number> = {};
      const deviceCounts: Record<string, number> = {};
      const browserCounts: Record<string, number> = {};
      const referrerCounts: Record<string, number> = {};

      for (const pv of pageViewsInRange) {
        pageCounts[pv.page] = (pageCounts[pv.page] || 0) + 1;
      }
      for (const s of sessionsInRange) {
        deviceCounts[s.deviceCategory] = (deviceCounts[s.deviceCategory] || 0) + 1;
        browserCounts[s.browserCategory] = (browserCounts[s.browserCategory] || 0) + 1;
        referrerCounts[s.referrerSource] = (referrerCounts[s.referrerSource] || 0) + 1;
      }

      const activeParents = store.parents.filter((p) => (p.accountStatus || 'active') === 'active');
      const planSummary = {
        free: store.parents.filter((p) => p.subscriptionPlan === 'free').length,
        basic: store.parents.filter((p) => p.subscriptionPlan === 'basic').length,
        creativePlus: store.parents.filter((p) => p.subscriptionPlan === 'creative-plus').length,
      };

      res.json({
        dateRange: bounds,
        overview: {
          visitorsToday: uniqueVisitorsToday,
          visitors7d: uniqueVisitors7d,
          visitors30d: uniqueVisitors30d,
          visitorsAllTime: uniqueVisitorsAllTime,
          visitorsInRange: uniqueVisitorsInRange,
          returningVisitorsInRange,
          pageViewsInRange: pageViewsInRange.length,
          totalRegisteredParents: store.parents.length,
          activeParents: activeParents.length,
          newRegistrationsInRange: analytics.registrationEvents.filter((r) => inRange(r.dayKey))
            .length,
          signInsInRange: signInReport.length,
          failedSignInsInRange: failedSignInReport.length,
          planSummary,
        },
        countriesBreakdown,
        registrationReport,
        signInReport,
        failedSignInReport,
        activityBreakdown: {
          pages: Object.entries(pageCounts)
            .map(([page, views]) => ({ page, views }))
            .sort((a, b) => b.views - a.views),
          devices: Object.entries(deviceCounts).map(([device, count]) => ({ device, count })),
          browsers: Object.entries(browserCounts).map(([browser, count]) => ({ browser, count })),
          referrers: Object.entries(referrerCounts).map(([source, count]) => ({ source, count })),
        },
      });
    })
  );

  // 20. Admin Test Subscription & Account Controls
  app.post(
    '/api/admin/test-subscription',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const parentId = typeof body.parentId === 'string' ? body.parentId.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const subscriptionPlan = body.subscriptionPlan;
      const isTestAccount =
        typeof body.isTestAccount === 'boolean' ? body.isTestAccount : undefined;
      const resetCredits = body.resetCredits === true;

      const parent = parentId
        ? await storage.getParentById(parentId)
        : email
        ? await storage.getParentByEmail(email)
        : null;
      if (!parent) {
        res.status(404).json({ error: 'Parent account not found.' });
        return;
      }

      if (isTestAccount !== undefined) {
        parent.isTestAccount = isTestAccount;
      }

      if (
        subscriptionPlan === 'free' ||
        subscriptionPlan === 'basic' ||
        subscriptionPlan === 'creative-plus'
      ) {
        if (subscriptionPlan !== 'free') {
          res.status(400).json({
            error:
              'Only Free ($0) accounts are active right now. Paid plans remain disabled until billing launches.',
          });
          return;
        }
        parent.subscriptionPlan = 'free';
        parent.selectedPlan = 'free';
        parent.subscriptionStatus = 'active';
      }

      if (resetCredits) {
        parent.creditsUsedThisMonth = 0;
        parent.creditsResetDate = getNextMonthResetIso();
      }

      await storage.saveParent(parent);
      const registeredDevices = await storage.listRegisteredDevices(parent.id);
      const devCalc = recalculateDevicesListForParent(registeredDevices, parent);
      if (devCalc.changedDevices.length > 0) {
        await storage.saveRegisteredDevices(devCalc.changedDevices);
      }

      res.json({
        parent: sanitizeParent(parent, registeredDevices, env),
        deviceSelectionRequired: devCalc.selectionRequired,
        message: `Updated ${parent.email}: Plan=${parent.subscriptionPlan}, TestAccount=${Boolean(
          parent.isTestAccount
        )}.`,
      });
    })
  );

  app.post(
    '/api/admin/account-status',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const parentId = typeof body.parentId === 'string' ? body.parentId.trim() : '';
      const accountStatus = body.accountStatus;
      const emailVerified =
        typeof body.emailVerified === 'boolean' ? body.emailVerified : undefined;

      const parent = await storage.getParentById(parentId);
      if (!parent) {
        res.status(404).json({ error: 'Parent account not found.' });
        return;
      }

      if (accountStatus === 'active' || accountStatus === 'suspended') {
        if (accountStatus === 'suspended' && parent.accountStatus !== 'suspended') {
          parent.sessionVersion = (parent.sessionVersion || 1) + 1;
        }
        parent.accountStatus = accountStatus;
      }
      if (emailVerified !== undefined) {
        parent.emailVerified = emailVerified;
      }

      await storage.saveParent(parent);
      const registeredDevices = await storage.listRegisteredDevices(parent.id);
      res.json({ parent: sanitizeParent(parent, registeredDevices, env) });
    })
  );

  app.post(
    '/api/admin/reset-test-account',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const confirmReset = body.confirmReset === true;

      if (!email || !confirmReset) {
        res.status(400).json({ error: 'Explicit email and confirmation are required.' });
        return;
      }

      const target = await storage.getParentByEmail(email);
      if (!target) {
        res.status(404).json({ error: `No account exists for ${email}.` });
        return;
      }

      if (!target.isTestAccount) {
        res.status(403).json({
          error: 'Safety guard: Only explicitly marked test accounts can be reset from Admin.',
        });
        return;
      }

      const family = await storage.getParentFamily(target.id);
      for (const child of family?.children || []) {
        await removePrivatePictureIfExists(objectStorage, child.pictureFile);
      }
      await storage.deleteTestAccount(target.id);

      res.json({
        ok: true,
        message: `Test account ${email} was removed cleanly. Anonymous visitor analytics were preserved.`,
      });
    })
  );

  // 21. Admin-Only Illustration Engine & Library Management Routes
  app.get(
    '/api/admin/engine/status',
    requireAdmin,
    asyncRoute(async (_req, res) => {
      res.json(await getAdminEngineStatusAsync(storage));
    })
  );

  app.post(
    '/api/admin/engine/generate',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawCat = typeof body.categoryId === 'string' ? body.categoryId.trim() : 'all';
      if (rawCat !== 'all' && !isValidRieCategory(rawCat)) {
        res.status(400).json({ error: 'Invalid category selected.' });
        return;
      }
      const count =
        typeof body.count === 'number' && Number.isFinite(body.count) ? Math.floor(body.count) : 4;
      const ageComplexity = isValidAgeComplexity(body.ageComplexity)
        ? body.ageComplexity
        : undefined;
      const requireApproval = body.requireApproval === true;
      const customPrompt =
        typeof body.customPrompt === 'string' ? body.customPrompt.trim().slice(0, 80) : undefined;

      const outcome = await generateBatchInLibraryAsync(storage, {
        categoryId: rawCat as RieCategoryId | 'all',
        count,
        ageComplexity,
        source: 'procedural-rie',
        requireApproval,
        reason: 'admin-manual-batch',
        customPrompt,
      });

      if (outcome.rejectedReason && outcome.created.length === 0) {
        res.status(400).json({
          error: outcome.rejectedReason,
          code: outcome.safetyRejected > 0 ? 'UNSAFE_PROMPT' : 'ENGINE_GENERATION_REJECTED',
          status: await getAdminEngineStatusAsync(storage),
        });
        return;
      }

      res.status(201).json({
        createdCount: outcome.created.length,
        duplicatesRejected: outcome.duplicatesRejected,
        safetyRejected: outcome.safetyRejected,
        message: `Generated ${outcome.created.length} unique child-safe sketch(es).`,
        status: await getAdminEngineStatusAsync(storage),
      });
    })
  );

  app.post(
    '/api/admin/engine/factory-control',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const categoryUpdatesRaw = Array.isArray(body.categoryUpdates)
        ? body.categoryUpdates
        : undefined;
      const categoryUpdates = categoryUpdatesRaw
        ?.filter((u): u is Record<string, unknown> => Boolean(u && typeof u === 'object'))
        .map((u) => ({
          categoryId: String(u.categoryId) as RieCategoryId,
          enabled: typeof u.enabled === 'boolean' ? u.enabled : undefined,
          targetSize:
            typeof u.targetSize === 'number' && Number.isFinite(u.targetSize)
              ? u.targetSize
              : undefined,
        }));

      const status = await updateAdminFactoryControlAsync(storage, {
        paused: typeof body.paused === 'boolean' ? body.paused : undefined,
        maxPerTick: typeof body.maxPerTick === 'number' ? body.maxPerTick : undefined,
        intervalSeconds:
          typeof body.intervalSeconds === 'number' ? body.intervalSeconds : undefined,
        categoryUpdates,
      });

      res.json({
        message: `Illustration Factory configuration saved (${
          status.summary.factoryConfig.paused ? 'Paused' : 'Active'
        }).`,
        status,
      });
    })
  );

  app.post(
    '/api/admin/engine/item-review',
    requireAdmin,
    asyncRoute(async (req, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const imageId = typeof body.imageId === 'string' ? body.imageId.trim() : '';
      const action = body.action;
      if (!imageId || (action !== 'approve' && action !== 'reject' && action !== 'delete')) {
        res.status(400).json({
          error: 'Valid imageId and action (approve, reject, or delete) required.',
        });
        return;
      }

      const result = await reviewAdminLibraryItemAsync(storage, imageId, action);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }

      res.json({
        ok: true,
        message: `Illustration ${imageId} marked as ${action}.`,
        status: await getAdminEngineStatusAsync(storage),
      });
    })
  );

  // 22. Registered Devices & One-Click Child Desktop Shortcut
  app.get(
    '/api/devices',
    requireAuth,
    requireParentSession,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const family = await storage.getParentFamily(req.authParentId!);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, children, registeredDevices } = family;
      const calc = recalculateDevicesListForParent(registeredDevices, parent);
      if (calc.changedDevices.length > 0) {
        await storage.saveRegisteredDevices(calc.changedDevices);
      }

      const cookies = parseCookies(req);
      const installId = cookies[DEVICE_INSTALL_COOKIE_NAME];
      const installHash = installId ? sha256Hex(installId) : null;

      const allParentDevices = [...registeredDevices].sort((a, b) =>
        b.registeredAt.localeCompare(a.registeredAt)
      );
      const nonRevokedDevices = allParentDevices.filter((d) => d.status !== 'revoked');
      const currentDevice =
        (installHash && nonRevokedDevices.find((d) => d.installIdHash === installHash)) || null;

      res.json({
        maxDevices: calc.limit,
        activeCount: calc.activeCount,
        selectionRequired: calc.selectionRequired,
        currentInstallDeviceId: currentDevice?.id || null,
        devices: allParentDevices.map((d) => sanitizeRegisteredDevice(d, children, installHash)),
        parent: sanitizeParent(parent, registeredDevices, env),
      });
    })
  );

  app.post(
    '/api/devices/register',
    requireAuth,
    requireParentSession,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const parentId = req.authParentId!;
      const rateCheck = await storage.consumeRateLimit(
        `dev-reg:${parentId}`,
        MAX_DEVICE_REG_ATTEMPTS_PER_WINDOW,
        DEVICE_REG_WINDOW_MS
      );
      if (!rateCheck.allowed) {
        res.status(429).json({
          error: 'Too many device registration attempts. Please wait a few minutes and try again.',
          code: 'DEVICE_REGISTER_RATE_LIMITED',
          retryAfterSeconds: rateCheck.retryAfterSeconds,
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const rawName = typeof body.deviceName === 'string' ? body.deviceName.trim() : '';
      const rawType = body.deviceType;
      const requestedChildId = typeof body.childId === 'string' ? body.childId.trim() : '';
      const replaceDeviceId =
        typeof body.replaceDeviceId === 'string' ? body.replaceDeviceId.trim() : '';

      if (rawName.length < 2 || rawName.length > 60) {
        res.status(400).json({ error: 'Please enter a device name between 2 and 60 characters.' });
        return;
      }

      const deviceType: DeviceTypeOption =
        rawType === 'Desktop' || rawType === 'Laptop' || rawType === 'Other' ? rawType : 'Desktop';

      const family = await storage.getParentFamily(parentId);
      if (!family) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { parent, children: parentChildren, registeredDevices } = family;

      const child =
        (requestedChildId
          ? parentChildren.find((c) => c.id === requestedChildId)
          : parentChildren[0]) || null;
      if (!child) {
        res.status(404).json({ error: 'Selected child profile was not found on this parent account.' });
        return;
      }

      const cookies = parseCookies(req);
      let installId = cookies[DEVICE_INSTALL_COOKIE_NAME];
      if (!installId || !/^[a-f0-9]{32,128}$/i.test(installId)) {
        installId = crypto.randomBytes(24).toString('hex');
      }
      const installHash = sha256Hex(installId);
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      const rawSessionSecret = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + DEVICE_SESSION_TTL_MS;
      const limit = getDeviceLimitForPlan(parent.subscriptionPlan);
      const nonRevoked = registeredDevices.filter((d) => d.status !== 'revoked');

      let targetDevice: StoredRegisteredDevice | undefined;

      if (replaceDeviceId) {
        const candidate = nonRevoked.find((d) => d.id === replaceDeviceId);
        if (!candidate) {
          res.status(404).json({ error: 'The device you selected to replace was not found.' });
          return;
        }
        if (nonRevoked.length > limit) {
          res.status(409).json({
            error:
              'Your registered devices currently exceed your plan limit. Remove excess devices before replacing.',
            code: 'DEVICE_SELECTION_REQUIRED',
          });
          return;
        }
        candidate.childId = child.id;
        candidate.installIdHash = installHash;
        candidate.deviceName = rawName;
        candidate.deviceType = deviceType;
        candidate.lastUsedAt = nowIso;
        candidate.status = 'active';
        candidate.sessionVersion += 1;
        candidate.sessionTokenHash = sha256Hex(rawSessionSecret);
        candidate.sessionExpiresAt = expiresAt;
        targetDevice = candidate;
      } else {
        const existingInstallDevice = nonRevoked.find((d) => d.installIdHash === installHash);
        if (existingInstallDevice) {
          if (nonRevoked.length > limit && existingInstallDevice.status === 'selection-required') {
            res.status(409).json({
              error:
                'Your registered devices exceed your current plan limit. Please remove excess devices first.',
              code: 'DEVICE_SELECTION_REQUIRED',
            });
            return;
          }
          existingInstallDevice.childId = child.id;
          existingInstallDevice.deviceName = rawName;
          existingInstallDevice.deviceType = deviceType;
          existingInstallDevice.lastUsedAt = nowIso;
          existingInstallDevice.sessionVersion += 1;
          existingInstallDevice.sessionTokenHash = sha256Hex(rawSessionSecret);
          existingInstallDevice.sessionExpiresAt = expiresAt;
          targetDevice = existingInstallDevice;
        } else {
          if (nonRevoked.length > limit) {
            res.status(409).json({
              error:
                'Your registered devices exceed your current plan limit. Please remove excess devices first.',
              code: 'DEVICE_SELECTION_REQUIRED',
            });
            return;
          }
          if (nonRevoked.length >= limit) {
            res.status(403).json({
              error:
                'You have used all the device slots available on your plan. Ask your parent to manage registered devices.',
              code: 'DEVICE_LIMIT_REACHED',
            });
            return;
          }

          targetDevice = {
            id: `dev_${crypto.randomUUID()}`,
            parentId: parent.id,
            childId: child.id,
            installIdHash: installHash,
            deviceName: rawName,
            deviceType,
            registeredAt: nowIso,
            lastUsedAt: nowIso,
            status: 'active',
            sessionVersion: 1,
            sessionTokenHash: sha256Hex(rawSessionSecret),
            sessionExpiresAt: expiresAt,
          };
          registeredDevices.unshift(targetDevice);
        }
      }

      const calc = recalculateDevicesListForParent(registeredDevices, parent);
      const toPersist = Array.from(new Set([targetDevice, ...calc.changedDevices]));
      await storage.saveRegisteredDevices(toPersist);

      const cookieToken = signDeviceSessionCookieToken(
        {
          deviceId: targetDevice.id,
          parentId: parent.id,
          childId: targetDevice.childId,
          sessionVersion: targetDevice.sessionVersion,
          rawSecret: rawSessionSecret,
          exp: expiresAt,
        },
        env
      );

      appendHttpOnlyCookie(
        req,
        res,
        DEVICE_INSTALL_COOKIE_NAME,
        installId,
        DEVICE_INSTALL_COOKIE_TTL_SEC
      );
      appendHttpOnlyCookie(
        req,
        res,
        DEVICE_SESSION_COOKIE_NAME,
        cookieToken,
        Math.floor(DEVICE_SESSION_TTL_MS / 1000)
      );

      const allParentDevices = [...registeredDevices].sort((a, b) =>
        b.registeredAt.localeCompare(a.registeredAt)
      );

      res.status(201).json({
        device: sanitizeRegisteredDevice(targetDevice, parentChildren, installHash),
        maxDevices: calc.limit,
        activeCount: calc.activeCount,
        selectionRequired: calc.selectionRequired,
        currentInstallDeviceId: targetDevice.id,
        devices: allParentDevices.map((d) =>
          sanitizeRegisteredDevice(d, parentChildren, installHash)
        ),
        parent: sanitizeParent(parent, registeredDevices, env),
        message: `${targetDevice.deviceName} is now registered for ${child.childName}'s one-click My PIKKO shortcut!`,
      });
    })
  );

  app.patch(
    '/api/devices/:deviceId',
    requireAuth,
    requireParentSession,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const { deviceId } = req.params;
      const body = (req.body || {}) as Record<string, unknown>;
      const rawName = typeof body.deviceName === 'string' ? body.deviceName.trim() : undefined;
      const rawType = body.deviceType;
      const requestedChildId =
        typeof body.childId === 'string' ? body.childId.trim() : undefined;
      const promoteKeep = body.keepDevice === true;

      const family = await storage.getParentFamily(req.authParentId!);
      const device = family?.registeredDevices.find(
        (d) => d.id === deviceId && d.status !== 'revoked'
      );
      if (!family || !device) {
        res.status(404).json({ error: 'Registered device not found.' });
        return;
      }
      const { parent, children: parentChildren, registeredDevices } = family;

      if (rawName !== undefined) {
        if (rawName.length < 2 || rawName.length > 60) {
          res.status(400).json({ error: 'Device name must be between 2 and 60 characters.' });
          return;
        }
        device.deviceName = rawName;
      }
      if (rawType === 'Desktop' || rawType === 'Laptop' || rawType === 'Other') {
        device.deviceType = rawType;
      }
      if (requestedChildId !== undefined) {
        const child = parentChildren.find((c) => c.id === requestedChildId);
        if (!child) {
          res.status(404).json({ error: 'Selected child profile was not found.' });
          return;
        }
        device.childId = child.id;
      }

      const toPersist: StoredRegisteredDevice[] = [device];
      if (promoteKeep && device.status === 'selection-required') {
        const firstActive = registeredDevices.find(
          (d) => d.id !== device.id && d.status === 'active'
        );
        if (firstActive) {
          firstActive.status = 'selection-required';
          device.status = 'active';
          toPersist.push(firstActive);
        }
      }

      await storage.saveRegisteredDevices(toPersist);

      const cookies = parseCookies(req);
      const installId = cookies[DEVICE_INSTALL_COOKIE_NAME];
      const installHash = installId ? sha256Hex(installId) : null;
      const allParentDevices = [...registeredDevices].sort((a, b) =>
        b.registeredAt.localeCompare(a.registeredAt)
      );
      const nonRevoked = allParentDevices.filter((d) => d.status !== 'revoked');
      const limit = getDeviceLimitForPlan(parent.subscriptionPlan);

      res.json({
        device: sanitizeRegisteredDevice(device, parentChildren, installHash),
        maxDevices: limit,
        activeCount: nonRevoked.length,
        selectionRequired: nonRevoked.length > limit,
        devices: allParentDevices.map((d) =>
          sanitizeRegisteredDevice(d, parentChildren, installHash)
        ),
        parent: sanitizeParent(parent, registeredDevices, env),
        message: `Updated ${device.deviceName}.`,
      });
    })
  );

  app.post(
    '/api/devices/:deviceId/sign-out',
    requireAuth,
    requireParentSession,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const { deviceId } = req.params;
      const family = await storage.getParentFamily(req.authParentId!);
      const device = family?.registeredDevices.find(
        (d) => d.id === deviceId && d.status !== 'revoked'
      );
      if (!family || !device) {
        res.status(404).json({ error: 'Registered device not found.' });
        return;
      }
      const { parent, children: parentChildren, registeredDevices } = family;

      device.sessionVersion += 1;
      device.sessionTokenHash = '';
      device.sessionExpiresAt = 0;
      await storage.saveRegisteredDevices([device]);

      const cookies = parseCookies(req);
      const installId = cookies[DEVICE_INSTALL_COOKIE_NAME];
      const installHash = installId ? sha256Hex(installId) : null;
      if (installHash && device.installIdHash === installHash) {
        clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
      }

      const allParentDevices = [...registeredDevices].sort((a, b) =>
        b.registeredAt.localeCompare(a.registeredAt)
      );
      const nonRevoked = allParentDevices.filter((d) => d.status !== 'revoked');
      const limit = getDeviceLimitForPlan(parent.subscriptionPlan);

      res.json({
        maxDevices: limit,
        activeCount: nonRevoked.length,
        selectionRequired: nonRevoked.length > limit,
        devices: allParentDevices.map((d) =>
          sanitizeRegisteredDevice(d, parentChildren, installHash)
        ),
        parent: sanitizeParent(parent, registeredDevices, env),
        message: `${device.deviceName} was signed out remotely. Its device slot stays reserved until removed.`,
      });
    })
  );

  app.delete(
    '/api/devices/:deviceId',
    requireAuth,
    requireParentSession,
    requireParentPin,
    asyncRoute(async (req, res) => {
      const { deviceId } = req.params;
      const family = await storage.getParentFamily(req.authParentId!);
      const device = family?.registeredDevices.find((d) => d.id === deviceId);
      if (!family || !device) {
        res.status(404).json({ error: 'Registered device not found.' });
        return;
      }
      const { parent, children: parentChildren, registeredDevices } = family;

      device.status = 'revoked';
      device.revokedAt = new Date().toISOString();
      device.sessionVersion += 1;
      device.sessionTokenHash = '';
      device.sessionExpiresAt = 0;

      const calc = recalculateDevicesListForParent(registeredDevices, parent);
      await storage.saveRegisteredDevices(
        Array.from(new Set([device, ...calc.changedDevices]))
      );

      const cookies = parseCookies(req);
      const installId = cookies[DEVICE_INSTALL_COOKIE_NAME];
      const installHash = installId ? sha256Hex(installId) : null;
      if (installHash && device.installIdHash === installHash) {
        clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
      }

      const allParentDevices = [...registeredDevices].sort((a, b) =>
        b.registeredAt.localeCompare(a.registeredAt)
      );

      res.json({
        maxDevices: calc.limit,
        activeCount: calc.activeCount,
        selectionRequired: calc.selectionRequired,
        devices: allParentDevices.map((d) =>
          sanitizeRegisteredDevice(d, parentChildren, installHash)
        ),
        parent: sanitizeParent(parent, registeredDevices, env),
        message: `${device.deviceName} was removed and its device slot is now free.`,
      });
    })
  );

  // Download Windows .url Desktop Shortcut
  app.get('/api/devices/shortcut-file', requireAuth, requireParentSession, requireParentPin, (req: AuthedRequest, res) => {
    const rawHost =
      (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
      req.headers.host ||
      '';
    const firstHost = rawHost.split(',')[0].trim();
    const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(firstHost) ? firstHost : '';
    const proto = isHttpsRequest(req) ? 'https' : 'http';

    let origin = '';
    const envUrl = env.APP_URL?.trim();
    if (envUrl) {
      try {
        const parsedEnv = new URL(envUrl);
        if (parsedEnv.protocol === 'http:' || parsedEnv.protocol === 'https:') {
          origin = parsedEnv.origin;
        }
      } catch {
        // ignore invalid APP_URL
      }
    }
    if (!origin && safeHost) {
      origin = `${proto}://${safeHost}`;
    }
    if (!origin) {
      res.status(400).json({ error: 'Unable to determine application URL for shortcut file.' });
      return;
    }

    const cleanOrigin = origin.replace(/[\r\n]/g, '');
    const shortcutBody = [
      '[InternetShortcut]',
      `URL=${cleanOrigin}/app`,
      'IconIndex=0',
      `IconFile=${cleanOrigin}/favicon.ico`,
      '',
    ].join('\r\n');

    res.setHeader('Content-Type', 'application/internet-shortcut; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="My PIKKO.url"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(shortcutBody);
  });

  // One-Click Child Desktop Shortcut Session Check
  app.get(
    '/api/device-shortcut/session',
    asyncRoute(async (req, res) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const cookies = parseCookies(req);
      const rawCookie = cookies[DEVICE_SESSION_COOKIE_NAME];
      if (!rawCookie) {
        res.status(401).json({ authenticated: false });
        return;
      }

      const decoded = verifyToken(rawCookie, env);
      if (
        !decoded ||
        decoded.typ !== 'device-session' ||
        typeof decoded.dev !== 'string' ||
        typeof decoded.par !== 'string' ||
        typeof decoded.ch !== 'string' ||
        typeof decoded.ver !== 'number' ||
        typeof decoded.sec !== 'string'
      ) {
        clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
        res.status(401).json({ authenticated: false, error: 'Device session invalid or expired.' });
        return;
      }

      const record = await storage.getDeviceAuthRecord(decoded.par, decoded.ch, decoded.dev);
      if (!record || (record.parent.accountStatus && record.parent.accountStatus !== 'active')) {
        clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
        res.status(401).json({
          authenticated: false,
          error: 'Device shortcut is no longer registered.',
        });
        return;
      }

      const { parent, child, device } = record;
      if (device.status === 'selection-required') {
        res.status(401).json({
          authenticated: false,
          code: 'DEVICE_SELECTION_REQUIRED',
          error: 'A parent needs to review registered devices on this account before opening My PIKKO.',
        });
        return;
      }

      if (
        device.status !== 'active' ||
        device.sessionVersion !== decoded.ver ||
        !device.sessionTokenHash ||
        device.sessionExpiresAt <= Date.now()
      ) {
        clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
        res.status(401).json({
          authenticated: false,
          error: 'This device has been signed out or removed.',
        });
        return;
      }

      const presentedHash = sha256Hex(decoded.sec);
      const a = Buffer.from(presentedHash, 'hex');
      const b = Buffer.from(device.sessionTokenHash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
        res.status(401).json({
          authenticated: false,
          error: 'Device session could not be verified.',
        });
        return;
      }

      const now = Date.now();
      const newExpiresAt = now + DEVICE_SESSION_TTL_MS;
      const nowIso = new Date(now).toISOString();

      await storage.touchDeviceSession({
        deviceId: device.id,
        parentId: parent.id,
        childId: child.id,
        lastUsedAt: nowIso,
        sessionExpiresAt: newExpiresAt,
      });

      const allocation = await ensureDailyAllocationForChild(storage, parent, child, { env });

      const refreshedCookie = signDeviceSessionCookieToken(
        {
          deviceId: device.id,
          parentId: parent.id,
          childId: child.id,
          sessionVersion: device.sessionVersion,
          rawSecret: decoded.sec,
          exp: newExpiresAt,
        },
        env
      );
      appendHttpOnlyCookie(
        req,
        res,
        DEVICE_SESSION_COOKIE_NAME,
        refreshedCookie,
        Math.floor(DEVICE_SESSION_TTL_MS / 1000)
      );

      const childBearerToken = signChildDeviceBearerToken(
        parent.id,
        child.id,
        device.id,
        device.sessionVersion,
        env
      );

      res.json({
        authenticated: true,
        isDeviceShortcutSession: true,
        welcomeMessage: "Welcome back! Let's colour something wonderful today!",
        token: childBearerToken,
        device: {
          id: device.id,
          deviceName: device.deviceName,
          deviceType: device.deviceType,
        },
        parentDisplayName: parent.parentName,
        entitlements: getSubscriptionEntitlements(parent.subscriptionPlan, env),
        subscriptionPlan: parent.subscriptionPlan,
        creditsAllowance: getCreditAllowance(parent.subscriptionPlan),
        creditsRemaining: Math.max(
          0,
          getCreditAllowance(parent.subscriptionPlan) - parent.creditsUsedThisMonth
        ),
        child: sanitizeChild(child),
        dailyAllocation: {
          dateKey: allocation.dateKey,
          timezone: allocation.timezone,
          items: allocation.items,
          accessedImageIds: allocation.accessedImageIds,
        },
        dailyAllowance: allocation.dailyAllowance,
        dailyUsedCount: allocation.dailyUsedCount,
        dailyRemainingCount: allocation.dailyRemainingCount,
        resolvedIllustrations: allocation.resolvedIllustrations,
      });
    })
  );

  app.post('/api/device-shortcut/sign-out', (req, res) => {
    if (!verifySameOriginCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-origin cookie sign-out request rejected.' });
      return;
    }
    clearHttpOnlyCookie(req, res, DEVICE_SESSION_COOKIE_NAME);
    res.json({ ok: true });
  });

  // API 404 & Sanitized Error Handler (Fail Closed with 503 on DB/Object Storage outage!)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof StorageUnavailableError || err instanceof ObjectStorageUnavailableError) {
      res.status(503).json({
        error: err.message,
        code: err.code,
      });
      return;
    }
    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({ error: 'Request payload is too large (max 4 MB).' });
      return;
    }
    console.error('[PIKKO API Error]', err instanceof Error ? err.message : String(err));
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  const getCategoryPopularityWeights = async (): Promise<Map<RieCategoryId, number>> => {
    const weights = new Map<RieCategoryId, number>();
    try {
      const store: PikkoStoreData = await storage.readStoreSnapshot();
      for (const child of store.children) {
        for (const fav of child.favoriteCategories || []) {
          if (isValidRieCategory(fav)) {
            weights.set(fav, (weights.get(fav) || 0) + 1);
          }
        }
      }
    } catch {
      // ignore non-critical popularity read failure
    }
    return weights;
  };

  return {
    app,
    storage,
    objectStorage,
    startLibrary: async () => {
      if (options.disableBackgroundFactory) return;
      await startLibraryLifecycleAsync(storage, dataDir, getCategoryPopularityWeights);
    },
    close: async () => {
      await storage.close();
    },
  };
}

export async function createPikkoApp(options: CreatePikkoAppOptions = {}): Promise<express.Express> {
  const runtime = await createPikkoRuntime(options);
  return runtime.app;
}

async function startServer() {
  const runtime = await createPikkoRuntime();
  const { app } = runtime;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Application build is unavailable. Run npm run build first.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  await runtime.startLibrary();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `PIKKO server running on http://0.0.0.0:${PORT} (storage=${runtime.storage.getMode()}, objects=${runtime.objectStorage.getMode()})`
    );
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start PIKKO server:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
