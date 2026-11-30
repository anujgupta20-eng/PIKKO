import React from 'react';

const INK = '#1E1B4B';

export const MARKETPLACE_ICONS = {
  tshirt: (
    <g>
      <path d="M20 14 L10 22 L15 31 L21 27 L21 52 H43 V27 L49 31 L54 22 L44 14 Q38 19 32 19 Q26 19 20 14 Z" fill="#38BDF8" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="28" cy="33" r="2" fill={INK} />
      <circle cx="36" cy="33" r="2" fill={INK} />
      <path d="M28 38 Q32 42 36 38" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </g>
  ),
  hoodie: (
    <g>
      <path d="M22 14 C22 9 42 9 42 14 L52 22 L47 33 L42 29 V52 H22 V29 L17 33 L12 22 Z" fill="#C084FC" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M24 41 H40 L42 50 H22 Z" fill="#E9D5FF" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <circle cx="28" cy="27" r="1.9" fill={INK} />
      <circle cx="36" cy="27" r="1.9" fill={INK} />
      <path d="M29 32 Q32 35 35 32" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  cap: (
    <g>
      <path d="M14 36 C14 21 24 14 34 14 C44 14 50 22 50 36 Z" fill="#FACC15" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M12 36 H54 C54 41 44 43 30 41 H14 Z" fill="#FF5A5F" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
      <circle cx="33" cy="13" r="3.5" fill="#38BDF8" stroke={INK} strokeWidth="2.5" />
      <circle cx="27" cy="27" r="1.9" fill={INK} />
      <circle cx="36" cy="27" r="1.9" fill={INK} />
      <path d="M29 31 Q31.5 34 34 31" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  ),
  mug: (
    <g>
      <path d="M43 24 H49 C53 24 55 28 55 32 C55 36 53 40 49 40 H43" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <rect x="14" y="19" width="30" height="33" rx="6" fill="#F472B6" stroke={INK} strokeWidth="3.5" />
      <circle cx="25" cy="33" r="2.2" fill={INK} />
      <circle cx="34" cy="33" r="2.2" fill={INK} />
      <path d="M26 39 Q29.5 43 33 39" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M24 10 Q22 14 25 16 M33 10 Q31 14 34 16" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  backpack: (
    <g>
      <path d="M24 16 C24 10 40 10 40 16" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="15" y="17" width="34" height="36" rx="11" fill="#2EC4B6" stroke={INK} strokeWidth="3.5" />
      <rect x="21" y="35" width="22" height="14" rx="5" fill="#FEF08A" stroke={INK} strokeWidth="3" />
      <circle cx="27" cy="26" r="2.1" fill={INK} />
      <circle cx="37" cy="26" r="2.1" fill={INK} />
      <path d="M28 30 Q32 33 36 30" stroke={INK} strokeWidth="2.3" strokeLinecap="round" fill="none" />
    </g>
  ),
  stickers: (
    <g>
      <path d="M32 10 L38 22 L51 24 L42 33 L44 46 L32 40 L20 46 L22 33 L13 24 L26 22 Z" fill="#FDE047" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="28" cy="28" r="2" fill={INK} />
      <circle cx="36" cy="28" r="2" fill={INK} />
      <path d="M29 33 Q32 36 35 33" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  notebook: (
    <g>
      <rect x="16" y="12" width="34" height="42" rx="6" fill="#FEF08A" stroke={INK} strokeWidth="3.5" />
      <path d="M12 20 H19 M12 28 H19 M12 36 H19 M12 44 H19" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="29" cy="30" r="2.1" fill={INK} />
      <circle cx="39" cy="30" r="2.1" fill={INK} />
      <path d="M30 36 Q34 40 38 36" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </g>
  ),
  stationery: (
    <g>
      <rect x="19" y="10" width="9" height="24" rx="2" fill="#FF5A5F" stroke={INK} strokeWidth="3" />
      <rect x="34" y="12" width="9" height="22" rx="2" fill="#38BDF8" stroke={INK} strokeWidth="3" />
      <path d="M16 28 H48 L44 53 H20 Z" fill="#A78BFA" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="27" cy="40" r="2" fill="#FFFFFF" />
      <circle cx="37" cy="40" r="2" fill="#FFFFFF" />
      <path d="M28 45 Q32 48 36 45" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" fill="none" />
    </g>
  ),
  cart: (
    <g>
      <path d="M10 16 H18 L24 41 H48 L53 23 H21" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 23 H53 L48 41 H24 Z" fill="#FDE047" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="27" cy="50" r="5" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="45" cy="50" r="5" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="33" cy="31" r="1.8" fill={INK} />
      <circle cx="41" cy="31" r="1.8" fill={INK} />
      <path d="M34 36 Q37 38 40 36" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  ),
  orders: (
    <g>
      <rect x="13" y="18" width="38" height="34" rx="6" fill="#FDBA74" stroke={INK} strokeWidth="3.5" />
      <line x1="32" y1="18" x2="32" y2="52" stroke="#FF5A5F" strokeWidth="5" />
      <line x1="13" y1="30" x2="51" y2="30" stroke={INK} strokeWidth="3" />
      <path d="M25 18 Q28 10 32 18 Q36 10 39 18" fill="none" stroke="#FF5A5F" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  ),
  delivery: (
    <g>
      <rect x="10" y="20" width="28" height="24" rx="5" fill="#38BDF8" stroke={INK} strokeWidth="3.5" />
      <path d="M38 26 H49 L54 34 V44 H38 Z" fill="#FACC15" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="20" cy="46" r="6" fill="#475569" stroke={INK} strokeWidth="3" />
      <circle cx="46" cy="46" r="6" fill="#475569" stroke={INK} strokeWidth="3" />
      <circle cx="20" cy="31" r="1.8" fill="#FFFFFF" />
      <circle cx="28" cy="31" r="1.8" fill="#FFFFFF" />
      <path d="M21 35 Q24 38 27 35" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
};
