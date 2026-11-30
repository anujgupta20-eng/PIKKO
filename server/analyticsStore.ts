import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';

export type DeviceCategory = 'Mobile' | 'Tablet' | 'Desktop';
export type BrowserCategory = 'Chrome' | 'Safari' | 'Firefox' | 'Edge' | 'Other';
export type ReferrerSource = 'Direct' | 'Search' | 'Social' | 'Referral';

export interface VisitorSessionRecord {
  visitorId: string;
  sessionId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  dayKey: string;
  countryCode: string;
  countryName: string;
  deviceCategory: DeviceCategory;
  browserCategory: BrowserCategory;
  referrerSource: ReferrerSource;
  pagesVisited: string[];
  pageViewCount: number;
  consentGranted: boolean;
  isReturningVisitor: boolean;
}

export interface PageViewEventRecord {
  id: string;
  visitorId: string;
  sessionId: string;
  timestamp: string;
  dayKey: string;
  page: string;
  countryCode: string;
  countryName: string;
  deviceCategory: DeviceCategory;
  browserCategory: BrowserCategory;
  referrerSource: ReferrerSource;
}

export interface RegistrationEventRecord {
  parentId: string;
  registeredAt: string;
  dayKey: string;
  countryCode: string;
  countryName: string;
  initialPlan: 'free' | 'basic' | 'creative-plus';
}

export interface SignInEventRecord {
  id: string;
  parentId: string;
  signedInAt: string;
  dayKey: string;
  sessionId: string;
  countryCode: string;
  countryName: string;
  deviceCategory: DeviceCategory;
  browserCategory: BrowserCategory;
  subscriptionPlan: 'free' | 'basic' | 'creative-plus';
}

export interface FailedSignInEventRecord {
  id: string;
  attemptedAt: string;
  dayKey: string;
  emailMasked: string;
  reason: string;
  countryCode: string;
  countryName: string;
  deviceCategory: DeviceCategory;
}

export interface PikkoAnalyticsData {
  visitorSessions: VisitorSessionRecord[];
  pageViewEvents: PageViewEventRecord[];
  registrationEvents: RegistrationEventRecord[];
  signInEvents: SignInEventRecord[];
  failedSignInEvents: FailedSignInEventRecord[];
  lastPrunedAt?: string;
}

const MAX_RETENTION_DAYS = 180;
const MAX_PAGE_VIEW_EVENTS = 50000;
const MAX_SIGNIN_EVENTS = 25000;
const MAX_FAILED_EVENTS = 15000;

const ALLOWED_PUBLIC_PAGES = new Set([
  'home',
  'pico-play',
  'how-it-works',
  'pricing',
  'safety',
  'playground',
  'shared-preview',
  'account-entry',
  'login',
  'register',
]);

const geoMemoryCache = new Map<
  string,
  { countryCode: string; countryName: string; expiresAt: number }
>();

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

export function countryCodeToName(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!upper || upper === 'ZZ' || upper === 'XX' || upper === 'T1') {
    return 'Unknown Region';
  }
  if (upper === 'LOCAL') {
    return 'Local / Preview';
  }
  try {
    return regionDisplayNames?.of(upper) || upper;
  } catch {
    return upper;
  }
}

export function getAnalyticsFilePath(dataDir: string): string {
  return path.resolve(dataDir, 'pikko-analytics.json');
}

export function readAnalyticsStore(dataDir: string): PikkoAnalyticsData {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const filePath = getAnalyticsFilePath(dataDir);
  if (!fs.existsSync(filePath)) {
    const empty: PikkoAnalyticsData = {
      visitorSessions: [],
      pageViewEvents: [],
      registrationEvents: [],
      signInEvents: [],
      failedSignInEvents: [],
    };
    fs.writeFileSync(filePath, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<PikkoAnalyticsData>;
    return {
      visitorSessions: Array.isArray(parsed.visitorSessions) ? parsed.visitorSessions : [],
      pageViewEvents: Array.isArray(parsed.pageViewEvents) ? parsed.pageViewEvents : [],
      registrationEvents: Array.isArray(parsed.registrationEvents) ? parsed.registrationEvents : [],
      signInEvents: Array.isArray(parsed.signInEvents) ? parsed.signInEvents : [],
      failedSignInEvents: Array.isArray(parsed.failedSignInEvents) ? parsed.failedSignInEvents : [],
      lastPrunedAt: typeof parsed.lastPrunedAt === 'string' ? parsed.lastPrunedAt : undefined,
    };
  } catch {
    return {
      visitorSessions: [],
      pageViewEvents: [],
      registrationEvents: [],
      signInEvents: [],
      failedSignInEvents: [],
    };
  }
}

export function writeAnalyticsStore(dataDir: string, data: PikkoAnalyticsData): void {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const filePath = getAnalyticsFilePath(dataDir);
  const cutoffIso = new Date(Date.now() - MAX_RETENTION_DAYS * 86400_000).toISOString();

  const pruned: PikkoAnalyticsData = {
    visitorSessions: data.visitorSessions
      .filter((v) => v.lastSeenAt >= cutoffIso)
      .slice(-MAX_PAGE_VIEW_EVENTS),
    pageViewEvents: data.pageViewEvents
      .filter((e) => e.timestamp >= cutoffIso)
      .slice(-MAX_PAGE_VIEW_EVENTS),
    registrationEvents: data.registrationEvents, // kept long-term for accurate growth totals
    signInEvents: data.signInEvents
      .filter((s) => s.signedInAt >= cutoffIso)
      .slice(-MAX_SIGNIN_EVENTS),
    failedSignInEvents: data.failedSignInEvents
      .filter((f) => f.attemptedAt >= cutoffIso)
      .slice(-MAX_FAILED_EVENTS),
    lastPrunedAt: new Date().toISOString(),
  };

  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(pruned, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function sanitizeAnalyticsPage(rawPage: unknown): string {
  if (typeof rawPage !== 'string') return 'home';
  const cleaned = rawPage.trim().toLowerCase().slice(0, 40);
  if (ALLOWED_PUBLIC_PAGES.has(cleaned)) return cleaned;
  return 'home';
}

export function parseUserAgentSummary(userAgent?: string): {
  deviceCategory: DeviceCategory;
  browserCategory: BrowserCategory;
} {
  const ua = (userAgent || '').toLowerCase();
  let deviceCategory: DeviceCategory = 'Desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    deviceCategory = 'Tablet';
  } else if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceCategory = 'Mobile';
  }

  let browserCategory: BrowserCategory = 'Other';
  if (/edg\//i.test(ua)) browserCategory = 'Edge';
  else if (/firefox|fxios/i.test(ua)) browserCategory = 'Firefox';
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browserCategory = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) browserCategory = 'Safari';

  return { deviceCategory, browserCategory };
}

export function classifyReferrer(rawReferrer: unknown, hostHeader?: string): ReferrerSource {
  if (typeof rawReferrer !== 'string' || !rawReferrer.trim()) return 'Direct';
  try {
    const parsed = new URL(rawReferrer);
    const host = parsed.hostname.toLowerCase();
    if (hostHeader && hostHeader.toLowerCase().includes(host)) {
      return 'Direct';
    }
    if (/(google\.|bing\.|duckduckgo\.|yahoo\.|ecosia\.|search\.brave\.)/i.test(host)) {
      return 'Search';
    }
    if (/(facebook\.|instagram\.|t\.co|twitter\.|x\.com|linkedin\.|pinterest\.|youtube\.|tiktok\.|reddit\.|wa\.me|whatsapp\.)/i.test(host)) {
      return 'Social';
    }
    return 'Referral';
  } catch {
    return 'Direct';
  }
}

function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  const raw =
    typeof xff === 'string'
      ? xff.split(',')[0].trim()
      : Array.isArray(xff) && xff.length > 0
      ? xff[0].split(',')[0].trim()
      : req.socket.remoteAddress || '';
  return raw.replace(/^::ffff:/, '').trim();
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '::1' || ip === '127.0.0.1' || ip === '0.0.0.0' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (ip.toLowerCase().startsWith('fc') || ip.toLowerCase().startsWith('fd') || ip.toLowerCase().startsWith('fe80:')) {
    return true;
  }
  return false;
}

/**
 * Resolves approximate country code + display name WITHOUT ever persisting raw IPs.
 * Priority: Reverse-proxy / CDN country headers -> cached public IP lookup -> Local / Unknown fallback.
 */
export async function resolveApproximateCountry(req: Request): Promise<{
  countryCode: string;
  countryName: string;
}> {
  const headerCandidates = [
    req.headers['cf-ipcountry'],
    req.headers['x-appengine-country'],
    req.headers['x-vercel-ip-country'],
    req.headers['cloudfront-viewer-country'],
    req.headers['x-country-code'],
  ];

  for (const cand of headerCandidates) {
    if (typeof cand === 'string') {
      const code = cand.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'ZZ' && code !== 'T1') {
        return { countryCode: code, countryName: countryCodeToName(code) };
      }
    }
  }

  const ip = extractClientIp(req);
  if (isPrivateOrLocalIp(ip)) {
    return { countryCode: 'LOCAL', countryName: 'Local / Preview' };
  }

  const ipHash = crypto.createHash('sha256').update(ip).digest('hex');
  const cached = geoMemoryCache.get(ipHash);
  if (cached && cached.expiresAt > Date.now()) {
    return { countryCode: cached.countryCode, countryName: cached.countryName };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const resp = await fetch(`https://api.country.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (resp.ok) {
      const data = (await resp.json()) as { country?: string };
      if (typeof data.country === 'string' && /^[A-Z]{2}$/i.test(data.country)) {
        const code = data.country.toUpperCase();
        const result = {
          countryCode: code,
          countryName: countryCodeToName(code),
        };
        geoMemoryCache.set(ipHash, {
          ...result,
          expiresAt: Date.now() + 6 * 60 * 60 * 1000,
        });
        return result;
      }
    }
  } catch {
    // Non-blocking fallback when offline or rate-limited
  }

  return { countryCode: 'ZZ', countryName: 'Unknown Region' };
}

export function getUtcDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function resolveDateRangeBounds(
  rangeParam: unknown,
  fromParam?: unknown,
  toParam?: unknown
): {
  rangeKey: 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';
  fromDayKey: string;
  toDayKey: string;
} {
  const now = new Date();
  const todayKey = getUtcDayKey(now);

  const shiftDays = (days: number): string => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    d.setUTCDate(d.getUTCDate() + days);
    return getUtcDayKey(d);
  };

  if (rangeParam === 'today') {
    return { rangeKey: 'today', fromDayKey: todayKey, toDayKey: todayKey };
  }
  if (rangeParam === 'yesterday') {
    const y = shiftDays(-1);
    return { rangeKey: 'yesterday', fromDayKey: y, toDayKey: y };
  }
  if (rangeParam === '7d') {
    return { rangeKey: '7d', fromDayKey: shiftDays(-6), toDayKey: todayKey };
  }
  if (rangeParam === '90d') {
    return { rangeKey: '90d', fromDayKey: shiftDays(-89), toDayKey: todayKey };
  }
  if (
    rangeParam === 'custom' &&
    typeof fromParam === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(fromParam) &&
    typeof toParam === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(toParam)
  ) {
    const [fromDayKey, toDayKey] =
      fromParam <= toParam ? [fromParam, toParam] : [toParam, fromParam];
    return { rangeKey: 'custom', fromDayKey, toDayKey };
  }

  return { rangeKey: '30d', fromDayKey: shiftDays(-29), toDayKey: todayKey };
}
