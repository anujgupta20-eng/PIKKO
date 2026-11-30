export type AgeComplexityLevel = '3-4' | '5-6' | '7-8' | '9-10' | '11+';

export type RieCategoryId =
  | 'dinosaurs'
  | 'people'
  | 'buildings'
  | 'toys'
  | 'school'
  | 'fantasy'
  | 'space'
  | 'vehicles'
  | 'flowers'
  | 'vegetables'
  | 'fruits'
  | 'fish'
  | 'birds'
  | 'animals';

export interface DailyAllocationItem {
  imageId: string;
  categoryId: RieCategoryId;
  variantSeed: number;
}

export interface RieRegion {
  id: string;
  label: string;
  d: string;
}

export type RieDetail =
  | { type: 'circle'; cx: number; cy: number; r: number; fill?: string; strokeWidth?: number }
  | {
      type: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill?: string;
      strokeWidth?: number;
    }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; strokeWidth?: number }
  | { type: 'path'; d: string; strokeWidth?: number };

export interface RieIllustration {
  imageId: string;
  subjectKey: string;
  variantSeed: number;
  fingerprint: string;
  imageName: string;
  mainCategory: RieCategoryId;
  categoryLabel: string;
  subcategory: string;
  tags: string[];
  imageLocation: string;
  approvalStatus: 'approved' | 'pending' | 'rejected';
  actionDescription: string;
  ageComplexity: AgeComplexityLevel;
  recommendedOutlineWidth: number;
  source: 'original-svg' | 'procedural-rie' | 'ai-assisted';
  regions: RieRegion[];
  details: RieDetail[];
}

export const ALL_RIE_CATEGORIES: { id: RieCategoryId; label: string; icon: string }[] = [
  { id: 'dinosaurs', label: 'Dinosaurs', icon: 'dinosaurs' },
  { id: 'animals', label: 'Animals', icon: 'animals' },
  { id: 'space', label: 'Space', icon: 'space' },
  { id: 'fantasy', label: 'Fantasy', icon: 'fantasy' },
  { id: 'vehicles', label: 'Vehicles', icon: 'vehicles' },
  { id: 'fish', label: 'Fish & Sea', icon: 'fish' },
  { id: 'birds', label: 'Birds', icon: 'birds' },
  { id: 'flowers', label: 'Flowers', icon: 'flowers' },
  { id: 'fruits', label: 'Fruits', icon: 'fruits' },
  { id: 'vegetables', label: 'Vegetables', icon: 'vegetables' },
  { id: 'buildings', label: 'Buildings', icon: 'buildings' },
  { id: 'toys', label: 'Toys', icon: 'toys' },
  { id: 'school', label: 'School', icon: 'school' },
  { id: 'people', label: 'People', icon: 'people' },
];

export const AGE_COMPLEXITY_LEVELS: {
  id: AgeComplexityLevel;
  label: string;
  shortDesc: string;
}[] = [
  { id: '3-4', label: 'Ages 3–4 (Toddler)', shortDesc: 'Extra-bold lines & large simple shapes' },
  { id: '5-6', label: 'Ages 5–6 (Early)', shortDesc: 'Clear friendly outlines & playful scenes' },
  { id: '7-8', label: 'Ages 7–8 (Growing)', shortDesc: 'Balanced shapes with cheerful background props' },
  { id: '9-10', label: 'Ages 9–10 (Detail)', shortDesc: 'Crisp lines & richer layered scenes' },
  { id: '11+', label: 'Ages 11+ (Studio)', shortDesc: 'Fine studio outlines & full scene detail' },
];

export function getCategoryLabel(categoryId: RieCategoryId): string {
  return ALL_RIE_CATEGORIES.find((c) => c.id === categoryId)?.label || 'Colouring';
}

export function isValidAgeComplexity(value: unknown): value is AgeComplexityLevel {
  return value === '3-4' || value === '5-6' || value === '7-8' || value === '9-10' || value === '11+';
}

export function isValidRieCategory(value: unknown): value is RieCategoryId {
  return typeof value === 'string' && ALL_RIE_CATEGORIES.some((c) => c.id === value);
}

export function getOutlineWidthForAge(ageComplexity: AgeComplexityLevel): number {
  switch (ageComplexity) {
    case '3-4':
      return 6;
    case '5-6':
      return 5;
    case '7-8':
      return 4.5;
    case '9-10':
      return 3.8;
    case '11+':
      return 3.4;
  }
}

interface SubjectBlueprint {
  subjectKey: string;
  title: string;
  subcategory: string;
  action: string;
  tags: string[];
  kind: 'dino-long' | 'dino-plated' | 'dino-horned' | 'character' | 'building' | 'vehicle' | 'rocket' | 'plant' | 'fruit' | 'fish' | 'bird' | 'animal' | 'toy' | 'fantasy';
}

const SUBJECT_BLUEPRINTS: Record<RieCategoryId, SubjectBlueprint[]> = {
  dinosaurs: [
    {
      subjectKey: 'bronto',
      title: 'Gentle Long-Neck Bronto',
      subcategory: 'Tall Sauropod',
      action: 'Reaching high to nibble sunlit treetop leaves with a big smile',
      tags: ['dinosaur', 'brontosaurus', 'longneck'],
      kind: 'dino-long',
    },
    {
      subjectKey: 'stego',
      title: 'Happy Stegosaurus',
      subcategory: 'Armoured Dinosaur',
      action: 'Strolling across a sunny fern meadow showing off tall back plates',
      tags: ['dinosaur', 'stegosaurus', 'plates'],
      kind: 'dino-plated',
    },
    {
      subjectKey: 'triceratops',
      title: 'Friendly Triceratops',
      subcategory: 'Three-Horned Dino',
      action: 'Trotting cheerfully with a wide scalloped frill and three smooth horns',
      tags: ['dinosaur', 'triceratops', 'horns'],
      kind: 'dino-horned',
    },
  ],
  animals: [
    {
      subjectKey: 'elephant',
      title: 'Playful Baby Elephant',
      subcategory: 'Savannah Friends',
      action: 'Splashing happily with a curved trunk and flapping big ears',
      tags: ['elephant', 'animals', 'safari'],
      kind: 'animal',
    },
    {
      subjectKey: 'kitten',
      title: 'Curious Striped Kitten',
      subcategory: 'Cozy Pets',
      action: 'Purring gently in the garden waiting for bright crayon stripes',
      tags: ['kitten', 'cat', 'pets'],
      kind: 'animal',
    },
    {
      subjectKey: 'puppy',
      title: 'Bouncy Garden Puppy',
      subcategory: 'Cozy Pets',
      action: 'Wagging a happy tail and ready to play fetch outdoors',
      tags: ['puppy', 'dog', 'pets'],
      kind: 'animal',
    },
  ],
  space: [
    {
      subjectKey: 'star-rocket',
      title: 'Moonbeam Star Rocket',
      subcategory: 'Space Explorer',
      action: 'Blasting past twinkling stars and smiling ringed planets',
      tags: ['rocket', 'space', 'stars'],
      kind: 'rocket',
    },
    {
      subjectKey: 'astronaut',
      title: 'Smiling Moon Astronaut',
      subcategory: 'Orbit Adventure',
      action: 'Floating weightlessly above craters with a friendly wave',
      tags: ['astronaut', 'moon', 'space'],
      kind: 'character',
    },
    {
      subjectKey: 'space-rover',
      title: 'Planet Explorer Rover',
      subcategory: 'Moon Mission',
      action: 'Rolling smoothly across dusty craters gathering sparkling moon rocks',
      tags: ['rover', 'planet', 'space'],
      kind: 'vehicle',
    },
  ],
  fantasy: [
    {
      subjectKey: 'unicorn',
      title: 'Starlight Meadow Unicorn',
      subcategory: 'Magical Tales',
      action: 'Prancing gently beneath drifting clouds with a spiralled horn',
      tags: ['unicorn', 'magic', 'fantasy'],
      kind: 'fantasy',
    },
    {
      subjectKey: 'cloud-dragon',
      title: 'Friendly Cloud Dragon',
      subcategory: 'Storybook Skies',
      action: 'Gliding softly through puffball clouds with wide scalloped wings',
      tags: ['dragon', 'clouds', 'fantasy'],
      kind: 'fantasy',
    },
    {
      subjectKey: 'fairy-house',
      title: 'Woodland Fairy Cottage',
      subcategory: 'Enchanted Woods',
      action: 'Glowing warmly inside a giant crooked garden mushroom home',
      tags: ['fairy', 'cottage', 'magic'],
      kind: 'building',
    },
  ],
  vehicles: [
    {
      subjectKey: 'train',
      title: 'Choo-Choo Express Train',
      subcategory: 'Railway Tracks',
      action: 'Chugging steadily along countryside hills puffing round steam clouds',
      tags: ['train', 'locomotive', 'vehicles'],
      kind: 'vehicle',
    },
    {
      subjectKey: 'firetruck',
      title: 'Helpful Fire Engine',
      subcategory: 'Town Helpers',
      action: 'Rolling down Main Street with an extendable ladder and ringing bell',
      tags: ['firetruck', 'truck', 'vehicles'],
      kind: 'vehicle',
    },
    {
      subjectKey: 'road-car',
      title: 'Sunny Picnic Beetle Car',
      subcategory: 'Road Trip',
      action: 'Cruising along a winding country lane toward the park',
      tags: ['car', 'roadtrip', 'vehicles'],
      kind: 'vehicle',
    },
  ],
  fish: [
    {
      subjectKey: 'reef-fish',
      title: 'Coral Reef Angelfish',
      subcategory: 'Ocean Wonders',
      action: 'Swimming gracefully around tall sea plants blowing round bubbles',
      tags: ['fish', 'reef', 'ocean'],
      kind: 'fish',
    },
    {
      subjectKey: 'dolphin',
      title: 'Leaping Ocean Dolphin',
      subcategory: 'Sea Friends',
      action: 'Arcing joyfully above gentle ocean waves under a bright sky',
      tags: ['dolphin', 'waves', 'sea'],
      kind: 'fish',
    },
    {
      subjectKey: 'turtle',
      title: 'Calm Sea Turtle',
      subcategory: 'Ocean Wonders',
      action: 'Gliding smoothly past sandy seashells and bobbing kelp leaves',
      tags: ['turtle', 'sea', 'shell'],
      kind: 'fish',
    },
  ],
  birds: [
    {
      subjectKey: 'parrot',
      title: 'Tropical Rainbow Parrot',
      subcategory: 'Rainforest Canopy',
      action: 'Perched proudly on a leafy branch calling out to jungle friends',
      tags: ['parrot', 'bird', 'tropical'],
      kind: 'bird',
    },
    {
      subjectKey: 'owl',
      title: 'Wise Storybook Owl',
      subcategory: 'Woodland Night',
      action: 'Sitting cozily on an oak branch with wide round eyes',
      tags: ['owl', 'bird', 'woodland'],
      kind: 'bird',
    },
    {
      subjectKey: 'penguin',
      title: 'Waddling Snow Penguin',
      subcategory: 'Polar Ice',
      action: 'Sliding happily across snowy hills wearing a warm winter scarf',
      tags: ['penguin', 'bird', 'snow'],
      kind: 'bird',
    },
  ],
  flowers: [
    {
      subjectKey: 'sunflower',
      title: 'Giant Smiling Sunflower',
      subcategory: 'Sunny Meadow',
      action: 'Turning broad golden petals upward toward the warm morning sky',
      tags: ['sunflower', 'flower', 'garden'],
      kind: 'plant',
    },
    {
      subjectKey: 'daisy-butterfly',
      title: 'Garden Daisy & Butterfly',
      subcategory: 'Spring Meadow',
      action: 'Swaying softly while a friendly butterfly rests beside the petals',
      tags: ['daisy', 'butterfly', 'flower'],
      kind: 'plant',
    },
    {
      subjectKey: 'rose',
      title: 'Swirling Garden Rose',
      subcategory: 'Botanical Bloom',
      action: 'Opening layered petals above broad scalloped garden leaves',
      tags: ['rose', 'flower', 'garden'],
      kind: 'plant',
    },
  ],
  fruits: [
    {
      subjectKey: 'watermelon',
      title: 'Juicy Picnic Watermelon',
      subcategory: 'Summer Fruit',
      action: 'Sitting on a sunny picnic blanket ready for bright red and green shades',
      tags: ['watermelon', 'fruit', 'picnic'],
      kind: 'fruit',
    },
    {
      subjectKey: 'pineapple',
      title: 'Crowned Sweet Pineapple',
      subcategory: 'Tropical Basket',
      action: 'Standing tall with leafy green plumes and diamond patterns',
      tags: ['pineapple', 'fruit', 'tropical'],
      kind: 'fruit',
    },
    {
      subjectKey: 'picnic-fruits',
      title: 'Orchard Fruit Basket',
      subcategory: 'Harvest Bowl',
      action: 'Brimming with crisp apples, oranges, and plump orchard pears',
      tags: ['fruits', 'apples', 'basket'],
      kind: 'fruit',
    },
  ],
  vegetables: [
    {
      subjectKey: 'pumpkin',
      title: 'Round Harvest Pumpkin',
      subcategory: 'Autumn Patch',
      action: 'Resting among curly green vines in a sunlit kitchen garden',
      tags: ['pumpkin', 'vegetable', 'harvest'],
      kind: 'fruit',
    },
    {
      subjectKey: 'sweetcorn',
      title: 'Sunny Garden Sweetcorn',
      subcategory: 'Farm Row',
      action: 'Peeking out from leafy green husks ready for golden kernels',
      tags: ['corn', 'vegetable', 'farm'],
      kind: 'plant',
    },
    {
      subjectKey: 'veggie-patch',
      title: 'Crunchy Carrot & Tomato Patch',
      subcategory: 'Kitchen Garden',
      action: 'Growing side by side in rich dark garden soil under warm sunbeams',
      tags: ['carrots', 'tomatoes', 'garden'],
      kind: 'plant',
    },
  ],
  buildings: [
    {
      subjectKey: 'cottage',
      title: 'Storybook Country Cottage',
      subcategory: 'Village Homes',
      action: 'Welcoming visitors with a rounded wooden door and curly chimney smoke',
      tags: ['cottage', 'house', 'buildings'],
      kind: 'building',
    },
    {
      subjectKey: 'castle',
      title: 'Tall Turret Castle',
      subcategory: 'Kingdom Towers',
      action: 'Standing proudly on a grassy hill flying cheerful pennant flags',
      tags: ['castle', 'towers', 'buildings'],
      kind: 'building',
    },
    {
      subjectKey: 'windmill',
      title: 'Breezy Hilltop Windmill',
      subcategory: 'Countryside',
      action: 'Spinning wide wooden sails gently above a meadow path',
      tags: ['windmill', 'hill', 'buildings'],
      kind: 'building',
    },
  ],
  toys: [
    {
      subjectKey: 'teddy-blocks',
      title: 'Teddy Bear & Alphabet Blocks',
      subcategory: 'Playroom Shelf',
      action: 'Sitting happily beside stacked wooden toy blocks on the rug',
      tags: ['teddy', 'blocks', 'toys'],
      kind: 'toy',
    },
    {
      subjectKey: 'rocking-horse',
      title: 'Painted Rocking Horse',
      subcategory: 'Nursery Classics',
      action: 'Rocking back and forth smoothly across the sunny playroom floor',
      tags: ['horse', 'toy', 'playroom'],
      kind: 'toy',
    },
    {
      subjectKey: 'toy-train',
      title: 'Wooden Pull-Along Train',
      subcategory: 'Playroom Tracks',
      action: 'Rolling smoothly across a cosy nursery rug pulling bright toy cars',
      tags: ['toy', 'train', 'blocks'],
      kind: 'toy',
    },
  ],
  school: [
    {
      subjectKey: 'school-bus',
      title: 'Cheerful Morning School Bus',
      subcategory: 'School Days',
      action: 'Cruising past leafy trees ready to pick up smiling classmates',
      tags: ['bus', 'school', 'learning'],
      kind: 'vehicle',
    },
    {
      subjectKey: 'art-easel',
      title: 'Classroom Paint Easel',
      subcategory: 'Art Corner',
      action: 'Holding a big fresh canvas next to jars of bright paintbrushes',
      tags: ['easel', 'paint', 'school'],
      kind: 'toy',
    },
    {
      subjectKey: 'backpack-pencil',
      title: 'Ready-to-Learn Backpack',
      subcategory: 'Desk Supplies',
      action: 'Packed neatly with friendly pencils, notebooks, and a ruler',
      tags: ['backpack', 'pencil', 'school'],
      kind: 'toy',
    },
  ],
  people: [
    {
      subjectKey: 'baker-kid',
      title: 'Little Pastry Chef',
      subcategory: 'Creative Helpers',
      action: 'Wearing a puffy chef hat while icing a cheerful birthday cupcake',
      tags: ['baker', 'chef', 'people'],
      kind: 'character',
    },
    {
      subjectKey: 'painter-kid',
      title: 'Young Studio Artist',
      subcategory: 'Creative Helpers',
      action: 'Holding a round paint palette and swirling bright rainbow colours',
      tags: ['artist', 'painter', 'people'],
      kind: 'character',
    },
    {
      subjectKey: 'astronaut-kid',
      title: 'Junior Space Explorer',
      subcategory: 'Dream Big',
      action: 'Holding a miniature rocket model while dreaming of distant stars',
      tags: ['kid', 'explorer', 'people'],
      kind: 'character',
    },
  ],
};

function circlePath(cx: number, cy: number, r: number): string {
  return `M ${(cx - r).toFixed(1)} ${cy.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(cx + r).toFixed(1)} ${cy.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(cx - r).toFixed(1)} ${cy.toFixed(1)} Z`;
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(cx + rx).toFixed(1)} ${cy.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(cx - rx).toFixed(1)} ${cy.toFixed(1)} Z`;
}

function rectPath(x: number, y: number, w: number, h: number): string {
  return `M ${x.toFixed(1)} ${y.toFixed(1)} H ${(x + w).toFixed(1)} V ${(y + h).toFixed(1)} H ${x.toFixed(1)} Z`;
}

const PROPS = ['flowerpot', 'ball', 'kite', 'toadstool', 'giftbox', 'star'] as const;

function buildSceneRegions(
  blueprint: SubjectBlueprint,
  categoryId: RieCategoryId,
  seed: number,
  ageComplexity: AgeComplexityLevel
): { regions: RieRegion[]; details: RieDetail[]; propLabel: string; propKey: string } {
  const propKey = PROPS[seed % PROPS.length];
  const shiftX = ((seed % 7) - 3) * 5;
  const shiftY = ((Math.floor(seed / 7) % 5) - 2) * 3;
  const scale = 0.94 + ((seed % 5) * 0.03);
  const propLabels: Record<(typeof PROPS)[number], string> = {
    flowerpot: 'by a Blooming Flower Pot',
    ball: 'with a Striped Garden Ball',
    kite: 'under a Flying Paper Kite',
    toadstool: 'beside a Cozy Toadstool',
    giftbox: 'next to a Ribboned Surprise Box',
    star: 'beneath a Bright Lucky Star',
  };

  const skyD = 'M 0 0 H 640 V 320 H 0 Z';
  const groundOffset = 286 + (seed % 5) * 3;
  const groundD = `M 0 ${groundOffset} Q 160 ${groundOffset - 22} 320 ${groundOffset} T 640 ${groundOffset - 4} L 640 400 L 0 400 Z`;

  const sunX = 534 - (seed % 4) * 18;
  const sunY = 58 + (seed % 3) * 6;
  const cloudX = 52 + (seed % 5) * 14;
  const cloudY = 82 + (seed % 3) * 6;

  const regions: RieRegion[] = [
    { id: 'sky', label: categoryId === 'space' ? 'Deep Space Sky' : 'Sky', d: skyD },
    { id: 'ground', label: categoryId === 'fish' ? 'Sandy Ocean Floor' : 'Ground', d: groundD },
    {
      id: 'bg-sun',
      label: categoryId === 'space' ? 'Ringed Planet' : 'Smiling Sun',
      d: circlePath(sunX, sunY, 32),
    },
    {
      id: 'bg-cloud',
      label: categoryId === 'space' ? 'Crescent Moon' : 'Fluffy Cloud',
      d:
        categoryId === 'space'
          ? circlePath(cloudX + 38, cloudY - 12, 26)
          : `M ${cloudX} ${cloudY} C ${cloudX - 10} ${cloudY - 26} ${cloudX + 22} ${cloudY - 42} ${cloudX + 44} ${cloudY - 28} C ${cloudX + 62} ${cloudY - 48} ${cloudX + 102} ${cloudY - 36} ${cloudX + 98} ${cloudY - 8} C ${cloudX + 116} ${cloudY - 2} ${cloudX + 110} ${cloudY + 24} ${cloudX + 84} ${cloudY + 24} H ${cloudX + 10} C ${cloudX - 12} ${cloudY + 24} ${cloudX - 16} ${cloudY + 6} ${cloudX} ${cloudY} Z`,
    },
  ];

  const details: RieDetail[] = [
    { type: 'circle', cx: sunX - 10, cy: sunY - 4, r: 3 },
    { type: 'circle', cx: sunX + 10, cy: sunY - 4, r: 3 },
    { type: 'path', d: `M ${sunX - 10} ${sunY + 8} Q ${sunX} ${sunY + 18} ${sunX + 10} ${sunY + 8}`, strokeWidth: 3 },
  ];

  // Prop region (varies geometry per variantSeed so geometryHash stays distinct)
  const px = 528 + ((seed % 3) - 1) * 14;
  const py = 266 + (seed % 2) * 8;
  if (propKey === 'flowerpot') {
    regions.push({ id: 'prop-pot', label: 'Garden Pot', d: `M ${px - 22} ${py} H ${px + 42} L ${px + 32} ${py + 46} H ${px - 12} Z` });
    regions.push({ id: 'prop-blossom', label: 'Garden Flower', d: circlePath(px + 10, py - 24, 24) });
  } else if (propKey === 'ball') {
    regions.push({ id: 'prop-ball', label: 'Play Ball', d: circlePath(px + 12, py + 18, 28) });
    details.push({ type: 'path', d: `M ${px + 12} ${py - 10} Q ${px - 2} ${py + 18} ${px + 12} ${py + 46}`, strokeWidth: 3 });
  } else if (propKey === 'kite') {
    regions.push({
      id: 'prop-kite',
      label: 'Flying Kite',
      d: `M ${px + 16} ${py - 110} L ${px + 44} ${py - 72} L ${px + 16} ${py - 32} L ${px - 12} ${py - 72} Z`,
    });
    details.push({ type: 'path', d: `M ${px + 16} ${py - 32} Q ${px + 4} ${py + 4} ${px + 18} ${py + 36}`, strokeWidth: 3 });
  } else if (propKey === 'toadstool') {
    regions.push({ id: 'prop-stem', label: 'Mushroom Stem', d: rectPath(px, py + 6, 22, 34) });
    regions.push({ id: 'prop-cap', label: 'Mushroom Cap', d: ellipsePath(px + 11, py + 4, 34, 20) });
  } else if (propKey === 'giftbox') {
    regions.push({ id: 'prop-box', label: 'Gift Box', d: rectPath(px - 12, py - 2, 48, 44) });
    regions.push({ id: 'prop-lid', label: 'Gift Lid', d: rectPath(px - 16, py - 14, 56, 14) });
  } else {
    regions.push({
      id: 'prop-star',
      label: 'Lucky Star',
      d: `M ${px + 16} ${py - 90} L ${px + 24} ${py - 68} L ${px + 46} ${py - 66} L ${px + 29} ${py - 52} L ${px + 34} ${py - 30} L ${px + 16} ${py - 42} L ${px - 2} ${py - 30} L ${px + 3} ${py - 52} L ${px - 14} ${py - 66} L ${px + 8} ${py - 68} Z`,
    });
  }

  // Main subject geometry tailored per kind & subjectKey
  const cx = 300 + shiftX;
  const cy = 224 + shiftY;
  const s = scale;

  if (blueprint.kind === 'dino-long') {
    regions.push({ id: 'dino-body', label: 'Dinosaur Body', d: ellipsePath(cx + 16, cy + 8, 86 * s, 52 * s) });
    regions.push({
      id: 'dino-tail',
      label: 'Long Tail',
      d: `M ${cx + 92} ${cy + 10} L ${cx + 172} ${cy - 8} L ${cx + 88} ${cy + 34} Z`,
    });
    regions.push({
      id: 'dino-neck',
      label: 'Tall Neck',
      d: `M ${cx - 60} ${cy + 12} Q ${cx - 80} ${cy - 70} ${cx - 100} ${cy - 98} L ${cx - 66} ${cy - 100} Q ${cx - 40} ${cy - 60} ${cx - 20} ${cy + 6} Z`,
    });
    regions.push({ id: 'dino-head', label: 'Smiling Head', d: ellipsePath(cx - 106, cy - 98, 36 * s, 24 * s) });
    regions.push({ id: 'dino-leg-1', label: 'Front Leg', d: rectPath(cx - 46, cy + 44, 28, 52) });
    regions.push({ id: 'dino-leg-2', label: 'Back Leg', d: rectPath(cx + 38, cy + 44, 28, 52) });
    details.push({ type: 'circle', cx: cx - 116, cy: cy - 104, r: 4 });
    details.push({ type: 'path', d: `M ${cx - 128} ${cy - 90} Q ${cx - 112} ${cy - 80} ${cx - 94} ${cy - 90}`, strokeWidth: 3.5 });
  } else if (blueprint.kind === 'dino-plated') {
    regions.push({ id: 'stego-plate-1', label: 'Back Plate 1', d: `M ${cx - 54} ${cy - 40} L ${cx - 34} ${cy - 86} L ${cx - 12} ${cy - 44} Z` });
    regions.push({ id: 'stego-plate-2', label: 'Back Plate 2', d: `M ${cx - 14} ${cy - 46} L ${cx + 8} ${cy - 96} L ${cx + 30} ${cy - 46} Z` });
    regions.push({ id: 'stego-plate-3', label: 'Back Plate 3', d: `M ${cx + 28} ${cy - 42} L ${cx + 50} ${cy - 84} L ${cx + 68} ${cy - 34} Z` });
    regions.push({ id: 'stego-body', label: 'Stego Body', d: ellipsePath(cx + 10, cy + 6, 92 * s, 54 * s) });
    regions.push({ id: 'stego-head', label: 'Stego Head', d: ellipsePath(cx - 98, cy + 2, 34 * s, 26 * s) });
    regions.push({ id: 'stego-tail', label: 'Spiky Tail', d: `M ${cx + 96} ${cy + 6} L ${cx + 168} ${cy - 10} L ${cx + 96} ${cy + 28} Z` });
    regions.push({ id: 'stego-leg-1', label: 'Front Leg', d: rectPath(cx - 48, cy + 44, 26, 48) });
    regions.push({ id: 'stego-leg-2', label: 'Back Leg', d: rectPath(cx + 36, cy + 44, 26, 48) });
    details.push({ type: 'circle', cx: cx - 108, cy: cy - 4, r: 4 });
    details.push({ type: 'path', d: `M ${cx - 120} ${cy + 10} Q ${cx - 104} ${cy + 20} ${cx - 88} ${cy + 10}`, strokeWidth: 3.5 });
  } else if (blueprint.kind === 'dino-horned') {
    regions.push({ id: 'tri-body', label: 'Body', d: ellipsePath(cx + 24, cy + 10, 86 * s, 52 * s) });
    regions.push({ id: 'tri-tail', label: 'Tail', d: `M ${cx + 104} ${cy + 14} L ${cx + 166} ${cy + 2} L ${cx + 100} ${cy + 34} Z` });
    regions.push({ id: 'tri-frill', label: 'Head Frill', d: ellipsePath(cx - 64, cy - 18, 36 * s, 52 * s) });
    regions.push({ id: 'tri-head', label: 'Head', d: ellipsePath(cx - 96, cy + 4, 42 * s, 30 * s) });
    regions.push({ id: 'tri-horn', label: 'Horn', d: `M ${cx - 102} ${cy - 20} L ${cx - 148} ${cy - 54} L ${cx - 86} ${cy - 10} Z` });
    regions.push({ id: 'tri-leg-1', label: 'Front Leg', d: rectPath(cx - 34, cy + 46, 26, 48) });
    regions.push({ id: 'tri-leg-2', label: 'Back Leg', d: rectPath(cx + 42, cy + 46, 26, 48) });
    details.push({ type: 'circle', cx: cx - 106, cy: cy - 2, r: 4 });
  } else if (blueprint.kind === 'rocket') {
    regions.push({ id: 'fin-left', label: 'Left Wing Fin', d: `M ${cx - 46} ${cy + 10} L ${cx - 92} ${cy + 62} L ${cx - 44} ${cy + 48} Z` });
    regions.push({ id: 'fin-right', label: 'Right Wing Fin', d: `M ${cx + 46} ${cy + 10} L ${cx + 92} ${cy + 62} L ${cx + 44} ${cy + 48} Z` });
    regions.push({
      id: 'rocket-hull',
      label: 'Rocket Body',
      d: `M ${cx} ${cy - 134} C ${cx + 52} ${cy - 80} ${cx + 60} ${cy} ${cx + 48} ${cy + 58} H ${cx - 48} C ${cx - 60} ${cy} ${cx - 52} ${cy - 80} ${cx} ${cy - 134} Z`,
    });
    regions.push({ id: 'rocket-window', label: 'Round Porthole', d: circlePath(cx, cy - 34, 28 * s) });
    regions.push({ id: 'rocket-flame', label: 'Rocket Flame', d: `M ${cx - 28} ${cy + 58} L ${cx} ${cy + 110} L ${cx + 28} ${cy + 58} Z` });
    details.push({ type: 'circle', cx, cy: cy - 34, r: 12, fill: 'none', strokeWidth: 3 });
  } else if (blueprint.kind === 'vehicle') {
    regions.push({ id: 'veh-body', label: 'Vehicle Body', d: `M ${cx - 138} ${cy + 16} L ${cx - 110} ${cy - 42} H ${cx + 68} L ${cx + 124} ${cy - 6} V ${cy + 42} H ${cx - 138} Z` });
    regions.push({ id: 'veh-win-1', label: 'Front Window', d: rectPath(cx - 88, cy - 30, 56, 36) });
    regions.push({ id: 'veh-win-2', label: 'Side Window', d: rectPath(cx - 18, cy - 30, 62, 36) });
    regions.push({ id: 'wheel-1', label: 'Front Wheel', d: circlePath(cx - 76, cy + 48, 32 * s) });
    regions.push({ id: 'wheel-2', label: 'Back Wheel', d: circlePath(cx + 68, cy + 48, 32 * s) });
    details.push({ type: 'circle', cx: cx - 76, cy: cy + 48, r: 12, fill: 'none', strokeWidth: 3.5 });
    details.push({ type: 'circle', cx: cx + 68, cy: cy + 48, r: 12, fill: 'none', strokeWidth: 3.5 });
  } else if (blueprint.kind === 'building') {
    regions.push({ id: 'bldg-wall', label: 'Main Walls', d: rectPath(cx - 86, cy - 42, 172, 126) });
    regions.push({ id: 'bldg-roof', label: 'Steep Roof', d: `M ${cx - 106} ${cy - 42} L ${cx} ${cy - 128} L ${cx + 106} ${cy - 42} Z` });
    regions.push({ id: 'bldg-door', label: 'Front Door', d: rectPath(cx - 24, cy + 16, 48, 68) });
    regions.push({ id: 'bldg-win-1', label: 'Left Window', d: circlePath(cx - 52, cy - 4, 18) });
    regions.push({ id: 'bldg-win-2', label: 'Right Window', d: circlePath(cx + 52, cy - 4, 18) });
    details.push({ type: 'circle', cx: cx + 14, cy: cy + 52, r: 4 });
  } else if (blueprint.kind === 'fish') {
    regions.push({ id: 'fish-tail', label: 'Tail Fin', d: `M ${cx + 68} ${cy - 8} L ${cx + 144} ${cy - 58} L ${cx + 144} ${cy + 42} Z` });
    regions.push({ id: 'fish-top-fin', label: 'Top Fin', d: `M ${cx - 24} ${cy - 52} Q ${cx + 8} ${cy - 104} ${cx + 42} ${cy - 48} Z` });
    regions.push({ id: 'fish-body', label: 'Main Body', d: ellipsePath(cx - 10, cy - 8, 92 * s, 56 * s) });
    regions.push({ id: 'bubble-1', label: 'Bubble 1', d: circlePath(cx - 126, cy - 56, 14) });
    regions.push({ id: 'bubble-2', label: 'Bubble 2', d: circlePath(cx - 144, cy - 92, 10) });
    details.push({ type: 'circle', cx: cx - 64, cy: cy - 18, r: 6 });
    details.push({ type: 'path', d: `M ${cx - 76} ${cy + 8} Q ${cx - 56} ${cy + 20} ${cx - 38} ${cy + 8}`, strokeWidth: 3.5 });
  } else if (blueprint.kind === 'bird') {
    regions.push({ id: 'bird-tail', label: 'Tail Feathers', d: `M ${cx - 64} ${cy + 12} L ${cx - 128} ${cy - 18} L ${cx - 112} ${cy + 38} Z` });
    regions.push({ id: 'bird-body', label: 'Plump Body', d: ellipsePath(cx, cy + 4, 68 * s, 58 * s) });
    regions.push({ id: 'bird-wing', label: 'Feathered Wing', d: ellipsePath(cx - 10, cy + 8, 42 * s, 28 * s) });
    regions.push({ id: 'bird-head', label: 'Head', d: circlePath(cx + 38, cy - 54, 38 * s) });
    regions.push({ id: 'bird-beak', label: 'Beak', d: `M ${cx + 72} ${cy - 62} L ${cx + 106} ${cy - 50} L ${cx + 72} ${cy - 40} Z` });
    details.push({ type: 'circle', cx: cx + 48, cy: cy - 60, r: 4.5 });
    details.push({ type: 'line', x1: cx - 14, y1: cy + 62, x2: cx - 14, y2: cy + 94, strokeWidth: 4 });
    details.push({ type: 'line', x1: cx + 18, y1: cy + 62, x2: cx + 18, y2: cy + 94, strokeWidth: 4 });
  } else if (blueprint.kind === 'plant') {
    regions.push({ id: 'plant-stem', label: 'Leafy Stem', d: rectPath(cx - 10, cy - 20, 20, 110) });
    regions.push({ id: 'plant-leaf-l', label: 'Left Leaf', d: ellipsePath(cx - 52, cy + 28, 40, 20) });
    regions.push({ id: 'plant-leaf-r', label: 'Right Leaf', d: ellipsePath(cx + 52, cy + 16, 40, 20) });
    regions.push({ id: 'petal-top', label: 'Top Petals', d: ellipsePath(cx, cy - 118, 28, 44) });
    regions.push({ id: 'petal-left', label: 'Left Petals', d: ellipsePath(cx - 58, cy - 68, 44, 28) });
    regions.push({ id: 'petal-right', label: 'Right Petals', d: ellipsePath(cx + 58, cy - 68, 44, 28) });
    regions.push({ id: 'flower-center', label: 'Bloom Center', d: circlePath(cx, cy - 68, 40 * s) });
    details.push({ type: 'circle', cx: cx - 12, cy: cy - 76, r: 4 });
    details.push({ type: 'circle', cx: cx + 12, cy: cy - 76, r: 4 });
    details.push({ type: 'path', d: `M ${cx - 14} ${cy - 56} Q ${cx} ${cy - 44} ${cx + 14} ${cy - 56}`, strokeWidth: 3.5 });
  } else if (blueprint.kind === 'fruit') {
    regions.push({ id: 'fruit-leaf', label: 'Leafy Top', d: `M ${cx} ${cy - 68} Q ${cx + 48} ${cy - 114} ${cx + 76} ${cy - 82} Q ${cx + 42} ${cy - 54} ${cx} ${cy - 68} Z` });
    regions.push({ id: 'fruit-body', label: 'Main Fruit', d: ellipsePath(cx, cy + 6, 86 * s, 74 * s) });
    details.push({ type: 'line', x1: cx, y1: cy - 68, x2: cx, y2: cy - 102, strokeWidth: 4.5 });
    details.push({ type: 'circle', cx: cx - 22, cy: cy - 4, r: 4 });
    details.push({ type: 'circle', cx: cx + 22, cy: cy - 4, r: 4 });
    details.push({ type: 'path', d: `M ${cx - 16} ${cy + 16} Q ${cx} ${cy + 30} ${cx + 16} ${cy + 16}`, strokeWidth: 3.5 });
  } else if (blueprint.kind === 'fantasy' || blueprint.kind === 'animal' || blueprint.kind === 'toy') {
    regions.push({ id: 'ear-left', label: 'Left Ear', d: circlePath(cx - 52, cy - 92, 24) });
    regions.push({ id: 'ear-right', label: 'Right Ear', d: circlePath(cx + 52, cy - 92, 24) });
    regions.push({ id: 'char-body', label: 'Body', d: ellipsePath(cx, cy + 32, 68 * s, 56 * s) });
    regions.push({ id: 'char-head', label: 'Head', d: circlePath(cx, cy - 48, 52 * s) });
    regions.push({ id: 'char-belly', label: 'Tummy Patch', d: ellipsePath(cx, cy + 36, 42 * s, 36 * s) });
    if (blueprint.kind === 'fantasy') {
      regions.push({ id: 'magic-horn', label: 'Magic Crown', d: `M ${cx - 12} ${cy - 98} L ${cx} ${cy - 144} L ${cx + 12} ${cy - 98} Z` });
    }
    details.push({ type: 'circle', cx: cx - 18, cy: cy - 56, r: 5 });
    details.push({ type: 'circle', cx: cx + 18, cy: cy - 56, r: 5 });
    details.push({ type: 'path', d: `M ${cx - 16} ${cy - 34} Q ${cx} ${cy - 20} ${cx + 16} ${cy - 34}`, strokeWidth: 3.5 });
  } else {
    // Character
    regions.push({ id: 'kid-body', label: 'Outfit', d: ellipsePath(cx, cy + 34, 54 * s, 52 * s) });
    regions.push({ id: 'kid-hat', label: 'Fun Hat', d: ellipsePath(cx, cy - 94, 48 * s, 24 * s) });
    regions.push({ id: 'kid-head', label: 'Smiling Face', d: circlePath(cx, cy - 48, 44 * s) });
    regions.push({ id: 'kid-arm-l', label: 'Left Arm', d: ellipsePath(cx - 66, cy + 20, 24, 14) });
    regions.push({ id: 'kid-arm-r', label: 'Right Arm', d: ellipsePath(cx + 66, cy + 20, 24, 14) });
    details.push({ type: 'circle', cx: cx - 14, cy: cy - 54, r: 4.5 });
    details.push({ type: 'circle', cx: cx + 14, cy: cy - 54, r: 4.5 });
    details.push({ type: 'path', d: `M ${cx - 14} ${cy - 34} Q ${cx} ${cy - 22} ${cx + 14} ${cy - 34}`, strokeWidth: 3.5 });
  }

  // Add subtle extra scene accent for older age complexity tiers
  if (ageComplexity === '9-10' || ageComplexity === '11+') {
    details.push({
      type: 'path',
      d: `M 28 ${groundOffset + 32} Q 130 ${groundOffset + 20} 210 ${groundOffset + 34}`,
      strokeWidth: 2.5,
    });
  }

  return {
    regions,
    details,
    propLabel: propLabels[propKey],
    propKey,
  };
}

export function composeRieVariation(params: {
  categoryId: RieCategoryId;
  subjectIndex?: number;
  variantSeed: number;
  ageComplexity?: AgeComplexityLevel;
  options?: {
    source?: 'original-svg' | 'procedural-rie' | 'ai-assisted';
  };
}): RieIllustration {
  const categoryId: RieCategoryId = isValidRieCategory(params.categoryId)
    ? params.categoryId
    : 'dinosaurs';
  const ageComplexity: AgeComplexityLevel = isValidAgeComplexity(params.ageComplexity)
    ? params.ageComplexity
    : '5-6';
  const seed = Math.max(0, Math.floor(params.variantSeed || 0));
  const subjects = SUBJECT_BLUEPRINTS[categoryId];
  const sIdx =
    params.subjectIndex !== undefined
      ? Math.abs(Math.floor(params.subjectIndex)) % subjects.length
      : seed % subjects.length;
  const blueprint = subjects[sIdx];

  const scene = buildSceneRegions(blueprint, categoryId, seed, ageComplexity);
  const categoryLabel = getCategoryLabel(categoryId);
  const source = params.options?.source || 'procedural-rie';
  const ageTag = ageComplexity.replace('+', 'P');
  const imageId = `RIE-${categoryId.slice(0, 4).toUpperCase()}-${blueprint.subjectKey.toUpperCase()}-V${seed + 1}-${ageTag}`;
  const fingerprint = `${categoryId}:${blueprint.subjectKey}:age=${ageComplexity}:s=${seed}:pr=${scene.propKey}`;

  return {
    imageId,
    subjectKey: blueprint.subjectKey,
    variantSeed: seed,
    fingerprint,
    imageName: `${blueprint.title} ${scene.propLabel}`,
    mainCategory: categoryId,
    categoryLabel,
    subcategory: blueprint.subcategory,
    tags: [...blueprint.tags, categoryId, scene.propKey, `age-${ageComplexity}`],
    imageLocation: `library://central/${categoryId}/${imageId}.svg`,
    approvalStatus: 'approved',
    actionDescription: `${blueprint.action}, ${scene.propLabel}`,
    ageComplexity,
    recommendedOutlineWidth: getOutlineWidthForAge(ageComplexity),
    source,
    regions: scene.regions,
    details: scene.details,
  };
}

export function resolveIllustration(
  categoryId: RieCategoryId,
  imageId: string,
  variantSeed = 0,
  ageComplexity: AgeComplexityLevel = '5-6'
): RieIllustration | null {
  const safeCat: RieCategoryId = isValidRieCategory(categoryId) ? categoryId : 'dinosaurs';
  const subjects = SUBJECT_BLUEPRINTS[safeCat];
  const lower = (imageId || '').toLowerCase();
  const matchedIdx = subjects.findIndex(
    (s) =>
      lower.includes(s.subjectKey.toLowerCase()) ||
      lower.includes(s.subjectKey.replace(/[^a-z0-9]/gi, '').slice(0, 5).toLowerCase())
  );

  const composed = composeRieVariation({
    categoryId: safeCat,
    subjectIndex: matchedIdx >= 0 ? matchedIdx : Math.abs(variantSeed) % subjects.length,
    variantSeed: Math.max(0, Math.floor(variantSeed || 0)),
    ageComplexity,
  });

  if (imageId) {
    composed.imageId = imageId;
  }
  return composed;
}
