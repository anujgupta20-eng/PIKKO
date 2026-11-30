import type { PikkoScenePose } from '../components/PikkoMascotSvg';
import type { PikkoIconName } from '../components/icons/PikkoIcon';

export type PikkoPage =
  | 'home'
  | 'pico-play'
  | 'dashboard'
  | 'playground'
  | 'books'
  | 'how-it-works'
  | 'pricing'
  | 'safety'
  | 'shop'
  | 'account'
  | 'login'
  | 'register';

export interface PricingPlan {
  id: 'free' | 'basic' | 'creative-plus';
  name: string;
  price: string;
  period: string;
  summary: string;
  features: string[];
  ctaLabel: string;
  accentBg: string;
  restrictionNote?: string;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free Soft Launch',
    price: '$0',
    period: '/month',
    summary:
      'Start colouring today with 5 fresh daily pictures, saved child artwork, crisp at-home printing, and a 6-digit Parent PIN.',
    features: [
      '5 daily allocated colouring pictures',
      'Saved child artwork gallery & Parent Studio',
      'Printable outlines with discreet PIKKO footer mark',
      '1 registered My PIKKO device shortcut',
      'Ad-free workspace with 6-digit Parent PIN',
    ],
    ctaLabel: 'Create Free Account',
    accentBg: 'bg-amber-50',
    restrictionNote: 'Available immediately with no payment card required.',
  },
  {
    id: 'basic',
    name: 'Standard Family',
    price: '$7.99',
    period: '/month',
    summary: 'Full 14-category colouring library access for growing families.',
    features: [
      'Unlimited access to all 14 colouring categories',
      'Up to 2 registered My PIKKO family devices',
      'Watermark-free home printing & colouring books',
    ],
    ctaLabel: 'Coming Soon',
    accentBg: 'bg-sky-50',
    restrictionNote: 'Planned future release — disabled during Soft Launch.',
  },
  {
    id: 'creative-plus',
    name: 'Creative Plus',
    price: '$10.99',
    period: '/month',
    summary: 'Full library plus 60 AI-assisted custom colouring credits each month.',
    features: [
      'Everything in Standard Family',
      '60 monthly AI-assisted custom scene & book credits',
      'Up to 3 registered My PIKKO family devices',
    ],
    ctaLabel: 'Coming Soon',
    accentBg: 'bg-purple-50',
    restrictionNote: 'Planned future release — disabled during Soft Launch.',
  },
];

export type MascotPose = PikkoScenePose;

export interface MerchProduct {
  id: string;
  name: string;
  category: 'Apparel' | 'Drinkware & Bags' | 'Stationery';
  price: number;
  description: string;
  icon: PikkoIconName;
  defaultPose: MascotPose;
  sizes: string[];
  colors: { name: string; hex: string }[];
}

export const MERCH_PRODUCTS: MerchProduct[] = [
  {
    id: 'pikko-studio-tee',
    name: 'PIKKO Artist Studio Tee',
    category: 'Apparel',
    price: 22,
    description: 'Soft combed-cotton tee featuring your child’s favourite PIKKO character.',
    icon: 'tshirt',
    defaultPose: 'smiling',
    sizes: ['4–5Y', '6–7Y', '8–9Y', '10–12Y'],
    colors: [
      { name: 'Cloud White', hex: '#FFFFFF' },
      { name: 'Sky Blue', hex: '#BAE6FD' },
      { name: 'Sunny Yellow', hex: '#FDE68A' },
    ],
  },
  {
    id: 'pikko-art-tote',
    name: 'Crayon Carry Canvas Backpack',
    category: 'Drinkware & Bags',
    price: 18,
    description: 'Durable organic cotton carry bag sized for sketchbooks, crayons, and library visits.',
    icon: 'backpack',
    defaultPose: 'jumping',
    sizes: ['One Size'],
    colors: [
      { name: 'Natural Cream', hex: '#FEF3C7' },
      { name: 'Mint Teal', hex: '#CCFBF1' },
    ],
  },
  {
    id: 'pikko-sketchbook',
    name: 'Thick-Page Colouring Pad',
    category: 'Stationery',
    price: 14,
    description: 'Heavyweight 160gsm sketchbook made for markers, crayons, and watercolour pencils.',
    icon: 'notebook',
    defaultPose: 'painting',
    sizes: ['A4', 'Letter'],
    colors: [
      { name: 'Rainbow Purple', hex: '#E9D5FF' },
      { name: 'Berry Coral', hex: '#FECDD3' },
    ],
  },
];
