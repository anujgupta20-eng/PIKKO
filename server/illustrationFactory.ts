import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  AGE_COMPLEXITY_LEVELS,
  ALL_RIE_CATEGORIES,
  composeRieVariation,
  isValidAgeComplexity,
  isValidRieCategory,
  resolveIllustration,
} from '../src/data/rieEngine.ts';
import type {
  AgeComplexityLevel,
  DailyAllocationItem,
  RieCategoryId,
  RieIllustration,
} from '../src/data/rieEngine.ts';
import { validateIllustrationSafety, validatePromptSafety } from '../src/data/contentSafety.ts';

export type LibraryApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface LibraryIllustrationRecord extends Omit<RieIllustration, 'approvalStatus'> {
  approvalStatus: LibraryApprovalStatus;
  geometryHash: string;
  generationReason: string;
  createdAt: string;
  updatedAt: string;
  assignedCount: number;
  lastAssignedAt?: string;
  customPrompt?: string;
}

export interface CategoryFactorySetting {
  enabled: boolean;
  targetSize: number;
}

export interface FactoryRuntimeConfig {
  paused: boolean;
  maxPerTick: number;
  intervalSeconds: number;
}

export interface FactoryMetrics {
  generatedToday: number;
  generatedTodayDate: string;
  generatedThisMonth: number;
  generatedMonthKey: string;
  duplicatesRejected: number;
  safetyRejected: number;
  failedAttempts: number;
  lastRunAt: string | null;
  lastRunCategory: RieCategoryId | null;
  lastRunNote: string | null;
}

export interface PikkoLibraryData {
  version: number;
  items: LibraryIllustrationRecord[];
  categorySettings: Record<RieCategoryId, CategoryFactorySetting>;
  factoryConfig: FactoryRuntimeConfig;
  metrics: FactoryMetrics;
}

const MAX_LIBRARY_ITEMS = 1200;
const DEFAULT_CATEGORY_TARGET = 12;
const POSTGRES_TOPUP_COOLDOWN_MS = 6 * 60 * 60 * 1000;

export interface LibraryStorageBackend {
  getMode(): 'json' | 'postgres';
  readLibraryData(): Promise<PikkoLibraryData>;
  writeLibraryData(data: PikkoLibraryData): Promise<void>;
  getLibraryMeta(): Promise<{
    categorySettings: Record<RieCategoryId, CategoryFactorySetting>;
    factoryConfig: FactoryRuntimeConfig;
    metrics: FactoryMetrics;
    nextScheduledTopUpAt: number;
  } | null>;
  setNextScheduledTopUpAt(timestampMs: number): Promise<void>;
}

let activeFactoryTimer: ReturnType<typeof setInterval> | null = null;

function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function getUtcMonthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

function createDefaultCategorySettings(): Record<RieCategoryId, CategoryFactorySetting> {
  const settings = {} as Record<RieCategoryId, CategoryFactorySetting>;
  for (const cat of ALL_RIE_CATEGORIES) {
    settings[cat.id] = { enabled: true, targetSize: DEFAULT_CATEGORY_TARGET };
  }
  return settings;
}

function createDefaultLibraryStore(): PikkoLibraryData {
  return {
    version: 1,
    items: [],
    categorySettings: createDefaultCategorySettings(),
    factoryConfig: {
      paused: false,
      maxPerTick: 2,
      intervalSeconds: 90,
    },
    metrics: {
      generatedToday: 0,
      generatedTodayDate: getUtcDateKey(),
      generatedThisMonth: 0,
      generatedMonthKey: getUtcMonthKey(),
      duplicatesRejected: 0,
      safetyRejected: 0,
      failedAttempts: 0,
      lastRunAt: null,
      lastRunCategory: null,
      lastRunNote: 'Initialized clean RIE central library',
    },
  };
}

function getLibraryPath(dataDir: string): string {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.resolve(dataDir, 'pikko-library.json');
}

function rolloverMetricsDates(metrics: FactoryMetrics): void {
  const today = getUtcDateKey();
  const month = getUtcMonthKey();
  if (metrics.generatedTodayDate !== today) {
    metrics.generatedTodayDate = today;
    metrics.generatedToday = 0;
  }
  if (metrics.generatedMonthKey !== month) {
    metrics.generatedMonthKey = month;
    metrics.generatedThisMonth = 0;
  }
}

export function readLibraryStore(dataDir: string): PikkoLibraryData {
  const filePath = getLibraryPath(dataDir);
  if (!fs.existsSync(filePath)) {
    const empty = createDefaultLibraryStore();
    writeLibraryStore(dataDir, empty);
    return empty;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PikkoLibraryData>;
    const defaults = createDefaultLibraryStore();
    const categorySettings = createDefaultCategorySettings();
    if (parsed.categorySettings) {
      for (const cat of ALL_RIE_CATEGORIES) {
        const saved = parsed.categorySettings[cat.id];
        if (saved && typeof saved === 'object') {
          categorySettings[cat.id] = {
            enabled: typeof saved.enabled === 'boolean' ? saved.enabled : true,
            targetSize:
              typeof saved.targetSize === 'number' && Number.isFinite(saved.targetSize)
                ? Math.max(3, Math.min(60, Math.floor(saved.targetSize)))
                : DEFAULT_CATEGORY_TARGET,
          };
        }
      }
    }
    const metrics: FactoryMetrics = {
      ...defaults.metrics,
      ...(parsed.metrics || {}),
    };
    rolloverMetricsDates(metrics);

    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      items: Array.isArray(parsed.items) ? parsed.items : [],
      categorySettings,
      factoryConfig: {
        paused:
          typeof parsed.factoryConfig?.paused === 'boolean'
            ? parsed.factoryConfig.paused
            : false,
        maxPerTick:
          typeof parsed.factoryConfig?.maxPerTick === 'number' &&
          Number.isFinite(parsed.factoryConfig.maxPerTick)
            ? Math.max(1, Math.min(5, Math.floor(parsed.factoryConfig.maxPerTick)))
            : 2,
        intervalSeconds:
          typeof parsed.factoryConfig?.intervalSeconds === 'number' &&
          Number.isFinite(parsed.factoryConfig.intervalSeconds)
            ? Math.max(30, Math.min(3600, Math.floor(parsed.factoryConfig.intervalSeconds)))
            : 90,
      },
      metrics,
    };
  } catch {
    return createDefaultLibraryStore();
  }
}

export function writeLibraryStore(dataDir: string, data: PikkoLibraryData): void {
  const filePath = getLibraryPath(dataDir);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function computeGeometryHash(ill: Pick<RieIllustration, 'regions' | 'details'>): string {
  const canonical = JSON.stringify({
    regions: ill.regions.map((r) => ({ id: r.id, d: r.d })),
    details: ill.details,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function toDeliveredRie(rec: LibraryIllustrationRecord): RieIllustration {
  return {
    imageId: rec.imageId,
    subjectKey: rec.subjectKey,
    variantSeed: rec.variantSeed,
    fingerprint: rec.fingerprint,
    imageName: rec.imageName,
    mainCategory: rec.mainCategory,
    categoryLabel: rec.categoryLabel,
    subcategory: rec.subcategory,
    tags: [...rec.tags],
    imageLocation: rec.imageLocation,
    approvalStatus: 'approved',
    actionDescription: rec.actionDescription,
    ageComplexity: rec.ageComplexity || '5-6',
    recommendedOutlineWidth: rec.recommendedOutlineWidth,
    source: rec.source || 'procedural-rie',
    regions: rec.regions,
    details: rec.details,
  };
}

function buildLibraryImageId(
  categoryId: RieCategoryId,
  subjectKey: string,
  variantSeed: number,
  age: AgeComplexityLevel,
  geometryHash: string
): string {
  const catCode = categoryId.slice(0, 4).toUpperCase();
  const subjCode = subjectKey.replace(/[^a-z0-9]/gi, '').slice(0, 5).toUpperCase();
  const ageCode = age.replace('+', 'P');
  const shortHash = geometryHash.slice(0, 6).toUpperCase();
  return `LIB-${catCode}-${subjCode}-${shortHash}-V${variantSeed + 1}-${ageCode}`;
}

function insertUniqueRieItem(
  store: PikkoLibraryData,
  params: {
    categoryId: RieCategoryId;
    subjectIndex?: number;
    seedStart: number;
    ageComplexity: AgeComplexityLevel;
    source: 'procedural-rie' | 'ai-assisted';
    requireApproval: boolean;
    reason: string;
    customPrompt?: string;
  }
): {
  record: LibraryIllustrationRecord | null;
  duplicatesRejected: number;
  safetyRejected: number;
  failedAttempts: number;
  rejectionReason?: string;
} {
  if (store.items.length >= MAX_LIBRARY_ITEMS) {
    return {
      record: null,
      duplicatesRejected: 0,
      safetyRejected: 0,
      failedAttempts: 0,
      rejectionReason: `Library storage limit (${MAX_LIBRARY_ITEMS} sketches) reached.`,
    };
  }

  const seenFingerprints = new Set(store.items.map((i) => i.fingerprint));
  const seenGeometry = new Set(store.items.map((i) => i.geometryHash));
  const seenIds = new Set(store.items.map((i) => i.imageId));

  let duplicatesRejected = 0;
  let safetyRejected = 0;
  let failedAttempts = 0;
  let lastReason: string | undefined;

  // Try up to 18 distinct deterministic seed hops to find a fresh unique composition
  for (let attempt = 0; attempt < 18; attempt++) {
    const candidateSeed = (params.seedStart + attempt * 17) % 997;
    try {
      const composed = composeRieVariation({
        categoryId: params.categoryId,
        subjectIndex: params.subjectIndex !== undefined ? params.subjectIndex + attempt : undefined,
        variantSeed: candidateSeed,
        ageComplexity: params.ageComplexity,
        options: {
          source: params.source,
        },
      });

      const patched: RieIllustration = params.customPrompt
        ? {
            ...composed,
            actionDescription: `${composed.actionDescription} (Theme: ${params.customPrompt})`,
            tags: Array.from(new Set([...composed.tags, 'custom-theme'])),
          }
        : composed;

      const safety = validateIllustrationSafety(patched);
      if (!safety.safe) {
        safetyRejected += 1;
        lastReason = safety.reason;
        continue;
      }

      const geometryHash = computeGeometryHash(patched);
      if (seenFingerprints.has(patched.fingerprint) || seenGeometry.has(geometryHash)) {
        duplicatesRejected += 1;
        continue;
      }

      let imageId = buildLibraryImageId(
        params.categoryId,
        patched.subjectKey,
        candidateSeed,
        params.ageComplexity,
        geometryHash
      );
      if (seenIds.has(imageId)) {
        imageId = `${imageId}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      }

      const nowIso = new Date().toISOString();
      const record: LibraryIllustrationRecord = {
        ...patched,
        imageId,
        imageLocation: `library://central/${params.categoryId}/${imageId}.svg`,
        approvalStatus: params.requireApproval ? 'pending' : 'approved',
        geometryHash,
        generationReason: params.reason,
        createdAt: nowIso,
        updatedAt: nowIso,
        assignedCount: 0,
        customPrompt: params.customPrompt,
      };

      store.items.unshift(record);
      return {
        record,
        duplicatesRejected,
        safetyRejected,
        failedAttempts,
      };
    } catch {
      failedAttempts += 1;
    }
  }

  return {
    record: null,
    duplicatesRejected,
    safetyRejected,
    failedAttempts: failedAttempts + (duplicatesRejected === 0 && safetyRejected === 0 ? 1 : 0),
    rejectionReason: lastReason || 'Could not compose an unseen sketch after maximum retries.',
  };
}

export function initializeAndSeedLibrary(dataDir: string): PikkoLibraryData {
  const store = readLibraryStore(dataDir);
  rolloverMetricsDates(store.metrics);
  let mutated = false;
  const starterAges: AgeComplexityLevel[] = ['3-4', '5-6', '7-8'];

  for (let cIdx = 0; cIdx < ALL_RIE_CATEGORIES.length; cIdx++) {
    const cat = ALL_RIE_CATEGORIES[cIdx];
    const existingApproved = store.items.filter(
      (i) => i.mainCategory === cat.id && i.approvalStatus === 'approved'
    );
    if (existingApproved.length >= 3) continue;

    const needed = 3 - existingApproved.length;
    for (let k = 0; k < needed; k++) {
      const age = starterAges[(existingApproved.length + k) % starterAges.length];
      const res = insertUniqueRieItem(store, {
        categoryId: cat.id,
        subjectIndex: existingApproved.length + k,
        seedStart: (cIdx * 31 + k * 47) % 500,
        ageComplexity: age,
        source: 'procedural-rie',
        requireApproval: false,
        reason: 'initial-seed',
      });
      if (res.record) {
        store.metrics.generatedToday += 1;
        store.metrics.generatedThisMonth += 1;
        mutated = true;
      }
      store.metrics.duplicatesRejected += res.duplicatesRejected;
      store.metrics.safetyRejected += res.safetyRejected;
      store.metrics.failedAttempts += res.failedAttempts;
    }
  }

  if (mutated) {
    store.metrics.lastRunAt = new Date().toISOString();
    store.metrics.lastRunNote = 'Seeded baseline child-safe library sketches across all 14 categories';
    writeLibraryStore(dataDir, store);
  }
  return store;
}

export function generateBatchInLibrary(params: {
  dataDir: string;
  categoryId: RieCategoryId | 'all';
  count: number;
  ageComplexity?: AgeComplexityLevel;
  source?: 'procedural-rie' | 'ai-assisted';
  requireApproval?: boolean;
  reason?: string;
  customPrompt?: string;
}): {
  created: LibraryIllustrationRecord[];
  duplicatesRejected: number;
  safetyRejected: number;
  failedAttempts: number;
  rejectedReason?: string;
} {
  const store = readLibraryStore(params.dataDir);
  rolloverMetricsDates(store.metrics);

  if (params.customPrompt) {
    const promptCheck = validatePromptSafety(params.customPrompt);
    if (!promptCheck.safe) {
      store.metrics.safetyRejected += 1;
      writeLibraryStore(params.dataDir, store);
      return {
        created: [],
        duplicatesRejected: 0,
        safetyRejected: 1,
        failedAttempts: 0,
        rejectedReason: promptCheck.reason,
      };
    }
  }

  const safeCount = Math.max(1, Math.min(20, Math.floor(params.count)));
  const targetCategories: RieCategoryId[] =
    params.categoryId === 'all'
      ? ALL_RIE_CATEGORIES.map((c) => c.id)
      : isValidRieCategory(params.categoryId)
      ? [params.categoryId]
      : ['animals'];

  const ageRotations: AgeComplexityLevel[] = params.ageComplexity && isValidAgeComplexity(params.ageComplexity)
    ? [params.ageComplexity]
    : AGE_COMPLEXITY_LEVELS.map((a) => a.id);

  const created: LibraryIllustrationRecord[] = [];
  let duplicatesRejected = 0;
  let safetyRejected = 0;
  let failedAttempts = 0;
  let lastReason: string | undefined;

  for (let idx = 0; idx < safeCount; idx++) {
    const cat = targetCategories[idx % targetCategories.length];
    const age = ageRotations[(idx + store.items.length) % ageRotations.length];
    const seedStart = (store.items.length * 19 + idx * 53 + crypto.randomInt(0, 200)) % 997;
    const outcome = insertUniqueRieItem(store, {
      categoryId: cat,
      subjectIndex: (store.items.length + idx) % 6,
      seedStart,
      ageComplexity: age,
      source: params.source || 'procedural-rie',
      requireApproval: Boolean(params.requireApproval),
      reason: params.reason || 'manual-batch',
      customPrompt: params.customPrompt,
    });

    duplicatesRejected += outcome.duplicatesRejected;
    safetyRejected += outcome.safetyRejected;
    failedAttempts += outcome.failedAttempts;
    if (outcome.rejectionReason) {
      lastReason = outcome.rejectionReason;
    }

    if (outcome.record) {
      created.push(outcome.record);
      store.metrics.generatedToday += 1;
      store.metrics.generatedThisMonth += 1;
    }
  }

  store.metrics.duplicatesRejected += duplicatesRejected;
  store.metrics.safetyRejected += safetyRejected;
  store.metrics.failedAttempts += failedAttempts;
  store.metrics.lastRunAt = new Date().toISOString();
  store.metrics.lastRunCategory = targetCategories[0];
  store.metrics.lastRunNote =
    created.length > 0
      ? `Generated ${created.length} sketch(es) (${params.reason || 'manual-batch'})`
      : lastReason || 'No new sketches generated';

  writeLibraryStore(params.dataDir, store);
  return {
    created,
    duplicatesRejected,
    safetyRejected,
    failedAttempts,
    rejectedReason: lastReason,
  };
}

function rankAgesByDistance(target: AgeComplexityLevel): AgeComplexityLevel[] {
  const order: AgeComplexityLevel[] = ['3-4', '5-6', '7-8', '9-10', '11+'];
  const targetIdx = Math.max(0, order.indexOf(target));
  return [...order].sort(
    (a, b) => Math.abs(order.indexOf(a) - targetIdx) - Math.abs(order.indexOf(b) - targetIdx)
  );
}

function deterministicScore(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function assignDailyFromLibrary(
  dataDir: string,
  params: {
    favoriteCategories: RieCategoryId[];
    ageGroup: AgeComplexityLevel;
    dateKey: string;
    childId: string;
    recentIds?: string[];
    excludeIds?: string[];
    count?: number;
    salt?: string;
  }
): { items: DailyAllocationItem[]; resolvedIllustrations: RieIllustration[] } {
  let store = readLibraryStore(dataDir);
  if (store.items.length < ALL_RIE_CATEGORIES.length * 3) {
    store = initializeAndSeedLibrary(dataDir);
  }

  const targetCount = Math.max(
    1,
    Math.min(14, Math.floor(typeof params.count === 'number' ? params.count : 5))
  );
  const age = isValidAgeComplexity(params.ageGroup) ? params.ageGroup : '5-6';
  const rankedAges = rankAgesByDistance(age);
  const validFavs = Array.from(
    new Set(params.favoriteCategories.filter((c): c is RieCategoryId => isValidRieCategory(c)))
  ).slice(0, 2);

  const recentSet = new Set(params.recentIds || []);
  const excludeIds = new Set(params.excludeIds || []);
  const seedKey = `${params.childId}:${params.dateKey}:${params.salt || 'daily'}:${age}`;
  let mutated = false;

  const pickOrCreateForCategory = (
    cat: RieCategoryId,
    slotTag: string,
    excludeSubjectKeys: Set<string>
  ): LibraryIllustrationRecord => {
    const approvedInCat = store.items.filter(
      (i) => i.mainCategory === cat && i.approvalStatus === 'approved'
    );

    // 1. Draw primarily from existing library items: exact age + unseen + distinct subject first
    const exactAgePool = approvedInCat.filter(
      (i) =>
        (i.ageComplexity || '5-6') === age &&
        !excludeIds.has(i.imageId) &&
        !recentSet.has(i.imageId) &&
        !excludeSubjectKeys.has(i.subjectKey)
    );
    if (exactAgePool.length > 0) {
      const sorted = [...exactAgePool].sort(
        (a, b) =>
          deterministicScore(`${seedKey}:${slotTag}:${a.imageId}`) -
          deterministicScore(`${seedKey}:${slotTag}:${b.imageId}`)
      );
      return sorted[0];
    }

    // 2. Otherwise pick from nearby age tiers in the existing library without generating paid AI images
    for (const ageCandidate of rankedAges) {
      const libraryPool = approvedInCat.filter(
        (i) =>
          (i.ageComplexity || '5-6') === ageCandidate &&
          !excludeIds.has(i.imageId) &&
          !recentSet.has(i.imageId)
      );
      if (libraryPool.length > 0) {
        const sorted = [...libraryPool].sort(
          (a, b) =>
            deterministicScore(`${seedKey}:${slotTag}:${a.imageId}`) -
            deterministicScore(`${seedKey}:${slotTag}:${b.imageId}`)
        );
        return sorted[0];
      }
    }

    // 3. Only if all approved library items in this category have been seen recently, generate 1 code-based RIE sketch
    const createdOutcome = insertUniqueRieItem(store, {
      categoryId: cat,
      subjectIndex:
        excludeSubjectKeys.size > 0
          ? (approvedInCat.length + 1) % 6
          : deterministicScore(`${seedKey}:${slotTag}:subj`) % 6,
      seedStart: deterministicScore(`${seedKey}:${slotTag}:seed`) % 997,
      ageComplexity: age,
      source: 'procedural-rie',
      requireApproval: false,
      reason: 'daily-auto-fill',
    });
    if (createdOutcome.record) {
      rolloverMetricsDates(store.metrics);
      store.metrics.generatedToday += 1;
      store.metrics.generatedThisMonth += 1;
      mutated = true;
      return createdOutcome.record;
    }

    // 4. Final fallback to any unseen approved item in category
    for (const ageCandidate of rankedAges) {
      const fallbackPool = approvedInCat.filter(
        (i) => (i.ageComplexity || '5-6') === ageCandidate && !excludeIds.has(i.imageId)
      );
      if (fallbackPool.length > 0) {
        return fallbackPool[0];
      }
    }

    return approvedInCat[0];
  };

  const allCatIds = ALL_RIE_CATEGORIES.map((c) => c.id);
  const nonFavCats = allCatIds
    .filter((c) => !validFavs.includes(c))
    .sort(
      (a, b) =>
        deterministicScore(`${seedKey}:catOrder:${a}`) -
        deterministicScore(`${seedKey}:catOrder:${b}`)
    );
  const favSortedAll = [...allCatIds].sort(
    (a, b) =>
      deterministicScore(`${seedKey}:catOrder:${a}`) -
      deterministicScore(`${seedKey}:catOrder:${b}`)
  );

  // Build varied category plan across targetCount slots:
  // Prioritize up to 2 favourite slots first (or 2 from 1 fav), then vary remaining slots across different categories.
  const plannedCategories: RieCategoryId[] = [];
  if (validFavs.length === 2) {
    plannedCategories.push(validFavs[0], validFavs[1]);
  } else if (validFavs.length === 1) {
    plannedCategories.push(validFavs[0], validFavs[0]);
  }
  const remainderPool = validFavs.length > 0 ? nonFavCats : favSortedAll;
  for (let i = 0; plannedCategories.length < targetCount; i++) {
    plannedCategories.push(remainderPool[i % remainderPool.length]);
  }

  const pickedRecords: LibraryIllustrationRecord[] = [];
  const usedSubjectsByCategory = new Map<RieCategoryId, Set<string>>();
  const nowIso = new Date().toISOString();

  for (let idx = 0; idx < targetCount; idx++) {
    const cat = plannedCategories[idx];
    const subjectSet = usedSubjectsByCategory.get(cat) || new Set<string>();
    const pick = pickOrCreateForCategory(cat, `slot${idx + 1}`, subjectSet);
    excludeIds.add(pick.imageId);
    subjectSet.add(pick.subjectKey);
    usedSubjectsByCategory.set(cat, subjectSet);
    pick.assignedCount += 1;
    pick.lastAssignedAt = nowIso;
    mutated = true;
    pickedRecords.push(pick);
  }

  if (mutated) {
    writeLibraryStore(dataDir, store);
  }

  return {
    items: pickedRecords.map((pick) => ({
      imageId: pick.imageId,
      categoryId: pick.mainCategory,
      variantSeed: pick.variantSeed,
    })),
    resolvedIllustrations: pickedRecords.map((pick) => toDeliveredRie(pick)),
  };
}

export function resolveStoredOrEngineIllustration(
  dataDir: string,
  categoryId: RieCategoryId,
  imageId: string,
  variantSeed = 0,
  ageComplexity?: AgeComplexityLevel
): RieIllustration | null {
  const store = readLibraryStore(dataDir);
  const match = store.items.find(
    (i) => i.imageId === imageId && i.approvalStatus === 'approved'
  );
  if (match) {
    return toDeliveredRie(match);
  }
  return resolveIllustration(categoryId, imageId, variantSeed, ageComplexity);
}

export function getLibraryCategoryItems(
  dataDir: string,
  categoryId: RieCategoryId,
  opts: { ageComplexity?: AgeComplexityLevel; avoidIds?: string[]; seed?: number } = {}
): RieIllustration[] {
  let store = readLibraryStore(dataDir);
  if (store.items.length < ALL_RIE_CATEGORIES.length * 3) {
    store = initializeAndSeedLibrary(dataDir);
  }
  const age = opts.ageComplexity && isValidAgeComplexity(opts.ageComplexity) ? opts.ageComplexity : '5-6';
  const rankedAges = rankAgesByDistance(age);
  const avoidSet = new Set(opts.avoidIds || []);

  let matchingApproved = store.items.filter(
    (i) =>
      i.mainCategory === categoryId &&
      i.approvalStatus === 'approved' &&
      (i.ageComplexity || '5-6') === age
  );

  // Ensure at least 6 approved items exist in this category for this exact age tier (or generate fresh if seed > 0)
  const targetMinForAge = opts.seed && opts.seed > 0 ? Math.min(8, matchingApproved.length + 2) : 6;
  if (matchingApproved.length < targetMinForAge) {
    const toGenerate = Math.min(6, targetMinForAge - matchingApproved.length);
    for (let k = 0; k < toGenerate; k++) {
      const res = insertUniqueRieItem(store, {
        categoryId,
        subjectIndex: (matchingApproved.length + k) % 6,
        seedStart: ((opts.seed || 0) * 29 + matchingApproved.length * 17 + k * 41) % 997,
        ageComplexity: age,
        source: 'procedural-rie',
        requireApproval: false,
        reason: 'gallery-browse-fill',
      });
      if (res.record) {
        rolloverMetricsDates(store.metrics);
        store.metrics.generatedToday += 1;
        store.metrics.generatedThisMonth += 1;
      }
    }
    writeLibraryStore(dataDir, store);
    matchingApproved = store.items.filter(
      (i) =>
        i.mainCategory === categoryId &&
        i.approvalStatus === 'approved' &&
        (i.ageComplexity || '5-6') === age
    );
  }

  const candidatePool =
    matchingApproved.length > 0
      ? [...matchingApproved].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [
          ...store.items.filter(
            (i) => i.mainCategory === categoryId && i.approvalStatus === 'approved'
          ),
        ].sort((a, b) => {
          const rankA = rankedAges.indexOf(a.ageComplexity || '5-6');
          const rankB = rankedAges.indexOf(b.ageComplexity || '5-6');
          if (rankA !== rankB) return rankA - rankB;
          return b.createdAt.localeCompare(a.createdAt);
        });

  const unseen = candidatePool.filter((i) => !avoidSet.has(i.imageId));
  const seen = candidatePool.filter((i) => avoidSet.has(i.imageId));
  return [...unseen, ...seen].slice(0, 16).map(toDeliveredRie);
}

export function navigateLibraryCategory(
  dataDir: string,
  params: {
    categoryId: RieCategoryId;
    currentImageId: string;
    direction: 'next' | 'prev';
    ageComplexity?: AgeComplexityLevel;
    recentIds?: string[];
    seed?: number;
  }
): { illustration: RieIllustration; index: number; total: number } {
  const age =
    params.ageComplexity && isValidAgeComplexity(params.ageComplexity)
      ? params.ageComplexity
      : '5-6';
  let gallery = getLibraryCategoryItems(dataDir, params.categoryId, {
    ageComplexity: age,
    seed: params.seed,
  });

  const recentSet = new Set(params.recentIds || []);
  const currentIdx = gallery.findIndex((g) => g.imageId === params.currentImageId);
  const baseIdx = currentIdx >= 0 ? currentIdx : 0;

  if (params.direction === 'next') {
    const unseenForward = gallery.find(
      (g) =>
        g.imageId !== params.currentImageId &&
        !recentSet.has(g.imageId) &&
        (g.ageComplexity || '5-6') === age
    );
    if (!unseenForward) {
      const batch = generateBatchInLibrary({
        dataDir,
        categoryId: params.categoryId,
        count: 1,
        ageComplexity: age,
        source: 'procedural-rie',
        requireApproval: false,
        reason: 'next-on-demand',
      });
      if (batch.created.length > 0) {
        const fresh = toDeliveredRie(batch.created[0]);
        return { illustration: fresh, index: gallery.length, total: gallery.length + 1 };
      }
    }
  }

  let chosenIdx =
    params.direction === 'next'
      ? (baseIdx + 1) % gallery.length
      : (baseIdx - 1 + gallery.length) % gallery.length;

  for (let offset = 1; offset <= gallery.length; offset++) {
    const candidateIdx =
      params.direction === 'next'
        ? (baseIdx + offset) % gallery.length
        : (baseIdx - offset + gallery.length) % gallery.length;
    const candidate = gallery[candidateIdx];
    if (candidate.imageId !== params.currentImageId && !recentSet.has(candidate.imageId)) {
      chosenIdx = candidateIdx;
      break;
    }
  }

  return {
    illustration: gallery[chosenIdx],
    index: chosenIdx,
    total: gallery.length,
  };
}

export function runBackgroundFactoryTick(
  dataDir: string,
  getPopularityWeights?: () => Map<RieCategoryId, number>
): { ran: boolean; generated: number; categoryId: RieCategoryId | null; note: string } {
  const store = readLibraryStore(dataDir);
  if (store.factoryConfig.paused) {
    return { ran: false, generated: 0, categoryId: null, note: 'Factory is paused' };
  }
  if (store.items.length >= MAX_LIBRARY_ITEMS) {
    return { ran: false, generated: 0, categoryId: null, note: 'Max library storage cap reached' };
  }

  const weights = getPopularityWeights ? getPopularityWeights() : new Map<RieCategoryId, number>();

  let bestCat: RieCategoryId | null = null;
  let bestScore = -1;
  let bestNeeded = 0;

  for (const cat of ALL_RIE_CATEGORIES) {
    const cfg = store.categorySettings[cat.id];
    if (!cfg || !cfg.enabled) continue;
    const approvedCount = store.items.filter(
      (i) => i.mainCategory === cat.id && i.approvalStatus === 'approved'
    ).length;
    if (approvedCount >= cfg.targetSize) continue;

    const deficit = cfg.targetSize - approvedCount;
    const pop = weights.get(cat.id) || 0;
    const score = deficit * 10 + pop * 4;
    if (score > bestScore) {
      bestScore = score;
      bestCat = cat.id;
      bestNeeded = deficit;
    }
  }

  if (!bestCat) {
    return {
      ran: false,
      generated: 0,
      categoryId: null,
      note: 'All enabled categories meet target sketch counts',
    };
  }

  const batchCount = Math.min(store.factoryConfig.maxPerTick, bestNeeded, 2);
  const outcome = generateBatchInLibrary({
    dataDir,
    categoryId: bestCat,
    count: batchCount,
    source: 'procedural-rie',
    requireApproval: false,
    reason: 'background-factory',
  });

  return {
    ran: true,
    generated: outcome.created.length,
    categoryId: bestCat,
    note: `Background factory generated ${outcome.created.length} sketch(es) in ${bestCat}`,
  };
}

export function startBackgroundFactory(
  dataDir: string,
  getPopularityWeights?: () => Map<RieCategoryId, number>
): void {
  if (process.env.PIKKO_DISABLE_BG_FACTORY === '1') {
    return;
  }
  if (activeFactoryTimer) {
    clearInterval(activeFactoryTimer);
    activeFactoryTimer = null;
  }

  const store = initializeAndSeedLibrary(dataDir);
  const intervalMs = Math.max(30_000, store.factoryConfig.intervalSeconds * 1000);

  activeFactoryTimer = setInterval(() => {
    try {
      runBackgroundFactoryTick(dataDir, getPopularityWeights);
    } catch {
      // Keep background factory strictly non-fatal
    }
  }, intervalMs);

  if (typeof activeFactoryTimer.unref === 'function') {
    activeFactoryTimer.unref();
  }
}

export function stopBackgroundFactory(): void {
  if (activeFactoryTimer) {
    clearInterval(activeFactoryTimer);
    activeFactoryTimer = null;
  }
}

export function getAdminEngineStatus(dataDir: string) {
  const store = readLibraryStore(dataDir);
  rolloverMetricsDates(store.metrics);

  const approvedCount = store.items.filter((i) => i.approvalStatus === 'approved').length;
  const pendingCount = store.items.filter((i) => i.approvalStatus === 'pending').length;
  const rejectedCount = store.items.filter((i) => i.approvalStatus === 'rejected').length;

  const categories = ALL_RIE_CATEGORIES.map((cat) => {
    const catItems = store.items.filter((i) => i.mainCategory === cat.id);
    const approved = catItems.filter((i) => i.approvalStatus === 'approved').length;
    const pending = catItems.filter((i) => i.approvalStatus === 'pending').length;
    const rejected = catItems.filter((i) => i.approvalStatus === 'rejected').length;
    const settings = store.categorySettings[cat.id];
    const ageBreakdown: Record<AgeComplexityLevel, number> = {
      '3-4': 0,
      '5-6': 0,
      '7-8': 0,
      '9-10': 0,
      '11+': 0,
    };
    for (const item of catItems) {
      if (item.approvalStatus === 'approved') {
        const a = item.ageComplexity || '5-6';
        ageBreakdown[a] = (ageBreakdown[a] || 0) + 1;
      }
    }
    return {
      categoryId: cat.id,
      label: cat.label,
      enabled: settings.enabled,
      targetSize: settings.targetSize,
      approved,
      pending,
      rejected,
      understocked: settings.enabled && approved < settings.targetSize,
      ageBreakdown,
    };
  });

  const understockedCategories = categories.filter((c) => c.understocked).length;

  return {
    summary: {
      totalItems: store.items.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      activeCategories: categories.filter((c) => c.enabled).length,
      understockedCategories,
      maxLibraryItems: MAX_LIBRARY_ITEMS,
      factoryConfig: store.factoryConfig,
      metrics: store.metrics,
      bgDisabledByEnv: process.env.PIKKO_DISABLE_BG_FACTORY === '1',
      freeHostingNote:
        'Runs bounded in-process background batches while the app is awake. On free hosting plans that sleep during inactivity, scheduled ticks pause while sleeping and resume automatically on wake or manual admin trigger.',
    },
    categories,
    items: store.items.slice(0, 120),
  };
}

export function updateAdminFactoryControl(
  dataDir: string,
  updates: {
    paused?: boolean;
    maxPerTick?: number;
    intervalSeconds?: number;
    categoryUpdates?: { categoryId: RieCategoryId; enabled?: boolean; targetSize?: number }[];
  }
) {
  const store = readLibraryStore(dataDir);
  if (typeof updates.paused === 'boolean') {
    store.factoryConfig.paused = updates.paused;
  }
  if (typeof updates.maxPerTick === 'number' && Number.isFinite(updates.maxPerTick)) {
    store.factoryConfig.maxPerTick = Math.max(1, Math.min(5, Math.floor(updates.maxPerTick)));
  }
  if (typeof updates.intervalSeconds === 'number' && Number.isFinite(updates.intervalSeconds)) {
    store.factoryConfig.intervalSeconds = Math.max(
      30,
      Math.min(3600, Math.floor(updates.intervalSeconds))
    );
  }
  if (Array.isArray(updates.categoryUpdates)) {
    for (const upd of updates.categoryUpdates) {
      if (!isValidRieCategory(upd.categoryId)) continue;
      const current = store.categorySettings[upd.categoryId];
      store.categorySettings[upd.categoryId] = {
        enabled: typeof upd.enabled === 'boolean' ? upd.enabled : current.enabled,
        targetSize:
          typeof upd.targetSize === 'number' && Number.isFinite(upd.targetSize)
            ? Math.max(3, Math.min(60, Math.floor(upd.targetSize)))
            : current.targetSize,
      };
    }
  }
  writeLibraryStore(dataDir, store);
  return getAdminEngineStatus(dataDir);
}

export function reviewAdminLibraryItem(
  dataDir: string,
  imageId: string,
  action: 'approve' | 'reject' | 'delete'
): { ok: boolean; error?: string } {
  const store = readLibraryStore(dataDir);
  const idx = store.items.findIndex((i) => i.imageId === imageId);
  if (idx === -1) {
    return { ok: false, error: 'Illustration not found in central library.' };
  }

  if (action === 'delete') {
    store.items.splice(idx, 1);
  } else {
    store.items[idx].approvalStatus = action === 'approve' ? 'approved' : 'rejected';
    store.items[idx].updatedAt = new Date().toISOString();
  }
  writeLibraryStore(dataDir, store);
  return { ok: true };
}

function seedBaselineItemsOnStore(store: PikkoLibraryData): boolean {
  rolloverMetricsDates(store.metrics);
  let mutated = false;
  const starterAges: AgeComplexityLevel[] = ['3-4', '5-6', '7-8'];

  for (let cIdx = 0; cIdx < ALL_RIE_CATEGORIES.length; cIdx++) {
    const cat = ALL_RIE_CATEGORIES[cIdx];
    const existingApproved = store.items.filter(
      (i) => i.mainCategory === cat.id && i.approvalStatus === 'approved'
    );
    if (existingApproved.length >= 3) continue;

    const needed = 3 - existingApproved.length;
    for (let k = 0; k < needed; k++) {
      const age = starterAges[(existingApproved.length + k) % starterAges.length];
      const res = insertUniqueRieItem(store, {
        categoryId: cat.id,
        subjectIndex: existingApproved.length + k,
        seedStart: (cIdx * 31 + k * 47) % 500,
        ageComplexity: age,
        source: 'procedural-rie',
        requireApproval: false,
        reason: 'initial-seed',
      });
      if (res.record) {
        store.metrics.generatedToday += 1;
        store.metrics.generatedThisMonth += 1;
        mutated = true;
      }
      store.metrics.duplicatesRejected += res.duplicatesRejected;
      store.metrics.safetyRejected += res.safetyRejected;
      store.metrics.failedAttempts += res.failedAttempts;
    }
  }

  if (mutated) {
    store.metrics.lastRunAt = new Date().toISOString();
    store.metrics.lastRunNote = 'Seeded baseline child-safe library sketches across all 14 categories';
  }
  return mutated;
}

export async function initializeAndSeedLibraryAsync(
  backend: LibraryStorageBackend
): Promise<PikkoLibraryData> {
  const store = await backend.readLibraryData();
  const mutated = seedBaselineItemsOnStore(store);
  if (mutated) {
    await backend.writeLibraryData(store);
  }
  return store;
}

export async function generateBatchInLibraryAsync(
  backend: LibraryStorageBackend,
  params: {
    categoryId: RieCategoryId | 'all';
    count: number;
    ageComplexity?: AgeComplexityLevel;
    source?: 'procedural-rie' | 'ai-assisted';
    requireApproval?: boolean;
    reason?: string;
    customPrompt?: string;
  }
): Promise<{
  created: LibraryIllustrationRecord[];
  duplicatesRejected: number;
  safetyRejected: number;
  failedAttempts: number;
  rejectedReason?: string;
}> {
  const store = await backend.readLibraryData();
  rolloverMetricsDates(store.metrics);

  if (params.customPrompt) {
    const promptCheck = validatePromptSafety(params.customPrompt);
    if (!promptCheck.safe) {
      store.metrics.safetyRejected += 1;
      await backend.writeLibraryData(store);
      return {
        created: [],
        duplicatesRejected: 0,
        safetyRejected: 1,
        failedAttempts: 0,
        rejectedReason: promptCheck.reason,
      };
    }
  }

  const safeCount = Math.max(1, Math.min(20, Math.floor(params.count)));
  const targetCategories: RieCategoryId[] =
    params.categoryId === 'all'
      ? ALL_RIE_CATEGORIES.map((c) => c.id)
      : isValidRieCategory(params.categoryId)
      ? [params.categoryId]
      : ['animals'];

  const ageRotations: AgeComplexityLevel[] =
    params.ageComplexity && isValidAgeComplexity(params.ageComplexity)
      ? [params.ageComplexity]
      : AGE_COMPLEXITY_LEVELS.map((a) => a.id);

  const created: LibraryIllustrationRecord[] = [];
  let duplicatesRejected = 0;
  let safetyRejected = 0;
  let failedAttempts = 0;
  let lastReason: string | undefined;

  for (let idx = 0; idx < safeCount; idx++) {
    const cat = targetCategories[idx % targetCategories.length];
    const age = ageRotations[(idx + store.items.length) % ageRotations.length];
    const seedStart = (store.items.length * 19 + idx * 53 + crypto.randomInt(0, 200)) % 997;
    const outcome = insertUniqueRieItem(store, {
      categoryId: cat,
      subjectIndex: (store.items.length + idx) % 6,
      seedStart,
      ageComplexity: age,
      source: params.source || 'procedural-rie',
      requireApproval: Boolean(params.requireApproval),
      reason: params.reason || 'manual-batch',
      customPrompt: params.customPrompt,
    });

    duplicatesRejected += outcome.duplicatesRejected;
    safetyRejected += outcome.safetyRejected;
    failedAttempts += outcome.failedAttempts;
    if (outcome.rejectionReason) {
      lastReason = outcome.rejectionReason;
    }

    if (outcome.record) {
      created.push(outcome.record);
      store.metrics.generatedToday += 1;
      store.metrics.generatedThisMonth += 1;
    }
  }

  store.metrics.duplicatesRejected += duplicatesRejected;
  store.metrics.safetyRejected += safetyRejected;
  store.metrics.failedAttempts += failedAttempts;
  store.metrics.lastRunAt = new Date().toISOString();
  store.metrics.lastRunCategory = targetCategories[0];
  store.metrics.lastRunNote =
    created.length > 0
      ? `Generated ${created.length} sketch(es) (${params.reason || 'manual-batch'})`
      : lastReason || 'No new sketches generated';

  await backend.writeLibraryData(store);
  return {
    created,
    duplicatesRejected,
    safetyRejected,
    failedAttempts,
    rejectedReason: lastReason,
  };
}

export async function assignDailyFromLibraryAsync(
  backend: LibraryStorageBackend,
  params: {
    favoriteCategories: RieCategoryId[];
    ageGroup: AgeComplexityLevel;
    dateKey: string;
    childId: string;
    recentIds?: string[];
    excludeIds?: string[];
    count?: number;
    salt?: string;
  }
): Promise<{ items: DailyAllocationItem[]; resolvedIllustrations: RieIllustration[] }> {
  let store = await backend.readLibraryData();
  if (store.items.length < ALL_RIE_CATEGORIES.length * 3) {
    if (seedBaselineItemsOnStore(store)) {
      await backend.writeLibraryData(store);
    }
  }

  const targetCount = Math.max(
    1,
    Math.min(14, Math.floor(typeof params.count === 'number' ? params.count : 5))
  );
  const age = isValidAgeComplexity(params.ageGroup) ? params.ageGroup : '5-6';
  const rankedAges = rankAgesByDistance(age);
  const validFavs = Array.from(
    new Set(params.favoriteCategories.filter((c): c is RieCategoryId => isValidRieCategory(c)))
  ).slice(0, 2);

  const recentSet = new Set(params.recentIds || []);
  const excludeIds = new Set(params.excludeIds || []);
  const seedKey = `${params.childId}:${params.dateKey}:${params.salt || 'daily'}:${age}`;
  let mutated = false;

  const pickOrCreateForCategory = (
    cat: RieCategoryId,
    slotTag: string,
    excludeSubjectKeys: Set<string>
  ): LibraryIllustrationRecord => {
    const approvedInCat = store.items.filter(
      (i) => i.mainCategory === cat && i.approvalStatus === 'approved'
    );

    const exactAgePool = approvedInCat.filter(
      (i) =>
        (i.ageComplexity || '5-6') === age &&
        !excludeIds.has(i.imageId) &&
        !recentSet.has(i.imageId) &&
        !excludeSubjectKeys.has(i.subjectKey)
    );
    if (exactAgePool.length > 0) {
      const sorted = [...exactAgePool].sort(
        (a, b) =>
          deterministicScore(`${seedKey}:${slotTag}:${a.imageId}`) -
          deterministicScore(`${seedKey}:${slotTag}:${b.imageId}`)
      );
      return sorted[0];
    }

    for (const ageCandidate of rankedAges) {
      const libraryPool = approvedInCat.filter(
        (i) =>
          (i.ageComplexity || '5-6') === ageCandidate &&
          !excludeIds.has(i.imageId) &&
          !recentSet.has(i.imageId)
      );
      if (libraryPool.length > 0) {
        const sorted = [...libraryPool].sort(
          (a, b) =>
            deterministicScore(`${seedKey}:${slotTag}:${a.imageId}`) -
            deterministicScore(`${seedKey}:${slotTag}:${b.imageId}`)
        );
        return sorted[0];
      }
    }

    const createdOutcome = insertUniqueRieItem(store, {
      categoryId: cat,
      subjectIndex:
        excludeSubjectKeys.size > 0
          ? (approvedInCat.length + 1) % 6
          : deterministicScore(`${seedKey}:${slotTag}:subj`) % 6,
      seedStart: deterministicScore(`${seedKey}:${slotTag}:seed`) % 997,
      ageComplexity: age,
      source: 'procedural-rie',
      requireApproval: false,
      reason: 'daily-auto-fill',
    });
    if (createdOutcome.record) {
      rolloverMetricsDates(store.metrics);
      store.metrics.generatedToday += 1;
      store.metrics.generatedThisMonth += 1;
      mutated = true;
      return createdOutcome.record;
    }

    for (const ageCandidate of rankedAges) {
      const fallbackPool = approvedInCat.filter(
        (i) => (i.ageComplexity || '5-6') === ageCandidate && !excludeIds.has(i.imageId)
      );
      if (fallbackPool.length > 0) {
        return fallbackPool[0];
      }
    }

    return approvedInCat[0];
  };

  const allCatIds = ALL_RIE_CATEGORIES.map((c) => c.id);
  const nonFavCats = allCatIds
    .filter((c) => !validFavs.includes(c))
    .sort(
      (a, b) =>
        deterministicScore(`${seedKey}:catOrder:${a}`) -
        deterministicScore(`${seedKey}:catOrder:${b}`)
    );
  const favSortedAll = [...allCatIds].sort(
    (a, b) =>
      deterministicScore(`${seedKey}:catOrder:${a}`) -
      deterministicScore(`${seedKey}:catOrder:${b}`)
  );

  const plannedCategories: RieCategoryId[] = [];
  if (validFavs.length === 2) {
    plannedCategories.push(validFavs[0], validFavs[1]);
  } else if (validFavs.length === 1) {
    plannedCategories.push(validFavs[0], validFavs[0]);
  }
  const remainderPool = validFavs.length > 0 ? nonFavCats : favSortedAll;
  for (let i = 0; plannedCategories.length < targetCount; i++) {
    plannedCategories.push(remainderPool[i % remainderPool.length]);
  }

  const pickedRecords: LibraryIllustrationRecord[] = [];
  const usedSubjectsByCategory = new Map<RieCategoryId, Set<string>>();
  const nowIso = new Date().toISOString();

  for (let idx = 0; idx < targetCount; idx++) {
    const cat = plannedCategories[idx];
    const subjectSet = usedSubjectsByCategory.get(cat) || new Set<string>();
    const pick = pickOrCreateForCategory(cat, `slot${idx + 1}`, subjectSet);
    excludeIds.add(pick.imageId);
    subjectSet.add(pick.subjectKey);
    usedSubjectsByCategory.set(cat, subjectSet);
    pick.assignedCount += 1;
    pick.lastAssignedAt = nowIso;
    mutated = true;
    pickedRecords.push(pick);
  }

  if (mutated) {
    await backend.writeLibraryData(store);
  }

  return {
    items: pickedRecords.map((pick) => ({
      imageId: pick.imageId,
      categoryId: pick.mainCategory,
      variantSeed: pick.variantSeed,
    })),
    resolvedIllustrations: pickedRecords.map((pick) => toDeliveredRie(pick)),
  };
}

export async function resolveStoredOrEngineIllustrationAsync(
  backend: LibraryStorageBackend,
  categoryId: RieCategoryId,
  imageId: string,
  variantSeed = 0,
  ageComplexity?: AgeComplexityLevel
): Promise<RieIllustration | null> {
  const store = await backend.readLibraryData();
  const match = store.items.find(
    (i) => i.imageId === imageId && i.approvalStatus === 'approved'
  );
  if (match) {
    return toDeliveredRie(match);
  }
  return resolveIllustration(categoryId, imageId, variantSeed, ageComplexity);
}

export async function getLibraryCategoryItemsAsync(
  backend: LibraryStorageBackend,
  categoryId: RieCategoryId,
  opts: { ageComplexity?: AgeComplexityLevel; avoidIds?: string[]; seed?: number } = {}
): Promise<RieIllustration[]> {
  const store = await backend.readLibraryData();
  if (store.items.length < ALL_RIE_CATEGORIES.length * 3) {
    if (seedBaselineItemsOnStore(store)) {
      await backend.writeLibraryData(store);
    }
  }
  const age = opts.ageComplexity && isValidAgeComplexity(opts.ageComplexity) ? opts.ageComplexity : '5-6';
  const rankedAges = rankAgesByDistance(age);
  const avoidSet = new Set(opts.avoidIds || []);

  let matchingApproved = store.items.filter(
    (i) =>
      i.mainCategory === categoryId &&
      i.approvalStatus === 'approved' &&
      (i.ageComplexity || '5-6') === age
  );

  const targetMinForAge = opts.seed && opts.seed > 0 ? Math.min(8, matchingApproved.length + 2) : 6;
  if (matchingApproved.length < targetMinForAge) {
    const toGenerate = Math.min(6, targetMinForAge - matchingApproved.length);
    for (let k = 0; k < toGenerate; k++) {
      const res = insertUniqueRieItem(store, {
        categoryId,
        subjectIndex: (matchingApproved.length + k) % 6,
        seedStart: ((opts.seed || 0) * 29 + matchingApproved.length * 17 + k * 41) % 997,
        ageComplexity: age,
        source: 'procedural-rie',
        requireApproval: false,
        reason: 'gallery-browse-fill',
      });
      if (res.record) {
        rolloverMetricsDates(store.metrics);
        store.metrics.generatedToday += 1;
        store.metrics.generatedThisMonth += 1;
      }
    }
    await backend.writeLibraryData(store);
    matchingApproved = store.items.filter(
      (i) =>
        i.mainCategory === categoryId &&
        i.approvalStatus === 'approved' &&
        (i.ageComplexity || '5-6') === age
    );
  }

  const candidatePool =
    matchingApproved.length > 0
      ? [...matchingApproved].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [
          ...store.items.filter(
            (i) => i.mainCategory === categoryId && i.approvalStatus === 'approved'
          ),
        ].sort((a, b) => {
          const rankA = rankedAges.indexOf(a.ageComplexity || '5-6');
          const rankB = rankedAges.indexOf(b.ageComplexity || '5-6');
          if (rankA !== rankB) return rankA - rankB;
          return b.createdAt.localeCompare(a.createdAt);
        });

  const unseen = candidatePool.filter((i) => !avoidSet.has(i.imageId));
  const seen = candidatePool.filter((i) => avoidSet.has(i.imageId));
  return [...unseen, ...seen].slice(0, 16).map(toDeliveredRie);
}

export async function navigateLibraryCategoryAsync(
  backend: LibraryStorageBackend,
  params: {
    categoryId: RieCategoryId;
    currentImageId: string;
    direction: 'next' | 'prev';
    ageComplexity?: AgeComplexityLevel;
    recentIds?: string[];
    seed?: number;
  }
): Promise<{ illustration: RieIllustration; index: number; total: number }> {
  const age =
    params.ageComplexity && isValidAgeComplexity(params.ageComplexity)
      ? params.ageComplexity
      : '5-6';
  const gallery = await getLibraryCategoryItemsAsync(backend, params.categoryId, {
    ageComplexity: age,
    seed: params.seed,
  });

  const recentSet = new Set(params.recentIds || []);
  const currentIdx = gallery.findIndex((g) => g.imageId === params.currentImageId);
  const baseIdx = currentIdx >= 0 ? currentIdx : 0;

  if (params.direction === 'next') {
    const unseenForward = gallery.find(
      (g) =>
        g.imageId !== params.currentImageId &&
        !recentSet.has(g.imageId) &&
        (g.ageComplexity || '5-6') === age
    );
    if (!unseenForward) {
      const batch = await generateBatchInLibraryAsync(backend, {
        categoryId: params.categoryId,
        count: 1,
        ageComplexity: age,
        source: 'procedural-rie',
        requireApproval: false,
        reason: 'next-on-demand',
      });
      if (batch.created.length > 0) {
        const fresh = toDeliveredRie(batch.created[0]);
        return { illustration: fresh, index: gallery.length, total: gallery.length + 1 };
      }
    }
  }

  let chosenIdx =
    params.direction === 'next'
      ? (baseIdx + 1) % gallery.length
      : (baseIdx - 1 + gallery.length) % gallery.length;

  for (let offset = 1; offset <= gallery.length; offset++) {
    const candidateIdx =
      params.direction === 'next'
        ? (baseIdx + offset) % gallery.length
        : (baseIdx - offset + gallery.length) % gallery.length;
    const candidate = gallery[candidateIdx];
    if (candidate.imageId !== params.currentImageId && !recentSet.has(candidate.imageId)) {
      chosenIdx = candidateIdx;
      break;
    }
  }

  return {
    illustration: gallery[chosenIdx],
    index: chosenIdx,
    total: gallery.length,
  };
}

export async function runBackgroundFactoryTickAsync(
  backend: LibraryStorageBackend,
  getPopularityWeights?: () => Promise<Map<RieCategoryId, number>> | Map<RieCategoryId, number>
): Promise<{ ran: boolean; generated: number; categoryId: RieCategoryId | null; note: string }> {
  const store = await backend.readLibraryData();
  if (store.factoryConfig.paused) {
    return { ran: false, generated: 0, categoryId: null, note: 'Factory is paused' };
  }
  if (store.items.length >= MAX_LIBRARY_ITEMS) {
    return { ran: false, generated: 0, categoryId: null, note: 'Max library storage cap reached' };
  }

  const weights = getPopularityWeights
    ? await getPopularityWeights()
    : new Map<RieCategoryId, number>();

  let bestCat: RieCategoryId | null = null;
  let bestScore = -1;
  let bestNeeded = 0;

  for (const cat of ALL_RIE_CATEGORIES) {
    const cfg = store.categorySettings[cat.id];
    if (!cfg || !cfg.enabled) continue;
    const approvedCount = store.items.filter(
      (i) => i.mainCategory === cat.id && i.approvalStatus === 'approved'
    ).length;
    if (approvedCount >= cfg.targetSize) continue;

    const deficit = cfg.targetSize - approvedCount;
    const pop = weights.get(cat.id) || 0;
    const score = deficit * 10 + pop * 4;
    if (score > bestScore) {
      bestScore = score;
      bestCat = cat.id;
      bestNeeded = deficit;
    }
  }

  if (!bestCat) {
    return {
      ran: false,
      generated: 0,
      categoryId: null,
      note: 'All enabled categories meet target sketch counts',
    };
  }

  const batchCount = Math.min(store.factoryConfig.maxPerTick, bestNeeded, 2);
  const outcome = await generateBatchInLibraryAsync(backend, {
    categoryId: bestCat,
    count: batchCount,
    source: 'procedural-rie',
    requireApproval: false,
    reason: 'background-factory',
  });

  return {
    ran: true,
    generated: outcome.created.length,
    categoryId: bestCat,
    note: `Background factory generated ${outcome.created.length} sketch(es) in ${bestCat}`,
  };
}

export async function maybeRunScheduledTopUpAsync(
  backend: LibraryStorageBackend,
  getPopularityWeights?: () => Promise<Map<RieCategoryId, number>> | Map<RieCategoryId, number>
): Promise<{ ran: boolean; reason: string }> {
  if (process.env.PIKKO_DISABLE_BG_FACTORY === '1') {
    return { ran: false, reason: 'disabled-by-env' };
  }
  const meta = await backend.getLibraryMeta();
  if (!meta || meta.factoryConfig.paused) {
    return { ran: false, reason: 'paused' };
  }
  const now = Date.now();
  if (meta.nextScheduledTopUpAt > now) {
    return { ran: false, reason: 'cooldown-active' };
  }
  await backend.setNextScheduledTopUpAt(now + POSTGRES_TOPUP_COOLDOWN_MS);
  const tick = await runBackgroundFactoryTickAsync(backend, getPopularityWeights);
  return { ran: tick.ran, reason: tick.note };
}

export async function startLibraryLifecycleAsync(
  backend: LibraryStorageBackend,
  dataDir: string,
  getPopularityWeights?: () => Promise<Map<RieCategoryId, number>> | Map<RieCategoryId, number>
): Promise<void> {
  if (process.env.PIKKO_DISABLE_BG_FACTORY === '1') {
    return;
  }
  if (activeFactoryTimer) {
    clearInterval(activeFactoryTimer);
    activeFactoryTimer = null;
  }

  await initializeAndSeedLibraryAsync(backend);

  if (backend.getMode() === 'postgres') {
    // Neon PostgreSQL Free scales to zero after 5 minutes of inactivity.
    // Avoid continuous background polling intervals; perform a bounded cooldown-gated top-up on wake instead.
    await maybeRunScheduledTopUpAsync(backend, getPopularityWeights);
    return;
  }

  const store = await backend.readLibraryData();
  const intervalMs = Math.max(30_000, store.factoryConfig.intervalSeconds * 1000);
  activeFactoryTimer = setInterval(() => {
    try {
      runBackgroundFactoryTick(dataDir, () => {
        const result = getPopularityWeights ? getPopularityWeights() : new Map<RieCategoryId, number>();
        return result instanceof Map ? result : new Map<RieCategoryId, number>();
      });
    } catch {
      // Keep background factory strictly non-fatal
    }
  }, intervalMs);

  if (typeof activeFactoryTimer.unref === 'function') {
    activeFactoryTimer.unref();
  }
}

export async function getAdminEngineStatusAsync(backend: LibraryStorageBackend) {
  const store = await backend.readLibraryData();
  rolloverMetricsDates(store.metrics);

  const approvedCount = store.items.filter((i) => i.approvalStatus === 'approved').length;
  const pendingCount = store.items.filter((i) => i.approvalStatus === 'pending').length;
  const rejectedCount = store.items.filter((i) => i.approvalStatus === 'rejected').length;

  const categories = ALL_RIE_CATEGORIES.map((cat) => {
    const catItems = store.items.filter((i) => i.mainCategory === cat.id);
    const approved = catItems.filter((i) => i.approvalStatus === 'approved').length;
    const pending = catItems.filter((i) => i.approvalStatus === 'pending').length;
    const rejected = catItems.filter((i) => i.approvalStatus === 'rejected').length;
    const settings = store.categorySettings[cat.id];
    const ageBreakdown: Record<AgeComplexityLevel, number> = {
      '3-4': 0,
      '5-6': 0,
      '7-8': 0,
      '9-10': 0,
      '11+': 0,
    };
    for (const item of catItems) {
      if (item.approvalStatus === 'approved') {
        const a = item.ageComplexity || '5-6';
        ageBreakdown[a] = (ageBreakdown[a] || 0) + 1;
      }
    }
    return {
      categoryId: cat.id,
      label: cat.label,
      enabled: settings.enabled,
      targetSize: settings.targetSize,
      approved,
      pending,
      rejected,
      understocked: settings.enabled && approved < settings.targetSize,
      ageBreakdown,
    };
  });

  const understockedCategories = categories.filter((c) => c.understocked).length;

  return {
    summary: {
      totalItems: store.items.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      activeCategories: categories.filter((c) => c.enabled).length,
      understockedCategories,
      maxLibraryItems: MAX_LIBRARY_ITEMS,
      factoryConfig: store.factoryConfig,
      metrics: store.metrics,
      bgDisabledByEnv: process.env.PIKKO_DISABLE_BG_FACTORY === '1',
      freeHostingNote:
        backend.getMode() === 'postgres'
          ? 'PostgreSQL mode uses wake-up & 6-hour cooldown top-ups plus manual #admin triggers so Neon Free can scale cleanly to zero during idle periods.'
          : 'Runs bounded in-process background batches while the app is awake. On free hosting plans that sleep during inactivity, scheduled ticks pause while sleeping and resume automatically on wake or manual admin trigger.',
    },
    categories,
    items: store.items.slice(0, 120),
  };
}

export async function updateAdminFactoryControlAsync(
  backend: LibraryStorageBackend,
  updates: {
    paused?: boolean;
    maxPerTick?: number;
    intervalSeconds?: number;
    categoryUpdates?: { categoryId: RieCategoryId; enabled?: boolean; targetSize?: number }[];
  }
) {
  const store = await backend.readLibraryData();
  if (typeof updates.paused === 'boolean') {
    store.factoryConfig.paused = updates.paused;
  }
  if (typeof updates.maxPerTick === 'number' && Number.isFinite(updates.maxPerTick)) {
    store.factoryConfig.maxPerTick = Math.max(1, Math.min(5, Math.floor(updates.maxPerTick)));
  }
  if (typeof updates.intervalSeconds === 'number' && Number.isFinite(updates.intervalSeconds)) {
    store.factoryConfig.intervalSeconds = Math.max(
      30,
      Math.min(3600, Math.floor(updates.intervalSeconds))
    );
  }
  if (Array.isArray(updates.categoryUpdates)) {
    for (const upd of updates.categoryUpdates) {
      if (!isValidRieCategory(upd.categoryId)) continue;
      const current = store.categorySettings[upd.categoryId];
      store.categorySettings[upd.categoryId] = {
        enabled: typeof upd.enabled === 'boolean' ? upd.enabled : current.enabled,
        targetSize:
          typeof upd.targetSize === 'number' && Number.isFinite(upd.targetSize)
            ? Math.max(3, Math.min(60, Math.floor(upd.targetSize)))
            : current.targetSize,
      };
    }
  }
  await backend.writeLibraryData(store);
  return getAdminEngineStatusAsync(backend);
}

export async function reviewAdminLibraryItemAsync(
  backend: LibraryStorageBackend,
  imageId: string,
  action: 'approve' | 'reject' | 'delete'
): Promise<{ ok: boolean; error?: string }> {
  const store = await backend.readLibraryData();
  const idx = store.items.findIndex((i) => i.imageId === imageId);
  if (idx === -1) {
    return { ok: false, error: 'Illustration not found in central library.' };
  }

  if (action === 'delete') {
    store.items.splice(idx, 1);
  } else {
    store.items[idx].approvalStatus = action === 'approve' ? 'approved' : 'rejected';
    store.items[idx].updatedAt = new Date().toISOString();
  }
  await backend.writeLibraryData(store);
  return { ok: true };
}

