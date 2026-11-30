import React from 'react';

export type PikkoScenePose =
  | 'smiling'
  | 'jumping'
  | 'painting'
  | 'crayons'
  | 'coffee'
  | 'football'
  | 'classroom'
  | 'burger'
  | 'book'
  | 'backpack'
  | 'bicycle'
  | 'reading'
  | 'shopping'
  | 'birthday';

interface PikkoMascotProps {
  pose?: PikkoScenePose;
  className?: string;
}

/**
 * Canonical PIKKO Pencil Mascot Vector in 14 Lively Activity Poses
 * Preserves exact character identity:
 * - Yellow pencil body with subtle vertical ridges
 * - Pink eraser cap
 * - Lavender/purple ferrule cap holder with 3 rivets
 * - Large expressive blue eyes with eyelashes
 * - Pink cheeks & cheerful smiling mouth
 * - White gloves, dark legs, pink sneakers
 */
export const PikkoMascotSvg: React.FC<PikkoMascotProps> = ({
  pose = 'smiling',
  className = 'w-32 h-36',
}) => {
  const tilt =
    pose === 'jumping' || pose === 'football'
      ? '-rotate-6'
      : pose === 'bicycle'
      ? 'rotate-3'
      : '';

  return (
    <svg
      viewBox="0 0 240 265"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${tilt} transition-transform duration-200 select-none`}
      role="img"
      aria-label={`PIKKO pencil mascot ${pose}`}
    >
      {/* Background Props Behind Mascot (Classroom Desk, Backpack Straps, Bicycle Frame) */}
      {pose === 'backpack' && (
        <g>
          {/* Cute Teal Backpack worn behind PIKKO */}
          <rect x="48" y="88" width="144" height="86" rx="26" fill="#2EC4B6" stroke="#1E1B4B" strokeWidth="4" />
          <path d="M56 100 Q44 130 62 150" stroke="#0D9488" strokeWidth="6" strokeLinecap="round" />
          <path d="M184 100 Q196 130 178 150" stroke="#0D9488" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}

      {pose === 'bicycle' && (
        <g>
          {/* Bright Red Kid's Bicycle */}
          <circle cx="56" cy="222" r="28" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="4.5" />
          <circle cx="56" cy="222" r="16" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
          <circle cx="184" cy="222" r="28" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="4.5" />
          <circle cx="184" cy="222" r="16" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
          <path d="M56 222 L108 182 L162 182 L184 222 M108 182 L122 222 L56 222 M162 182 L152 152 H174" stroke="#FF5A5F" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* Left Arm & White Glove */}
      {pose === 'jumping' || pose === 'birthday' ? (
        <g>
          <path d="M72 115 Q45 90 36 68" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          <circle cx="34" cy="64" r="13" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      ) : pose === 'crayons' ? (
        <g>
          <path d="M72 122 Q44 118 38 102" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          <rect x="22" y="72" width="12" height="38" rx="3" transform="rotate(-18 22 72)" fill="#EF4444" stroke="#1E1B4B" strokeWidth="2.5" />
          <polygon points="20,74 32,70 24,58" fill="#EF4444" stroke="#1E1B4B" strokeWidth="2.5" />
          <circle cx="38" cy="100" r="12" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      ) : (
        <g>
          <path d="M72 124 Q46 114 38 98" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          <circle cx="36" cy="94" r="12" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      )}

      {/* Right Arm & White Glove */}
      {pose === 'painting' ? (
        <g>
          <path d="M168 122 Q194 114 202 94" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          <line x1="196" y1="108" x2="216" y2="56" stroke="#92400E" strokeWidth="6" strokeLinecap="round" />
          <path d="M211 58 L222 40 Q228 46 219 62 Z" fill="#3B82F6" stroke="#1E1B4B" strokeWidth="2.5" />
          <circle cx="202" cy="92" r="12" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      ) : pose === 'coffee' ? (
        <g>
          <path d="M168 126 Q192 124 198 106" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          {/* Warm Coffee Mug */}
          <path d="M214 88 H222 C226 88 228 92 228 96 C228 100 226 104 222 104 H214" fill="none" stroke="#1E1B4B" strokeWidth="3.5" />
          <rect x="188" y="82" width="26" height="28" rx="5" fill="#38BDF8" stroke="#1E1B4B" strokeWidth="3" />
          <path d="M196 72 Q194 76 197 79 M204 71 Q202 75 205 78" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="192" cy="102" r="11" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      ) : pose === 'burger' ? (
        <g>
          <path d="M168 126 Q190 120 194 102" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          {/* Yummy Cartoon Burger */}
          <path d="M180 88 C180 74 222 74 222 88 Z" fill="#FBBF24" stroke="#1E1B4B" strokeWidth="2.8" />
          <path d="M178 90 Q188 94 200 90 Q212 94 224 90" stroke="#22C55E" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="180" y="93" width="42" height="7" rx="3" fill="#92400E" stroke="#1E1B4B" strokeWidth="2.5" />
          <rect x="182" y="100" width="38" height="8" rx="4" fill="#FBBF24" stroke="#1E1B4B" strokeWidth="2.5" />
          <circle cx="192" cy="104" r="10" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.2" />
        </g>
      ) : pose === 'shopping' ? (
        <g>
          <path d="M168 126 Q192 122 198 106" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          {/* Shopping Bag */}
          <path d="M194 114 C194 104 214 104 214 114" fill="none" stroke="#1E1B4B" strokeWidth="3" />
          <rect x="184" y="114" width="40" height="44" rx="6" fill="#F472B6" stroke="#1E1B4B" strokeWidth="3.2" />
          <path d="M204 128 L207 134 L213 135 L208 139 L209 145 L204 142 L199 145 L200 139 L195 135 L201 134 Z" fill="#FDE047" stroke="#1E1B4B" strokeWidth="1.8" />
          <circle cx="198" cy="106" r="11" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      ) : pose === 'birthday' ? (
        <g>
          <path d="M168 124 Q192 116 196 98" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          {/* Birthday Cake with Lit Candle */}
          <rect x="180" y="96" width="44" height="24" rx="5" fill="#FBCFE8" stroke="#1E1B4B" strokeWidth="3" />
          <path d="M180 104 Q191 110 202 104 Q213 110 224 104" stroke="#F472B6" strokeWidth="4" fill="none" />
          <rect x="199" y="82" width="6" height="14" fill="#38BDF8" stroke="#1E1B4B" strokeWidth="2" />
          <path d="M202 72 Q207 78 202 82 Q197 78 202 72 Z" fill="#FACC15" stroke="#EA580C" strokeWidth="1.5" />
          <circle cx="194" cy="108" r="10" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.2" />
        </g>
      ) : (
        <g>
          <path d="M168 124 Q194 112 202 96" stroke="#1E1B4B" strokeWidth="7" strokeLinecap="round" />
          <circle cx="204" cy="92" r="12" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
        </g>
      )}

      {/* Dark Legs */}
      {pose === 'jumping' || pose === 'football' ? (
        <g>
          <path d="M100 192 Q88 214 76 222" stroke="#1E1B4B" strokeWidth="8" strokeLinecap="round" />
          <path d="M140 192 Q156 210 168 216" stroke="#1E1B4B" strokeWidth="8" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d="M102 192 L98 228" stroke="#1E1B4B" strokeWidth="8" strokeLinecap="round" />
          <path d="M138 192 L144 228" stroke="#1E1B4B" strokeWidth="8" strokeLinecap="round" />
        </g>
      )}

      {/* Pink Sneakers */}
      {pose === 'jumping' || pose === 'football' ? (
        <g>
          <g transform="translate(52, 212) rotate(-18)">
            <rect x="0" y="6" width="34" height="18" rx="9" fill="#F472B6" stroke="#1E1B4B" strokeWidth="3" />
            <path d="M2 20 H32" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g transform="translate(154, 206) rotate(14)">
            <rect x="0" y="6" width="34" height="18" rx="9" fill="#F472B6" stroke="#1E1B4B" strokeWidth="3" />
            <path d="M2 20 H32" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      ) : (
        <g>
          <g transform="translate(74, 222)">
            <rect x="0" y="4" width="36" height="18" rx="9" fill="#F472B6" stroke="#1E1B4B" strokeWidth="3" />
            <path d="M2 19 H34" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g transform="translate(130, 222)">
            <rect x="0" y="4" width="36" height="18" rx="9" fill="#F472B6" stroke="#1E1B4B" strokeWidth="3" />
            <path d="M2 19 H34" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      )}

      {/* Pink Eraser Cap */}
      <rect x="74" y="14" width="92" height="36" rx="16" fill="#F472B6" stroke="#1E1B4B" strokeWidth="4" />
      <path d="M84 24 Q120 18 156 24" stroke="#FBCFE8" strokeWidth="4" strokeLinecap="round" />

      {/* Lavender/Purple Ferrule Cap Holder with Rivets */}
      <rect x="71" y="44" width="98" height="22" rx="6" fill="#A78BFA" stroke="#1E1B4B" strokeWidth="4" />
      <line x1="75" y1="51" x2="165" y2="51" stroke="#DDD6FE" strokeWidth="2" />
      <circle cx="90" cy="56" r="3" fill="#DDD6FE" stroke="#1E1B4B" strokeWidth="1.5" />
      <circle cx="120" cy="56" r="3" fill="#DDD6FE" stroke="#1E1B4B" strokeWidth="1.5" />
      <circle cx="150" cy="56" r="3" fill="#DDD6FE" stroke="#1E1B4B" strokeWidth="1.5" />

      {/* Yellow Pencil Body */}
      <rect x="73" y="66" width="94" height="106" fill="#FACC15" stroke="#1E1B4B" strokeWidth="4" />
      <line x1="98" y1="68" x2="98" y2="168" stroke="#EAB308" strokeWidth="2.5" />
      <line x1="142" y1="68" x2="142" y2="168" stroke="#EAB308" strokeWidth="2.5" />

      {/* Wood Cone & Graphite Tip */}
      <path d="M73 172 L120 218 L167 172 Q152 162 138 172 Q120 162 102 172 Q88 162 73 172 Z" fill="#FDE68A" stroke="#1E1B4B" strokeWidth="4" strokeLinejoin="round" />
      <path d="M108 206 L120 218 L132 206 Q120 202 108 206 Z" fill="#78350F" stroke="#1E1B4B" strokeWidth="3.5" strokeLinejoin="round" />

      {/* Eyebrows */}
      <path d="M88 86 Q97 79 106 84" stroke="#1E1B4B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M134 84 Q143 79 152 86" stroke="#1E1B4B" strokeWidth="3.5" strokeLinecap="round" />

      {/* Large Expressive Blue Eyes */}
      <ellipse cx="99" cy="107" rx="14" ry="17" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
      <ellipse cx="101" cy="109" rx="9" ry="12" fill="#2563EB" />
      <ellipse cx="101" cy="110" rx="5.5" ry="7.5" fill="#0F172A" />
      <circle cx="96" cy="102" r="3.8" fill="#FFFFFF" />
      <circle cx="105" cy="114" r="1.8" fill="#FFFFFF" />
      <line x1="85" y1="98" x2="80" y2="93" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="88" y1="93" x2="85" y2="87" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />

      <ellipse cx="141" cy="107" rx="14" ry="17" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
      <ellipse cx="139" cy="109" rx="9" ry="12" fill="#2563EB" />
      <ellipse cx="139" cy="110" rx="5.5" ry="7.5" fill="#0F172A" />
      <circle cx="134" cy="102" r="3.8" fill="#FFFFFF" />
      <circle cx="143" cy="114" r="1.8" fill="#FFFFFF" />
      <line x1="155" y1="98" x2="160" y2="93" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="152" y1="93" x2="155" y2="87" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />

      {/* Pink Cheeks */}
      <ellipse cx="85" cy="126" rx="8.5" ry="5" fill="#FB7185" fillOpacity="0.7" />
      <ellipse cx="155" cy="126" rx="8.5" ry="5" fill="#FB7185" fillOpacity="0.7" />

      {/* Cheerful Smiling Mouth */}
      <path d="M107 132 Q120 152 133 132 Z" fill="#881337" stroke="#1E1B4B" strokeWidth="3" strokeLinejoin="round" />
      <path d="M112 140 Q120 136 128 140 Q123 146 117 146 Z" fill="#FB7185" />

      {/* Foreground Activity Props */}
      {pose === 'football' && (
        <g transform="translate(174, 198)">
          <circle cx="24" cy="24" r="22" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" />
          <polygon points="24,14 33,21 29,31 19,31 15,21" fill="#1E1B4B" />
          <line x1="24" y1="14" x2="24" y2="2" stroke="#1E1B4B" strokeWidth="2.5" />
          <line x1="33" y1="21" x2="44" y2="17" stroke="#1E1B4B" strokeWidth="2.5" />
          <line x1="15" y1="21" x2="4" y2="17" stroke="#1E1B4B" strokeWidth="2.5" />
        </g>
      )}

      {(pose === 'book' || pose === 'reading') && (
        <g transform="translate(66, 162)">
          <path d="M8 14 Q30 6 54 16 L54 58 Q30 48 8 56 Z" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M100 14 Q78 6 54 16 L54 58 Q78 48 100 56 Z" fill="#E0F2FE" stroke="#1E1B4B" strokeWidth="3.5" strokeLinejoin="round" />
          <line x1="64" y1="24" x2="88" y2="24" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" />
          <line x1="64" y1="34" x2="88" y2="34" stroke="#F472B6" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {pose === 'classroom' && (
        <g transform="translate(46, 174)">
          <rect x="6" y="14" width="136" height="14" rx="5" fill="#FDBA74" stroke="#1E1B4B" strokeWidth="3.5" />
          <line x1="22" y1="28" x2="22" y2="74" stroke="#B45309" strokeWidth="6" strokeLinecap="round" />
          <line x1="126" y1="28" x2="126" y2="74" stroke="#B45309" strokeWidth="6" strokeLinecap="round" />
          <rect x="44" y="2" width="58" height="12" rx="3" fill="#38BDF8" stroke="#1E1B4B" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
};
