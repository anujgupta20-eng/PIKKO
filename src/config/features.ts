export type FeatureStatus = 'ready' | 'hidden' | 'internal-testing';

export type FeatureKey =
  | 'playground'
  | 'howItWorks'
  | 'pricingPreview'
  | 'parentChildAccounts'
  | 'bookCreator'
  | 'marketplace'
  | 'aiGeneration'
  | 'paymentsCheckout';

export interface FeatureDefinition {
  key: FeatureKey;
  label: string;
  status: FeatureStatus;
  description: string;
}

/**
 * Central PIKKO Feature Availability Config.
 * Keep unfinished modules preserved in codebase while hiding them cleanly
 * from public visitors and ordinary users during the Free Soft Launch.
 */
export const PIKKO_FEATURES: Record<FeatureKey, FeatureDefinition> = {
  playground: {
    key: 'playground',
    label: 'Colouring Playground',
    status: 'ready',
    description: 'Interactive crayon, brush, bucket, eraser, undo/redo, save, PNG export & print.',
  },
  howItWorks: {
    key: 'howItWorks',
    label: 'How PIKKO Works',
    status: 'ready',
    description: 'Simple step-by-step overview and child safety commitments for parents.',
  },
  pricingPreview: {
    key: 'pricingPreview',
    label: 'Plans & Free Soft Launch Overview',
    status: 'ready',
    description: 'Free ($0) is live today; paid tiers shown transparently as Coming Soon previews.',
  },
  parentChildAccounts: {
    key: 'parentChildAccounts',
    label: 'Parent & Child Accounts',
    status: 'ready',
    description: 'Parent registration, 6-digit Parent PIN protection, child gallery, and safe family sharing.',
  },
  bookCreator: {
    key: 'bookCreator',
    label: 'Colouring Book Studio',
    status: 'hidden',
    description: 'Book creator remains preserved in codebase and hidden until final book export launch.',
  },
  marketplace: {
    key: 'marketplace',
    label: 'Merchandise Marketplace',
    status: 'hidden',
    description: 'Print-to-products & merchandise shop preserved in codebase and hidden for soft launch.',
  },
  aiGeneration: {
    key: 'aiGeneration',
    label: 'AI-Assisted Scene Generation',
    status: 'internal-testing',
    description: 'Hidden from public; unlocked only when Admin sets a designated test account to Creative Plus.',
  },
  paymentsCheckout: {
    key: 'paymentsCheckout',
    label: 'Paid Checkout & Subscriptions',
    status: 'hidden',
    description: 'Live billing disabled during Free Soft Launch.',
  },
};

export const SOFT_LAUNCH_ACTIVE = PIKKO_FEATURES.paymentsCheckout.status !== 'ready';

export function isFeatureVisible(
  key: FeatureKey,
  parentContext?: {
    isTestAccount?: boolean;
    subscriptionPlan?: 'free' | 'basic' | 'creative-plus';
    canSwitchTiersWithoutPayment?: boolean;
  } | null
): boolean {
  const def = PIKKO_FEATURES[key];
  if (!def) return false;
  if (def.status === 'ready') return true;
  if (def.status === 'internal-testing') {
    if (key === 'aiGeneration') {
      return Boolean(
        parentContext?.subscriptionPlan === 'creative-plus' || parentContext?.isTestAccount
      );
    }
    return Boolean(parentContext?.isTestAccount);
  }
  return false;
}
