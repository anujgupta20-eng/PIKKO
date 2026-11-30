import type { PikkoIconName } from '../components/icons/PikkoIcon';
import {
  ALL_RIE_CATEGORIES,
  composeRieVariation,
  getOutlineWidthForAge,
  resolveIllustration,
} from './rieEngine';
import type {
  AgeComplexityLevel,
  RieCategoryId,
  RieIllustration,
} from './rieEngine';

export type PlaygroundCategoryId = RieCategoryId;

export interface IllustrationMetadata extends RieIllustration {
  thumbnailIcon: PikkoIconName;
}

export const CATEGORY_LIST: { id: PlaygroundCategoryId; label: string; icon: PikkoIconName }[] =
  ALL_RIE_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    icon: c.id as PikkoIconName,
  }));

export const LIBRARY_VALIDATION: { valid: boolean; errors: string[] } = {
  valid: true,
  errors: [],
};

const dynamicIllustrationCache = new Map<string, IllustrationMetadata>();

export function toIllustrationMetadata(
  ill: Omit<RieIllustration, 'ageComplexity' | 'recommendedOutlineWidth' | 'source'> & {
    ageComplexity?: AgeComplexityLevel;
    recommendedOutlineWidth?: number;
    source?: 'original-svg' | 'procedural-rie' | 'ai-assisted';
  }
): IllustrationMetadata {
  const ageComplexity = ill.ageComplexity || '5-6';
  return {
    ...ill,
    ageComplexity,
    recommendedOutlineWidth: ill.recommendedOutlineWidth ?? getOutlineWidthForAge(ageComplexity),
    source: ill.source || 'procedural-rie',
    thumbnailIcon: (ill.mainCategory as PikkoIconName) || 'dinosaurs',
  };
}

export function registerDynamicIllustrations(items: RieIllustration[]): void {
  for (const item of items) {
    if (!item || !item.imageId) continue;
    const meta = toIllustrationMetadata(item);
    dynamicIllustrationCache.set(`${item.imageId}:${item.variantSeed ?? 0}`, meta);
    dynamicIllustrationCache.set(item.imageId, meta);
  }
}

export function getIllustrationsForCategory(
  categoryId: PlaygroundCategoryId,
  seed = 0,
  ageComplexity: AgeComplexityLevel = '5-6'
): IllustrationMetadata[] {
  const results: IllustrationMetadata[] = [];
  for (let idx = 0; idx < 4; idx++) {
    const composed = composeRieVariation({
      categoryId,
      subjectIndex: idx,
      variantSeed: Math.max(0, seed + idx * 3),
      ageComplexity,
    });
    results.push(toIllustrationMetadata(composed));
  }
  return results;
}

export function resolveIllustrationMetadata(
  categoryId: PlaygroundCategoryId,
  imageId: string,
  variantSeed = 0,
  ageComplexity: AgeComplexityLevel = '5-6'
): IllustrationMetadata {
  const keyWithSeed = `${imageId}:${variantSeed}`;
  const cachedWithSeed = dynamicIllustrationCache.get(keyWithSeed);
  if (cachedWithSeed) {
    return cachedWithSeed;
  }
  const cachedById = dynamicIllustrationCache.get(imageId);
  if (cachedById && (cachedById.variantSeed ?? 0) === (variantSeed ?? 0)) {
    return cachedById;
  }

  const resolved = resolveIllustration(categoryId, imageId, variantSeed, ageComplexity);
  if (resolved) {
    return toIllustrationMetadata(resolved);
  }
  return getIllustrationsForCategory(categoryId, variantSeed, ageComplexity)[0];
}
