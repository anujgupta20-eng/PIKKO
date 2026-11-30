import React from 'react';

const INK = '#1E1B4B';

export const NAV_AND_TOOL_ICONS = {
  home: (
    <g>
      <path d="M8 28 L32 10 L56 28 L52 32 L12 32 Z" fill="#FF5A5F" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="14" y="30" width="36" height="24" rx="5" fill="#FEF08A" stroke={INK} strokeWidth="3.5" />
      <rect x="25" y="39" width="14" height="15" rx="4" fill="#38BDF8" stroke={INK} strokeWidth="3" />
      <circle cx="24" cy="24" r="2.2" fill="#FFFFFF" />
      <circle cx="40" cy="24" r="2.2" fill="#FFFFFF" />
      <path d="M29 34 Q32 37 35 34" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  playground: (
    <g>
      <path
        d="M32 10 C17 10 8 20 8 33 C8 46 18 54 30 54 C35 54 38 50 38 46 C38 43 35 41 38 38 C41 35 47 38 52 35 C56 32 56 25 53 20 C48 13 40 10 32 10 Z"
        fill="#FDE68A"
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="25" r="4.5" fill="#FF5A5F" stroke={INK} strokeWidth="2.2" />
      <circle cx="31" cy="19" r="4.5" fill="#38BDF8" stroke={INK} strokeWidth="2.2" />
      <circle cx="43" cy="23" r="4.5" fill="#2EC4B6" stroke={INK} strokeWidth="2.2" />
      <circle cx="20" cy="39" r="4.5" fill="#9B5DE5" stroke={INK} strokeWidth="2.2" />
      <circle cx="47" cy="43" r="4" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
      <path d="M28 33 Q32 37 36 33" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <circle cx="29" cy="29" r="1.8" fill={INK} />
      <circle cx="35" cy="29" r="1.8" fill={INK} />
    </g>
  ),
  bookCreator: (
    <g>
      <path d="M10 16 Q21 12 32 18 L32 52 Q21 47 10 51 Z" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M54 16 Q43 12 32 18 L32 52 Q43 47 54 51 Z" fill="#E0F2FE" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="20" cy="30" r="2.2" fill={INK} />
      <circle cx="27" cy="30" r="2.2" fill={INK} />
      <path d="M20 36 Q23.5 40 27 36" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M40 27 L48 27 M40 34 L48 34 M40 41 L46 41" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" />
      <path d="M48 10 L50 14 L54 15 L50 17 L48 21 L46 17 L42 15 L46 14 Z" fill="#FACC15" stroke={INK} strokeWidth="2" />
    </g>
  ),
  myCreations: (
    <g>
      <rect x="10" y="14" width="44" height="38" rx="8" fill="#FDE047" stroke={INK} strokeWidth="3.5" />
      <rect x="16" y="20" width="32" height="24" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
      <path d="M32 23 L35 29 L41 30 L36.5 34 L37.5 40 L32 37 L26.5 40 L27.5 34 L23 30 L29 29 Z" fill="#F472B6" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="29" cy="32" r="1.4" fill={INK} />
      <circle cx="35" cy="32" r="1.4" fill={INK} />
    </g>
  ),
  shop: (
    <g>
      <path d="M22 22 C22 12 42 12 42 22" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M13 22 L51 22 L54 53 C54 55 52 57 49 57 L15 57 C12 57 10 55 10 53 Z" fill="#F472B6" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="25" cy="37" r="2.6" fill={INK} />
      <circle cx="39" cy="37" r="2.6" fill={INK} />
      <circle cx="20" cy="41" r="3" fill="#FDA4AF" />
      <circle cx="44" cy="41" r="3" fill="#FDA4AF" />
      <path d="M27 44 Q32 49 37 44" stroke={INK} strokeWidth="2.8" strokeLinecap="round" fill="none" />
    </g>
  ),
  account: (
    <g>
      <circle cx="32" cy="24" r="12" fill="#A78BFA" stroke={INK} strokeWidth="3.5" />
      <path d="M13 54 C13 42 51 42 51 54 Z" fill="#38BDF8" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="28" cy="23" r="2.2" fill={INK} />
      <circle cx="36" cy="23" r="2.2" fill={INK} />
      <path d="M28 28 Q32 32 36 28" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M46 14 C48 11 52 13 50 17 L46 21 L42 17 C40 13 44 11 46 14 Z" fill="#FF5A5F" stroke={INK} strokeWidth="2" />
    </g>
  ),
  crayon: (
    <g>
      <g transform="rotate(-35 32 32)">
        <rect x="23" y="18" width="18" height="36" rx="4" fill="#FF5A5F" stroke={INK} strokeWidth="3.5" />
        <path d="M23 18 L32 6 L41 18 Z" fill="#FF5A5F" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <rect x="23" y="25" width="18" height="6" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
        <circle cx="29" cy="38" r="1.8" fill={INK} />
        <circle cx="35" cy="38" r="1.8" fill={INK} />
        <path d="M29 43 Q32 46 35 43" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </g>
    </g>
  ),
  paintbrush: (
    <g>
      <g transform="rotate(35 32 32)">
        <rect x="27" y="26" width="10" height="30" rx="5" fill="#F59E0B" stroke={INK} strokeWidth="3.5" />
        <rect x="26" y="20" width="12" height="7" rx="2" fill="#CBD5E1" stroke={INK} strokeWidth="3" />
        <path d="M25 20 C24 10 32 6 35 6 C39 9 40 15 39 20 Z" fill="#3B82F6" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        <circle cx="30" cy="39" r="1.6" fill={INK} />
        <circle cx="34" cy="39" r="1.6" fill={INK} />
        <path d="M30 44 Q32 46 34 44" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
    </g>
  ),
  paintBucket: (
    <g>
      <path d="M18 20 C18 10 42 10 42 20" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M15 24 L45 24 L42 52 C42 54 40 56 37 56 L23 56 C20 56 18 54 18 52 Z" fill="#38BDF8" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M15 24 Q24 31 32 25 Q40 31 45 24 Q47 34 43 37 Q38 32 34 38 Q28 31 22 36 Q15 32 15 24 Z" fill="#F472B6" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <circle cx="26" cy="43" r="2" fill={INK} />
      <circle cx="35" cy="43" r="2" fill={INK} />
      <path d="M27 48 Q30.5 52 34 48" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </g>
  ),
  eraser: (
    <g>
      <g transform="rotate(-15 32 32)">
        <rect x="14" y="18" width="36" height="28" rx="7" fill="#F9A8D4" stroke={INK} strokeWidth="3.5" />
        <rect x="14" y="34" width="36" height="12" rx="4" fill="#93C5FD" stroke={INK} strokeWidth="3.5" />
        <circle cx="26" cy="26" r="2" fill={INK} />
        <circle cx="38" cy="26" r="2" fill={INK} />
        <path d="M29 30 Q32 33 35 30" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </g>
    </g>
  ),
  undo: (
    <g>
      <path d="M24 22 L12 31 L24 40" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 31 H39 C47 31 52 36 52 43 C52 49 47 53 40 53 H28" fill="none" stroke="#F59E0B" strokeWidth="7" strokeLinecap="round" />
      <path d="M14 31 H39 C47 31 52 36 52 43 C52 49 47 53 40 53 H28" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  redo: (
    <g>
      <path d="M40 22 L52 31 L40 40" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 31 H25 C17 31 12 36 12 43 C12 49 17 53 24 53 H36" fill="none" stroke="#2EC4B6" strokeWidth="7" strokeLinecap="round" />
      <path d="M50 31 H25 C17 31 12 36 12 43 C12 49 17 53 24 53 H36" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  save: (
    <g>
      <rect x="12" y="12" width="40" height="40" rx="8" fill="#A78BFA" stroke={INK} strokeWidth="3.5" />
      <rect x="20" y="12" width="24" height="14" rx="3" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
      <rect x="19" y="32" width="26" height="20" rx="4" fill="#FEF08A" stroke={INK} strokeWidth="3" />
      <circle cx="27" cy="40" r="1.8" fill={INK} />
      <circle cx="37" cy="40" r="1.8" fill={INK} />
      <path d="M29 45 Q32 48 35 45" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  download: (
    <g>
      <path d="M18 38 C11 38 8 32 10 26 C12 21 17 19 22 20 C25 13 36 11 42 17 C48 16 54 21 54 28 C54 34 49 38 44 38 Z" fill="#BAE6FD" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M32 28 V49 M24 42 L32 51 L40 42" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 28 V49 M24 42 L32 51 L40 42" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  print: (
    <g>
      <rect x="18" y="10" width="28" height="16" rx="4" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
      <rect x="10" y="22" width="44" height="22" rx="7" fill="#38BDF8" stroke={INK} strokeWidth="3.5" />
      <rect x="18" y="36" width="28" height="18" rx="4" fill="#FEF08A" stroke={INK} strokeWidth="3.5" />
      <circle cx="27" cy="44" r="1.8" fill={INK} />
      <circle cx="37" cy="44" r="1.8" fill={INK} />
      <path d="M29 48 Q32 51 35 48" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  music: (
    <g>
      <path d="M24 44 V18 L48 13 V39" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 24 L48 19" stroke="#F472B6" strokeWidth="5" strokeLinecap="round" />
      <circle cx="19" cy="46" r="8" fill="#FACC15" stroke={INK} strokeWidth="3.5" />
      <circle cx="43" cy="41" r="8" fill="#38BDF8" stroke={INK} strokeWidth="3.5" />
      <circle cx="17" cy="45" r="1.5" fill={INK} />
      <circle cx="21" cy="45" r="1.5" fill={INK} />
    </g>
  ),
  clear: (
    <g>
      <path d="M40 10 L46 16 L30 34 L24 28 Z" fill="#F59E0B" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M24 28 L30 34 L22 52 L10 42 Z" fill="#FDE047" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M44 38 L46 42 L50 43 L46 45 L44 49 L42 45 L38 43 L42 42 Z" fill="#38BDF8" stroke={INK} strokeWidth="2" />
      <circle cx="19" cy="40" r="1.6" fill={INK} />
      <circle cx="23" cy="43" r="1.6" fill={INK} />
    </g>
  ),
  safety: (
    <g>
      <path
        d="M32 9 L51 16 V31 C51 44 42 52 32 56 C22 52 13 44 13 31 V16 Z"
        fill="#34D399"
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="26" cy="27" r="2.2" fill={INK} />
      <circle cx="38" cy="27" r="2.2" fill={INK} />
      <path d="M27 33 Q32 37 37 33" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M24 41 L30 46 L41 37" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  ),
};
