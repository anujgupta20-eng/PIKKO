import type { RieIllustration } from './rieEngine.ts';

const BLOCKED_TERMS = [
  'blood',
  'gore',
  'kill',
  'murder',
  'weapon',
  'gun',
  'rifle',
  'knife',
  'sword',
  'bomb',
  'explod',
  'horror',
  'demon',
  'zombie',
  'scary',
  'nightmare',
  'nude',
  'naked',
  'nsfw',
  'adult',
  'sex',
  'alcohol',
  'beer',
  'wine',
  'cigarette',
  'smoke',
  'drug',
  'casino',
  'gamble',
  'hate',
  'racist',
  'bully',
  '<script',
  'javascript:',
  'http://',
  'https://',
];

export function validatePromptSafety(prompt?: string): { safe: boolean; reason?: string } {
  if (!prompt || !prompt.trim()) {
    return { safe: true };
  }
  const normalized = prompt.trim().toLowerCase();
  if (normalized.length > 160) {
    return {
      safe: false,
      reason: 'Please keep your theme idea short and cheerful (160 characters max).',
    };
  }
  for (const term of BLOCKED_TERMS) {
    if (normalized.includes(term)) {
      return {
        safe: false,
        reason: 'Let us pick a gentle, kid-friendly theme such as animals, space, or gardens.',
      };
    }
  }
  return { safe: true };
}

export function validateIllustrationSafety(
  illustration: RieIllustration
): { safe: boolean; reason?: string } {
  if (!illustration || !Array.isArray(illustration.regions) || illustration.regions.length < 2) {
    return {
      safe: false,
      reason: 'Illustration is missing valid closed colouring shapes.',
    };
  }

  const textParts = [
    illustration.imageName,
    illustration.actionDescription,
    illustration.subcategory,
    ...(illustration.tags || []),
    ...illustration.regions.map((r) => `${r.id} ${r.label}`),
  ]
    .join(' ')
    .toLowerCase();

  for (const term of BLOCKED_TERMS) {
    if (textParts.includes(term)) {
      return {
        safe: false,
        reason: 'Illustration metadata failed child safety filter.',
      };
    }
  }

  for (const region of illustration.regions) {
    if (typeof region.d !== 'string' || !region.d.trim()) {
      return { safe: false, reason: 'Empty SVG path region rejected.' };
    }
    const lowerD = region.d.toLowerCase();
    if (lowerD.includes('<') || lowerD.includes('script') || lowerD.includes('javascript:')) {
      return { safe: false, reason: 'Unsafe SVG geometry rejected.' };
    }
  }

  return { safe: true };
}
