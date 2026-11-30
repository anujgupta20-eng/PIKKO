import type { PikkoIconName } from '../components/icons/PikkoIcon';

export type BookCategoryId =
  | 'alphabets'
  | 'numbers'
  | 'fruits'
  | 'vegetables'
  | 'birds'
  | 'dinosaurs'
  | 'animals'
  | 'flowers'
  | 'vehicles'
  | 'space'
  | 'fish'
  | 'fantasy'
  | 'school'
  | 'toys'
  | 'mixed';

export interface BookCategoryDefinition {
  id: BookCategoryId;
  label: string;
  icon: PikkoIconName;
  tagline: string;
}

export interface BookTemplate {
  templateId: string;
  categoryId: Exclude<BookCategoryId, 'mixed'>;
  subjectKey: string;
  title: string;
  headerBadge: string;
  guideText: string;
  countNumber?: number;
  references: { label: string; hex: string }[];
}

export interface GeneratedBookPage {
  pageNumber: number;
  template: BookTemplate;
  variantIndex: number;
  approved: boolean;
  previousTemplate?: BookTemplate;
  previousVariantIndex?: number;
}

export const BOOK_CATEGORY_DEFINITIONS: BookCategoryDefinition[] = [
  { id: 'alphabets', label: 'Alphabets', icon: 'alphabetBook', tagline: 'A–Z letter adventure with bold objects' },
  { id: 'numbers', label: 'Numbers', icon: 'numberBook', tagline: 'Count-and-colour friendly picture pages' },
  { id: 'dinosaurs', label: 'Dinosaurs', icon: 'dinosaurs', tagline: 'Gentle prehistoric pals to colour' },
  { id: 'animals', label: 'Animals', icon: 'animals', tagline: 'Favourite furry and friendly animals' },
  { id: 'space', label: 'Space', icon: 'space', tagline: 'Rockets, stars, planets & astronauts' },
  { id: 'fantasy', label: 'Fantasy', icon: 'fantasy', tagline: 'Dragons, unicorns & castles' },
  { id: 'vehicles', label: 'Vehicles', icon: 'vehicles', tagline: 'Cars, trains, planes & fire engines' },
  { id: 'fish', label: 'Fish & Sea', icon: 'fish', tagline: 'Dolphins, turtles & coral reef friends' },
  { id: 'birds', label: 'Birds', icon: 'birds', tagline: 'Owls, parrots, penguins & bluebirds' },
  { id: 'flowers', label: 'Flowers', icon: 'flowers', tagline: 'Daisies, roses, tulips & sunflowers' },
  { id: 'fruits', label: 'Fruits', icon: 'fruits', tagline: 'Sweet apples, berries & watermelons' },
  { id: 'vegetables', label: 'Vegetables', icon: 'vegetables', tagline: 'Carrots, pumpkins & garden crops' },
  { id: 'school', label: 'School', icon: 'school', tagline: 'Books, pencils, globes & backpacks' },
  { id: 'toys', label: 'Toys', icon: 'toys', tagline: 'Teddy bears, blocks, balls & tops' },
  { id: 'mixed', label: 'Mixed Theme', icon: 'bookCreator', tagline: 'Blend multiple favourite themes in one book' },
];

const CATEGORY_TEMPLATES: Record<Exclude<BookCategoryId, 'mixed'>, BookTemplate[]> = {
  alphabets: [
    { templateId: 'alp-a', categoryId: 'alphabets', subjectKey: 'apple', title: 'A is for Apple', headerBadge: 'Letter A', guideText: 'Trace the letter A and colour the crisp orchard apple.', references: [{ label: 'Apple Red', hex: '#EF4444' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'alp-b', categoryId: 'alphabets', subjectKey: 'banana', title: 'B is for Banana', headerBadge: 'Letter B', guideText: 'Say B out loud and shade the curved yellow banana.', references: [{ label: 'Banana Gold', hex: '#FACC15' }, { label: 'Stem Brown', hex: '#92400E' }] },
    { templateId: 'alp-c', categoryId: 'alphabets', subjectKey: 'cat', title: 'C is for Cat', headerBadge: 'Letter C', guideText: 'Colour the friendly whiskered kitten from ears to tail.', references: [{ label: 'Ginger', hex: '#FB923C' }, { label: 'Nose Pink', hex: '#F472B6' }] },
    { templateId: 'alp-d', categoryId: 'alphabets', subjectKey: 'dolphin', title: 'D is for Dolphin', headerBadge: 'Letter D', guideText: 'Colour the leaping ocean dolphin and rippling waves.', references: [{ label: 'Ocean Blue', hex: '#38BDF8' }, { label: 'Deep Sea', hex: '#2563EB' }] },
    { templateId: 'alp-e', categoryId: 'alphabets', subjectKey: 'elephant', title: 'E is for Elephant', headerBadge: 'Letter E', guideText: 'Give the gentle baby elephant soft grey or rainbow shades.', references: [{ label: 'Slate Grey', hex: '#94A3B8' }, { label: 'Ear Pink', hex: '#F472B6' }] },
    { templateId: 'alp-f', categoryId: 'alphabets', subjectKey: 'firetruck', title: 'F is for Firetruck', headerBadge: 'Letter F', guideText: 'Colour the rescue ladder and bright red fire engine.', references: [{ label: 'Engine Red', hex: '#EF4444' }, { label: 'Ladder Grey', hex: '#94A3B8' }] },
    { templateId: 'alp-g', categoryId: 'alphabets', subjectKey: 'giraffe', title: 'G is for Giraffe', headerBadge: 'Letter G', guideText: 'Fill in every spotted patch on the tall giraffe.', references: [{ label: 'Sunny Yellow', hex: '#FACC15' }, { label: 'Spot Brown', hex: '#92400E' }] },
    { templateId: 'alp-h', categoryId: 'alphabets', subjectKey: 'castle', title: 'H is for High Castle', headerBadge: 'Letter H', guideText: 'Colour the tall towers and welcoming arched castle gate.', references: [{ label: 'Stone Grey', hex: '#94A3B8' }, { label: 'Royal Purple', hex: '#9333EA' }] },
    { templateId: 'alp-i', categoryId: 'alphabets', subjectKey: 'penguin', title: 'I is for Ice Penguin', headerBadge: 'Letter I', guideText: 'Shade the snowy belly and icy polar flipper feathers.', references: [{ label: 'Ice Blue', hex: '#38BDF8' }, { label: 'Beak Orange', hex: '#FB923C' }] },
    { templateId: 'alp-j', categoryId: 'alphabets', subjectKey: 'aeroplane', title: 'J is for Jet Plane', headerBadge: 'Letter J', guideText: 'Design bright wings for this soaring sky aeroplane.', references: [{ label: 'Sky Blue', hex: '#38BDF8' }, { label: 'Wing Red', hex: '#EF4444' }] },
    { templateId: 'alp-k', categoryId: 'alphabets', subjectKey: 'lion', title: 'K is for King Lion', headerBadge: 'Letter K', guideText: 'Colour the lion’s fluffy round mane in warm shades.', references: [{ label: 'Golden Mane', hex: '#FB923C' }, { label: 'Fur Yellow', hex: '#FACC15' }] },
    { templateId: 'alp-l', categoryId: 'alphabets', subjectKey: 'lotus', title: 'L is for Lotus', headerBadge: 'Letter L', guideText: 'Shade the floating lily pad and blooming lotus petals.', references: [{ label: 'Petal Pink', hex: '#F472B6' }, { label: 'Pad Green', hex: '#22C55E' }] },
    { templateId: 'alp-m', categoryId: 'alphabets', subjectKey: 'moon', title: 'M is for Moon', headerBadge: 'Letter M', guideText: 'Colour the smiling crescent moon and twinkling star.', references: [{ label: 'Moonlight', hex: '#FACC15' }, { label: 'Night Blue', hex: '#2563EB' }] },
    { templateId: 'alp-n', categoryId: 'alphabets', subjectKey: 'owl', title: 'N is for Night Owl', headerBadge: 'Letter N', guideText: 'Give the wide-eyed woodland owl cozy brown feathers.', references: [{ label: 'Feather Brown', hex: '#92400E' }, { label: 'Beak Gold', hex: '#FACC15' }] },
    { templateId: 'alp-o', categoryId: 'alphabets', subjectKey: 'octopus', title: 'O is for Octopus', headerBadge: 'Letter O', guideText: 'Colour each curvy ocean tentacle with fun stripes.', references: [{ label: 'Coral Purple', hex: '#9333EA' }, { label: 'Coral Pink', hex: '#F472B6' }] },
    { templateId: 'alp-p', categoryId: 'alphabets', subjectKey: 'parrot', title: 'P is for Parrot', headerBadge: 'Letter P', guideText: 'Brighten the rainforest parrot’s colourful wing feathers.', references: [{ label: 'Wing Red', hex: '#EF4444' }, { label: 'Tail Blue', hex: '#2563EB' }] },
    { templateId: 'alp-q', categoryId: 'alphabets', subjectKey: 'peacock', title: 'Q is for Queen Peacock', headerBadge: 'Letter Q', guideText: 'Colour every fanned peacock feather spot carefully.', references: [{ label: 'Plume Blue', hex: '#2563EB' }, { label: 'Emerald', hex: '#22C55E' }] },
    { templateId: 'alp-r', categoryId: 'alphabets', subjectKey: 'rocket', title: 'R is for Rocket', headerBadge: 'Letter R', guideText: 'Blast off by colouring the fins, porthole, and flames.', references: [{ label: 'Rocket Red', hex: '#EF4444' }, { label: 'Flame Gold', hex: '#FACC15' }] },
    { templateId: 'alp-s', categoryId: 'alphabets', subjectKey: 'strawberry', title: 'S is for Strawberry', headerBadge: 'Letter S', guideText: 'Shade the sweet berry bright red with leafy green crown.', references: [{ label: 'Berry Red', hex: '#EF4444' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'alp-t', categoryId: 'alphabets', subjectKey: 'turtle', title: 'T is for Turtle', headerBadge: 'Letter T', guideText: 'Design patterns inside the calm sea turtle’s shell.', references: [{ label: 'Shell Green', hex: '#22C55E' }, { label: 'Water Blue', hex: '#38BDF8' }] },
    { templateId: 'alp-u', categoryId: 'alphabets', subjectKey: 'unicorn', title: 'U is for Unicorn', headerBadge: 'Letter U', guideText: 'Add rainbow magic to the unicorn’s mane and horn.', references: [{ label: 'Magic Purple', hex: '#9333EA' }, { label: 'Gold Horn', hex: '#FACC15' }] },
    { templateId: 'alp-v', categoryId: 'alphabets', subjectKey: 'carrot', title: 'V is for Vegetable', headerBadge: 'Letter V', guideText: 'Colour the crunchy garden carrot orange with green tops.', references: [{ label: 'Carrot Orange', hex: '#FB923C' }, { label: 'Top Green', hex: '#22C55E' }] },
    { templateId: 'alp-w', categoryId: 'alphabets', subjectKey: 'whale', title: 'W is for Whale', headerBadge: 'Letter W', guideText: 'Colour the gentle whale and splashing ocean water spout.', references: [{ label: 'Whale Blue', hex: '#2563EB' }, { label: 'Spout Aqua', hex: '#38BDF8' }] },
    { templateId: 'alp-x', categoryId: 'alphabets', subjectKey: 'pencil', title: 'X Marks the Sketch', headerBadge: 'Letter X', guideText: 'Sharpen your colours for this giant smiling art pencil.', references: [{ label: 'Pencil Gold', hex: '#FACC15' }, { label: 'Eraser Pink', hex: '#F472B6' }] },
    { templateId: 'alp-y', categoryId: 'alphabets', subjectKey: 'sailboat', title: 'Y is for Yacht', headerBadge: 'Letter Y', guideText: 'Colour the tall sailboat sails gliding across sunny waves.', references: [{ label: 'Hull Red', hex: '#EF4444' }, { label: 'Sail Yellow', hex: '#FACC15' }] },
    { templateId: 'alp-z', categoryId: 'alphabets', subjectKey: 'tiger', title: 'Z is for Zooming Tiger', headerBadge: 'Letter Z', guideText: 'Shade the bold playful tiger stripes from nose to paws.', references: [{ label: 'Tiger Orange', hex: '#FB923C' }, { label: 'Stripe Black', hex: '#0F172A' }] },
  ],
  numbers: [
    { templateId: 'num-1', categoryId: 'numbers', subjectKey: 'count-sun', countNumber: 1, title: '1 Smiling Sun', headerBadge: 'Number 1', guideText: 'Count 1 bright sun and colour every ray.', references: [{ label: 'Sun Gold', hex: '#FACC15' }, { label: 'Warm Orange', hex: '#FB923C' }] },
    { templateId: 'num-2', categoryId: 'numbers', subjectKey: 'count-apple', countNumber: 2, title: '2 Crisp Apples', headerBadge: 'Number 2', guideText: 'Count 1, 2 orchard apples and colour their leaves.', references: [{ label: 'Apple Red', hex: '#EF4444' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'num-3', categoryId: 'numbers', subjectKey: 'count-star', countNumber: 3, title: '3 Shining Stars', headerBadge: 'Number 3', guideText: 'Point and count 3 big stars before colouring.', references: [{ label: 'Star Gold', hex: '#FACC15' }, { label: 'Night Purple', hex: '#9333EA' }] },
    { templateId: 'num-4', categoryId: 'numbers', subjectKey: 'count-fish', countNumber: 4, title: '4 Friendly Fish', headerBadge: 'Number 4', guideText: 'Count 4 swimming sea fish and make each a new shade.', references: [{ label: 'Coral Orange', hex: '#FB923C' }, { label: 'Sea Blue', hex: '#38BDF8' }] },
    { templateId: 'num-5', categoryId: 'numbers', subjectKey: 'count-balloon', countNumber: 5, title: '5 Party Balloons', headerBadge: 'Number 5', guideText: 'Count 5 floating balloons and match a rainbow palette.', references: [{ label: 'Balloon Red', hex: '#EF4444' }, { label: 'Balloon Pink', hex: '#F472B6' }] },
    { templateId: 'num-6', categoryId: 'numbers', subjectKey: 'count-flower', countNumber: 6, title: '6 Garden Flowers', headerBadge: 'Number 6', guideText: 'Count all 6 meadow blooms and colour their petals.', references: [{ label: 'Petal Pink', hex: '#F472B6' }, { label: 'Center Gold', hex: '#FACC15' }] },
  ],
  fruits: [
    { templateId: 'fr-1', categoryId: 'fruits', subjectKey: 'apple', title: 'Orchard Apple', headerBadge: 'Fruit Page', guideText: 'Colour the sweet crisp apple and top leaf.', references: [{ label: 'Apple Red', hex: '#EF4444' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'fr-2', categoryId: 'fruits', subjectKey: 'banana', title: 'Sunny Banana', headerBadge: 'Fruit Page', guideText: 'Shade the smooth curved banana bright yellow.', references: [{ label: 'Yellow', hex: '#FACC15' }, { label: 'Stem Brown', hex: '#92400E' }] },
    { templateId: 'fr-3', categoryId: 'fruits', subjectKey: 'orange', title: 'Juicy Orange', headerBadge: 'Fruit Page', guideText: 'Fill the round citrus orange and green stem leaf.', references: [{ label: 'Citrus', hex: '#FB923C' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'fr-4', categoryId: 'fruits', subjectKey: 'grapes', title: 'Bunch of Grapes', headerBadge: 'Fruit Page', guideText: 'Colour every round grape in purple or bright green.', references: [{ label: 'Grape Purple', hex: '#9333EA' }, { label: 'Vine Green', hex: '#22C55E' }] },
    { templateId: 'fr-5', categoryId: 'fruits', subjectKey: 'strawberry', title: 'Sweet Strawberry', headerBadge: 'Fruit Page', guideText: 'Shade the summer berry around its tiny seeds.', references: [{ label: 'Berry Red', hex: '#EF4444' }, { label: 'Green Cap', hex: '#22C55E' }] },
    { templateId: 'fr-6', categoryId: 'fruits', subjectKey: 'watermelon', title: 'Watermelon Slice', headerBadge: 'Fruit Page', guideText: 'Colour the crisp rind green and juicy center red.', references: [{ label: 'Melon Red', hex: '#EF4444' }, { label: 'Rind Green', hex: '#22C55E' }] },
  ],
  vegetables: [
    { templateId: 'veg-1', categoryId: 'vegetables', subjectKey: 'carrot', title: 'Crunchy Carrot', headerBadge: 'Garden Crop', guideText: 'Colour the long carrot orange with fluffy green tops.', references: [{ label: 'Orange', hex: '#FB923C' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'veg-2', categoryId: 'vegetables', subjectKey: 'tomato', title: 'Vine Tomato', headerBadge: 'Garden Crop', guideText: 'Shade the plump red tomato and starry green calyx.', references: [{ label: 'Tomato Red', hex: '#EF4444' }, { label: 'Green', hex: '#22C55E' }] },
    { templateId: 'veg-3', categoryId: 'vegetables', subjectKey: 'pumpkin', title: 'Harvest Pumpkin', headerBadge: 'Garden Crop', guideText: 'Fill every curved ridge on the smiling pumpkin.', references: [{ label: 'Pumpkin', hex: '#FB923C' }, { label: 'Stem Brown', hex: '#92400E' }] },
    { templateId: 'veg-4', categoryId: 'vegetables', subjectKey: 'broccoli', title: 'Little Broccoli Tree', headerBadge: 'Garden Crop', guideText: 'Colour the bushy florets dark and light green.', references: [{ label: 'Forest Green', hex: '#22C55E' }, { label: 'Yellow Tip', hex: '#FACC15' }] },
    { templateId: 'veg-5', categoryId: 'vegetables', subjectKey: 'corn', title: 'Golden Sweetcorn', headerBadge: 'Garden Crop', guideText: 'Colour the golden kernels nestled inside green husks.', references: [{ label: 'Corn Gold', hex: '#FACC15' }, { label: 'Husk Green', hex: '#22C55E' }] },
    { templateId: 'veg-6', categoryId: 'vegetables', subjectKey: 'potato', title: 'Friendly Potato', headerBadge: 'Garden Crop', guideText: 'Give this cheerful garden spud warm earthy shades.', references: [{ label: 'Earthy Tan', hex: '#FB923C' }, { label: 'Deep Brown', hex: '#92400E' }] },
  ],
  birds: [
    { templateId: 'brd-1', categoryId: 'birds', subjectKey: 'parrot', title: 'Tropical Parrot', headerBadge: 'Bird Page', guideText: 'Pick bold rainbow shades for the perched parrot.', references: [{ label: 'Red', hex: '#EF4444' }, { label: 'Blue', hex: '#2563EB' }] },
    { templateId: 'brd-2', categoryId: 'birds', subjectKey: 'owl', title: 'Storybook Owl', headerBadge: 'Bird Page', guideText: 'Colour the wise owl’s tummy and tufted ears.', references: [{ label: 'Brown', hex: '#92400E' }, { label: 'Gold Eyes', hex: '#FACC15' }] },
    { templateId: 'brd-3', categoryId: 'birds', subjectKey: 'eagle', title: 'Soaring Eagle', headerBadge: 'Bird Page', guideText: 'Shade the wide outstretched wings soaring high.', references: [{ label: 'Brown', hex: '#92400E' }, { label: 'Gold Beak', hex: '#FACC15' }] },
    { templateId: 'brd-4', categoryId: 'birds', subjectKey: 'peacock', title: 'Fanned Peacock', headerBadge: 'Bird Page', guideText: 'Add vibrant jewel tones to every tail feather.', references: [{ label: 'Royal Blue', hex: '#2563EB' }, { label: 'Emerald', hex: '#22C55E' }] },
    { templateId: 'brd-5', categoryId: 'birds', subjectKey: 'penguin', title: 'Happy Penguin', headerBadge: 'Bird Page', guideText: 'Shade the penguin’s coat and warm webbed feet.', references: [{ label: 'Midnight', hex: '#0F172A' }, { label: 'Orange', hex: '#FB923C' }] },
    { templateId: 'brd-6', categoryId: 'birds', subjectKey: 'bluebird', title: 'Morning Bluebird', headerBadge: 'Bird Page', guideText: 'Colour the cheerful songbird and singing beak.', references: [{ label: 'Sky Blue', hex: '#38BDF8' }, { label: 'Wing Blue', hex: '#2563EB' }] },
  ],
  dinosaurs: [
    { templateId: 'din-1', categoryId: 'dinosaurs', subjectKey: 'stegosaurus', title: 'Stegosaurus', headerBadge: 'Dino Page', guideText: 'Colour the tall back plates and friendly grin.', references: [{ label: 'Dino Green', hex: '#22C55E' }, { label: 'Plate Gold', hex: '#FACC15' }] },
    { templateId: 'din-2', categoryId: 'dinosaurs', subjectKey: 'triceratops', title: 'Triceratops', headerBadge: 'Dino Page', guideText: 'Fill in the big neck frill and three smooth horns.', references: [{ label: 'Ocean Blue', hex: '#2563EB' }, { label: 'Light Blue', hex: '#38BDF8' }] },
    { templateId: 'din-3', categoryId: 'dinosaurs', subjectKey: 'brontosaurus', title: 'Long-Neck Bronto', headerBadge: 'Dino Page', guideText: 'Shade the long sweeping neck and long tail.', references: [{ label: 'Purple', hex: '#9333EA' }, { label: 'Mint Green', hex: '#22C55E' }] },
    { templateId: 'din-4', categoryId: 'dinosaurs', subjectKey: 'trex', title: 'Friendly T-Rex', headerBadge: 'Dino Page', guideText: 'Make this cheerful T-Rex bright green or orange.', references: [{ label: 'Leaf Green', hex: '#22C55E' }, { label: 'Warm Orange', hex: '#FB923C' }] },
    { templateId: 'din-5', categoryId: 'dinosaurs', subjectKey: 'pterodactyl', title: 'Sky Pterodactyl', headerBadge: 'Dino Page', guideText: 'Colour the wide gliding wings soaring above.', references: [{ label: 'Sky Blue', hex: '#38BDF8' }, { label: 'Coral', hex: '#EF4444' }] },
    { templateId: 'din-6', categoryId: 'dinosaurs', subjectKey: 'ankylosaurus', title: 'Armoured Ankylosaurus', headerBadge: 'Dino Page', guideText: 'Shade every bumpy shell plate and tail club.', references: [{ label: 'Brown', hex: '#92400E' }, { label: 'Gold', hex: '#FACC15' }] },
  ],
  animals: [
    { templateId: 'ani-1', categoryId: 'animals', subjectKey: 'cat', title: 'Curious Kitten', headerBadge: 'Animal Page', guideText: 'Colour the playful kitten with soft stripes or spots.', references: [{ label: 'Ginger', hex: '#FB923C' }, { label: 'Nose Pink', hex: '#F472B6' }] },
    { templateId: 'ani-2', categoryId: 'animals', subjectKey: 'lion', title: 'Gentle Lion', headerBadge: 'Animal Page', guideText: 'Shade the big fluffy mane in sunny gold tones.', references: [{ label: 'Golden', hex: '#FACC15' }, { label: 'Warm Amber', hex: '#FB923C' }] },
    { templateId: 'ani-3', categoryId: 'animals', subjectKey: 'elephant', title: 'Baby Elephant', headerBadge: 'Animal Page', guideText: 'Colour the big floppy ears and playful curved trunk.', references: [{ label: 'Cool Grey', hex: '#94A3B8' }, { label: 'Sky Blue', hex: '#38BDF8' }] },
    { templateId: 'ani-4', categoryId: 'animals', subjectKey: 'rabbit', title: 'Fluffy Bunny Rabbit', headerBadge: 'Animal Page', guideText: 'Shade the tall bunny ears and fluffy cottontail.', references: [{ label: 'Bunny Pink', hex: '#F472B6' }, { label: 'Soft Grey', hex: '#94A3B8' }] },
    { templateId: 'ani-5', categoryId: 'animals', subjectKey: 'tiger', title: 'Striped Tiger', headerBadge: 'Animal Page', guideText: 'Colour the bold jungle coat around every stripe.', references: [{ label: 'Orange', hex: '#FB923C' }, { label: 'Stripe Black', hex: '#0F172A' }] },
    { templateId: 'ani-6', categoryId: 'animals', subjectKey: 'giraffe', title: 'Tall Giraffe', headerBadge: 'Animal Page', guideText: 'Give every giraffe spot a warm golden-brown shade.', references: [{ label: 'Yellow', hex: '#FACC15' }, { label: 'Brown', hex: '#92400E' }] },
    { templateId: 'ani-7', categoryId: 'animals', subjectKey: 'puppy', title: 'Playful Puppy', headerBadge: 'Animal Page', guideText: 'Colour the floppy puppy ears and happy paws.', references: [{ label: 'Tan Brown', hex: '#92400E' }, { label: 'Collar Red', hex: '#EF4444' }] },
  ],
  flowers: [
    { templateId: 'flw-1', categoryId: 'flowers', subjectKey: 'daisy', title: 'Meadow Daisy', headerBadge: 'Flower Page', guideText: 'Shade each wide petal and smiling daisy center.', references: [{ label: 'Center Gold', hex: '#FACC15' }, { label: 'Stem Green', hex: '#22C55E' }] },
    { templateId: 'flw-2', categoryId: 'flowers', subjectKey: 'sunflower', title: 'Tall Sunflower', headerBadge: 'Flower Page', guideText: 'Colour all twelve petals in bright sunny yellows.', references: [{ label: 'Sunny Gold', hex: '#FACC15' }, { label: 'Seed Brown', hex: '#92400E' }] },
    { templateId: 'flw-3', categoryId: 'flowers', subjectKey: 'tulip', title: 'Spring Tulip', headerBadge: 'Flower Page', guideText: 'Fill the cupped tulip blossom and tall spring leaves.', references: [{ label: 'Tulip Red', hex: '#EF4444' }, { label: 'Leaf Green', hex: '#22C55E' }] },
    { templateId: 'flw-4', categoryId: 'flowers', subjectKey: 'rose', title: 'Garden Rose', headerBadge: 'Flower Page', guideText: 'Colour the swirling petals in pink, coral, or red.', references: [{ label: 'Rose Pink', hex: '#F472B6' }, { label: 'Green Leaf', hex: '#22C55E' }] },
    { templateId: 'flw-5', categoryId: 'flowers', subjectKey: 'lotus', title: 'Pond Lotus', headerBadge: 'Flower Page', guideText: 'Colour the gentle lily pad and folded lotus petals.', references: [{ label: 'Lotus Pink', hex: '#F472B6' }, { label: 'Pad Green', hex: '#22C55E' }] },
    { templateId: 'flw-6', categoryId: 'flowers', subjectKey: 'bluebell', title: 'Forest Bluebells', headerBadge: 'Flower Page', guideText: 'Shade the drooping bell blossoms woodland blue.', references: [{ label: 'Bluebell', hex: '#2563EB' }, { label: 'Stem Green', hex: '#22C55E' }] },
  ],
  vehicles: [
    { templateId: 'veh-1', categoryId: 'vehicles', subjectKey: 'car', title: 'Town Cruiser Car', headerBadge: 'Vehicle Page', guideText: 'Pick a shiny paint colour for the car body and wheels.', references: [{ label: 'Red Paint', hex: '#EF4444' }, { label: 'Window Blue', hex: '#38BDF8' }] },
    { templateId: 'veh-2', categoryId: 'vehicles', subjectKey: 'bus', title: 'Big City Bus', headerBadge: 'Vehicle Page', guideText: 'Colour the bright bus windows and round rubber tyres.', references: [{ label: 'Bus Yellow', hex: '#FACC15' }, { label: 'Tyre Black', hex: '#0F172A' }] },
    { templateId: 'veh-3', categoryId: 'vehicles', subjectKey: 'train', title: 'Steam Locomotive', headerBadge: 'Vehicle Page', guideText: 'Colour the engine cab, smokestack, and steam puffs.', references: [{ label: 'Engine Blue', hex: '#2563EB' }, { label: 'Cab Red', hex: '#EF4444' }] },
    { templateId: 'veh-4', categoryId: 'vehicles', subjectKey: 'aeroplane', title: 'Sky Aeroplane', headerBadge: 'Vehicle Page', guideText: 'Decorate the plane wings and round passenger windows.', references: [{ label: 'Sky Blue', hex: '#38BDF8' }, { label: 'Tail Red', hex: '#EF4444' }] },
    { templateId: 'veh-5', categoryId: 'vehicles', subjectKey: 'firetruck', title: 'Rescue Firetruck', headerBadge: 'Vehicle Page', guideText: 'Shade the flashing beacon, ladder, and red body.', references: [{ label: 'Fire Red', hex: '#EF4444' }, { label: 'Beacon Gold', hex: '#FACC15' }] },
    { templateId: 'veh-6', categoryId: 'vehicles', subjectKey: 'sailboat', title: 'Sunny Sailboat', headerBadge: 'Vehicle Page', guideText: 'Colour the crisp twin sails above rippling blue waves.', references: [{ label: 'Sail White', hex: '#FFFFFF' }, { label: 'Sea Blue', hex: '#2563EB' }] },
  ],
  space: [
    { templateId: 'spc-1', categoryId: 'space', subjectKey: 'rocket', title: 'Blasting Rocket', headerBadge: 'Space Page', guideText: 'Colour the space rocket hull, window, and bright blast.', references: [{ label: 'Rocket Red', hex: '#EF4444' }, { label: 'Flame Gold', hex: '#FACC15' }] },
    { templateId: 'spc-2', categoryId: 'space', subjectKey: 'planet', title: 'Ringed Planet', headerBadge: 'Space Page', guideText: 'Shade the giant planet craters and tilted orbital ring.', references: [{ label: 'Purple', hex: '#9333EA' }, { label: 'Ring Gold', hex: '#FACC15' }] },
    { templateId: 'spc-3', categoryId: 'space', subjectKey: 'astronaut', title: 'Friendly Astronaut', headerBadge: 'Space Page', guideText: 'Colour the puffy spacesuit, helmet visor, and boots.', references: [{ label: 'Visor Blue', hex: '#38BDF8' }, { label: 'Badge Red', hex: '#EF4444' }] },
    { templateId: 'spc-4', categoryId: 'space', subjectKey: 'moon', title: 'Crescent Moon', headerBadge: 'Space Page', guideText: 'Shade the sleepy crescent moon and neighbouring star.', references: [{ label: 'Moon Gold', hex: '#FACC15' }, { label: 'Space Blue', hex: '#2563EB' }] },
    { templateId: 'spc-5', categoryId: 'space', subjectKey: 'star', title: 'Shooting Star', headerBadge: 'Space Page', guideText: 'Colour the bright shooting star and glowing sky trail.', references: [{ label: 'Star Gold', hex: '#FACC15' }, { label: 'Trail Purple', hex: '#9333EA' }] },
    { templateId: 'spc-6', categoryId: 'space', subjectKey: 'rover', title: 'Moon Rover', headerBadge: 'Space Page', guideText: 'Shade the six-wheel space buggy exploring craters.', references: [{ label: 'Rover Blue', hex: '#2563EB' }, { label: 'Antenna Gold', hex: '#FACC15' }] },
  ],
  fish: [
    { templateId: 'fsh-1', categoryId: 'fish', subjectKey: 'reef-fish', title: 'Coral Reef Fish', headerBadge: 'Sea Page', guideText: 'Add bright tropical stripes to the reef fish and bubbles.', references: [{ label: 'Orange', hex: '#FB923C' }, { label: 'Aqua', hex: '#38BDF8' }] },
    { templateId: 'fsh-2', categoryId: 'fish', subjectKey: 'dolphin', title: 'Leaping Dolphin', headerBadge: 'Sea Page', guideText: 'Colour the graceful dolphin leaping over rolling waves.', references: [{ label: 'Dolphin Blue', hex: '#38BDF8' }, { label: 'Ocean Blue', hex: '#2563EB' }] },
    { templateId: 'fsh-3', categoryId: 'fish', subjectKey: 'turtle', title: 'Sea Turtle', headerBadge: 'Sea Page', guideText: 'Fill in every shell hexagon and gliding flipper.', references: [{ label: 'Sea Green', hex: '#22C55E' }, { label: 'Aqua Blue', hex: '#38BDF8' }] },
    { templateId: 'fsh-4', categoryId: 'fish', subjectKey: 'octopus', title: 'Smiling Octopus', headerBadge: 'Sea Page', guideText: 'Colour the big round octopus and curly arms.', references: [{ label: 'Purple', hex: '#9333EA' }, { label: 'Pink', hex: '#F472B6' }] },
    { templateId: 'fsh-5', categoryId: 'fish', subjectKey: 'whale', title: 'Gentle Blue Whale', headerBadge: 'Sea Page', guideText: 'Shade the gentle giant and splashing water fountain.', references: [{ label: 'Whale Blue', hex: '#2563EB' }, { label: 'Splash Aqua', hex: '#38BDF8' }] },
    { templateId: 'fsh-6', categoryId: 'fish', subjectKey: 'starfish', title: 'Beach Starfish', headerBadge: 'Sea Page', guideText: 'Give this cheerful tidepool starfish warm sandy hues.', references: [{ label: 'Coral Red', hex: '#EF4444' }, { label: 'Sun Gold', hex: '#FACC15' }] },
  ],
  fantasy: [
    { templateId: 'fan-1', categoryId: 'fantasy', subjectKey: 'dragon', title: 'Storybook Dragon', headerBadge: 'Fantasy Page', guideText: 'Colour the friendly wings, horns, and curving dragon tail.', references: [{ label: 'Dragon Green', hex: '#22C55E' }, { label: 'Wing Gold', hex: '#FACC15' }] },
    { templateId: 'fan-2', categoryId: 'fantasy', subjectKey: 'unicorn', title: 'Rainbow Unicorn', headerBadge: 'Fantasy Page', guideText: 'Design a colourful mane and sparkling horn.', references: [{ label: 'Magic Pink', hex: '#F472B6' }, { label: 'Gold Horn', hex: '#FACC15' }] },
    { templateId: 'fan-3', categoryId: 'fantasy', subjectKey: 'castle', title: 'Fairytale Castle', headerBadge: 'Fantasy Page', guideText: 'Shade the tall pointed roofs and stone drawbridge.', references: [{ label: 'Roof Purple', hex: '#9333EA' }, { label: 'Stone Grey', hex: '#94A3B8' }] },
    { templateId: 'fan-4', categoryId: 'fantasy', subjectKey: 'wand', title: 'Star Magic Wand', headerBadge: 'Fantasy Page', guideText: 'Brighten the giant wish star and twinkling sparkles.', references: [{ label: 'Star Gold', hex: '#FACC15' }, { label: 'Wand Purple', hex: '#9333EA' }] },
    { templateId: 'fan-5', categoryId: 'fantasy', subjectKey: 'wizard-hat', title: 'Starry Wizard Hat', headerBadge: 'Fantasy Page', guideText: 'Colour the tall crooked hat and shining star emblem.', references: [{ label: 'Wizard Blue', hex: '#2563EB' }, { label: 'Star Gold', hex: '#FACC15' }] },
    { templateId: 'fan-6', categoryId: 'fantasy', subjectKey: 'phoenix', title: 'Golden Phoenix', headerBadge: 'Fantasy Page', guideText: 'Fill the spreading wings with warm sunset shades.', references: [{ label: 'Flame Red', hex: '#EF4444' }, { label: 'Sun Gold', hex: '#FACC15' }] },
  ],
  school: [
    { templateId: 'sch-1', categoryId: 'school', subjectKey: 'open-book', title: 'Storybook Pages', headerBadge: 'School Page', guideText: 'Colour the open picture book and gold star sticker.', references: [{ label: 'Cover Blue', hex: '#2563EB' }, { label: 'Star Gold', hex: '#FACC15' }] },
    { templateId: 'sch-2', categoryId: 'school', subjectKey: 'pencil', title: 'Happy Art Pencil', headerBadge: 'School Page', guideText: 'Shade the wooden pencil tip, bright barrel, and pink eraser.', references: [{ label: 'Pencil Gold', hex: '#FACC15' }, { label: 'Eraser Pink', hex: '#F472B6' }] },
    { templateId: 'sch-3', categoryId: 'school', subjectKey: 'backpack', title: 'School Backpack', headerBadge: 'School Page', guideText: 'Design bright colours for the big pocket and straps.', references: [{ label: 'Pack Red', hex: '#EF4444' }, { label: 'Pocket Blue', hex: '#38BDF8' }] },
    { templateId: 'sch-4', categoryId: 'school', subjectKey: 'globe', title: 'Classroom World Globe', headerBadge: 'School Page', guideText: 'Colour green continents surrounded by wide blue oceans.', references: [{ label: 'Land Green', hex: '#22C55E' }, { label: 'Ocean Blue', hex: '#38BDF8' }] },
    { templateId: 'sch-5', categoryId: 'school', subjectKey: 'crayon-box', title: 'Crayon Box Trio', headerBadge: 'School Page', guideText: 'Pick three favourite shades for the tall crayons.', references: [{ label: 'Red', hex: '#EF4444' }, { label: 'Yellow', hex: '#FACC15' }] },
    { templateId: 'sch-6', categoryId: 'school', subjectKey: 'bus', title: 'Morning School Bus', headerBadge: 'School Page', guideText: 'Colour the cheerful yellow school bus ready for class.', references: [{ label: 'Bus Yellow', hex: '#FACC15' }, { label: 'Glass Blue', hex: '#38BDF8' }] },
  ],
  toys: [
    { templateId: 'toy-1', categoryId: 'toys', subjectKey: 'teddy', title: 'Cuddly Teddy Bear', headerBadge: 'Toy Page', guideText: 'Give this soft teddy bear warm cozy shading.', references: [{ label: 'Bear Brown', hex: '#92400E' }, { label: 'Nose Dark', hex: '#0F172A' }] },
    { templateId: 'toy-2', categoryId: 'toys', subjectKey: 'blocks', title: 'Wooden Toy Blocks', headerBadge: 'Toy Page', guideText: 'Colour each stacked wooden cube and playful shape.', references: [{ label: 'Red Block', hex: '#EF4444' }, { label: 'Blue Block', hex: '#2563EB' }] },
    { templateId: 'toy-3', categoryId: 'toys', subjectKey: 'ball', title: 'Bouncy Beach Ball', headerBadge: 'Toy Page', guideText: 'Fill every curved stripe with alternating bright shades.', references: [{ label: 'Red', hex: '#EF4444' }, { label: 'Yellow', hex: '#FACC15' }] },
    { templateId: 'toy-4', categoryId: 'toys', subjectKey: 'spinning-top', title: 'Classic Spinning Top', headerBadge: 'Toy Page', guideText: 'Colour the striped spinning top in bold bands.', references: [{ label: 'Purple', hex: '#9333EA' }, { label: 'Gold', hex: '#FACC15' }] },
    { templateId: 'toy-5', categoryId: 'toys', subjectKey: 'train', title: 'Wooden Toy Train', headerBadge: 'Toy Page', guideText: 'Shade the miniature playroom locomotive bright shades.', references: [{ label: 'Blue', hex: '#2563EB' }, { label: 'Red', hex: '#EF4444' }] },
    { templateId: 'toy-6', categoryId: 'toys', subjectKey: 'car', title: 'Toy Race Car', headerBadge: 'Toy Page', guideText: 'Colour the speedy wooden racer and big wheels.', references: [{ label: 'Orange', hex: '#FB923C' }, { label: 'Black', hex: '#0F172A' }] },
  ],
};

function getPoolForSelection(
  categoryId: BookCategoryId,
  mixedCategories: Exclude<BookCategoryId, 'mixed'>[]
): BookTemplate[] {
  if (categoryId !== 'mixed') {
    return CATEGORY_TEMPLATES[categoryId] || CATEGORY_TEMPLATES.alphabets;
  }
  const activeCats: Exclude<BookCategoryId, 'mixed'>[] =
    mixedCategories.length > 0 ? mixedCategories : ['dinosaurs', 'space'];
  const combined: BookTemplate[] = [];
  const maxLen = Math.max(...activeCats.map((c) => (CATEGORY_TEMPLATES[c] || []).length), 1);
  for (let i = 0; i < maxLen; i++) {
    for (const c of activeCats) {
      const list = CATEGORY_TEMPLATES[c];
      if (list && list[i]) {
        combined.push(list[i]);
      }
    }
  }
  return combined.length > 0 ? combined : CATEGORY_TEMPLATES.alphabets;
}

export function buildBookPages(
  categoryId: BookCategoryId,
  pageCount: number,
  mixedCategories: Exclude<BookCategoryId, 'mixed'>[] = ['dinosaurs', 'space']
): GeneratedBookPage[] {
  const pool = getPoolForSelection(categoryId, mixedCategories);
  const safeCount = Math.max(1, Math.min(26, Math.floor(pageCount || 6)));
  const pages: GeneratedBookPage[] = [];
  for (let i = 0; i < safeCount; i++) {
    const template = pool[i % pool.length];
    const variantIndex = Math.floor(i / pool.length) % 3;
    pages.push({
      pageNumber: i + 1,
      template,
      variantIndex,
      approved: false,
    });
  }
  return pages;
}

export function regenerateSinglePageInCategory(
  currentPage: GeneratedBookPage,
  categoryId: BookCategoryId,
  mixedCategories: Exclude<BookCategoryId, 'mixed'>[] = ['dinosaurs', 'space']
): GeneratedBookPage {
  const pool = getPoolForSelection(categoryId, mixedCategories);
  const currentIdx = pool.findIndex((t) => t.templateId === currentPage.template.templateId);
  const nextTemplate =
    pool.length > 1
      ? pool[(currentIdx >= 0 ? currentIdx + 1 : currentPage.pageNumber) % pool.length]
      : currentPage.template;
  const nextVariant = (currentPage.variantIndex + 1) % 3;

  return {
    pageNumber: currentPage.pageNumber,
    template: nextTemplate,
    variantIndex: nextVariant,
    approved: false,
    previousTemplate: currentPage.template,
    previousVariantIndex: currentPage.variantIndex,
  };
}
