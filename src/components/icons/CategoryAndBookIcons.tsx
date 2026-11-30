import React from 'react';

const INK = '#1E1B4B';

export const CATEGORY_AND_BOOK_ICONS = {
  animals: (
    <g>
      <polygon points="14,24 18,10 28,18" fill="#FB923C" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <polygon points="50,24 46,10 36,18" fill="#FB923C" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="32" cy="34" r="19" fill="#FDBA74" stroke={INK} strokeWidth="3.5" />
      <circle cx="25" cy="31" r="2.6" fill={INK} />
      <circle cx="39" cy="31" r="2.6" fill={INK} />
      <ellipse cx="32" cy="37" rx="3.5" ry="2.5" fill="#F43F5E" />
      <path d="M27 42 Q32 46 37 42" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  birds: (
    <g>
      <ellipse cx="30" cy="35" rx="18" ry="15" fill="#38BDF8" stroke={INK} strokeWidth="3.5" />
      <path d="M20 35 Q28 28 34 38 Q26 43 20 35 Z" fill="#BAE6FD" stroke={INK} strokeWidth="2.8" />
      <polygon points="47,30 57,34 47,38" fill="#FACC15" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="40" cy="29" r="2.5" fill={INK} />
      <circle cx="38" cy="34" r="2.6" fill="#FDA4AF" />
    </g>
  ),
  fish: (
    <g>
      <polygon points="44,32 56,21 56,43" fill="#FB923C" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <ellipse cx="28" cy="32" rx="18" ry="14" fill="#FDBA74" stroke={INK} strokeWidth="3.5" />
      <circle cx="19" cy="29" r="2.6" fill={INK} />
      <path d="M16 37 Q21 41 26 37" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <circle cx="10" cy="18" r="3" fill="#BAE6FD" stroke={INK} strokeWidth="2" />
      <circle cx="15" cy="12" r="2" fill="#BAE6FD" stroke={INK} strokeWidth="2" />
    </g>
  ),
  dinosaurs: (
    <g>
      <path d="M22 14 L27 8 L32 14 L38 9 L42 16" fill="#FACC15" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M14 38 C14 22 25 14 36 16 C45 18 49 26 47 36 C50 38 54 42 52 46 C48 50 40 48 36 48 L36 55 H28 V48 H22 V55 H15 V46 C14 43 14 41 14 38 Z" fill="#4ADE80" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="39" cy="25" r="2.4" fill={INK} />
      <path d="M35 31 Q40 35 44 31" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </g>
  ),
  fruits: (
    <g>
      <path d="M32 18 C22 13 12 22 14 36 C16 49 25 54 32 51 C39 54 48 49 50 36 C52 22 42 13 32 18 Z" fill="#FF5A5F" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M33 17 Q39 9 47 13 Q42 20 33 17 Z" fill="#22C55E" stroke={INK} strokeWidth="3" />
      <circle cx="25" cy="33" r="2.4" fill={INK} />
      <circle cx="39" cy="33" r="2.4" fill={INK} />
      <path d="M27 40 Q32 44 37 40" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  vegetables: (
    <g>
      <path d="M28 18 Q24 8 30 8 Q33 14 32 18 Q36 8 41 11 Q37 16 34 19" fill="#22C55E" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M21 24 C21 18 43 18 43 24 L35 53 C34 56 30 56 29 53 Z" fill="#FB923C" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="28" cy="30" r="2" fill={INK} />
      <circle cx="36" cy="30" r="2" fill={INK} />
      <path d="M29 36 Q32 39 35 36" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  flowers: (
    <g>
      <circle cx="32" cy="16" r="8" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="46" cy="26" r="8" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="40" cy="43" r="8" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="24" cy="43" r="8" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="18" cy="26" r="8" fill="#F472B6" stroke={INK} strokeWidth="3" />
      <circle cx="32" cy="31" r="11" fill="#FDE047" stroke={INK} strokeWidth="3.5" />
      <circle cx="28" cy="29" r="2" fill={INK} />
      <circle cx="36" cy="29" r="2" fill={INK} />
      <path d="M28 34 Q32 37 36 34" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  vehicles: (
    <g>
      <path d="M16 32 L22 18 H42 L48 32 Z" fill="#BAE6FD" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="10" y="30" width="44" height="16" rx="7" fill="#FF5A5F" stroke={INK} strokeWidth="3.5" />
      <circle cx="20" cy="47" r="6.5" fill="#475569" stroke={INK} strokeWidth="3" />
      <circle cx="44" cy="47" r="6.5" fill="#475569" stroke={INK} strokeWidth="3" />
      <circle cx="27" cy="36" r="1.8" fill={INK} />
      <circle cx="37" cy="36" r="1.8" fill={INK} />
      <path d="M29 40 Q32 43 35 40" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  space: (
    <g>
      <path d="M32 9 C42 18 44 33 40 44 H24 C20 33 22 18 32 9 Z" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M24 35 L14 45 L24 44 Z" fill="#FF5A5F" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 35 L50 45 L40 44 Z" fill="#FF5A5F" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="32" cy="26" r="6.5" fill="#38BDF8" stroke={INK} strokeWidth="3" />
      <path d="M28 45 L32 55 L36 45 Z" fill="#FACC15" stroke={INK} strokeWidth="2.5" />
    </g>
  ),
  fantasy: (
    <g>
      <path d="M32 10 L37 22 L50 24 L40 33 L43 46 L32 40 L21 46 L24 33 L14 24 L27 22 Z" fill="#A78BFA" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="28" cy="28" r="2" fill={INK} />
      <circle cx="36" cy="28" r="2" fill={INK} />
      <path d="M29 33 Q32 36 35 33" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  school: (
    <g>
      <path d="M22 18 C22 11 42 11 42 18" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="14" y="18" width="36" height="36" rx="10" fill="#3B82F6" stroke={INK} strokeWidth="3.5" />
      <rect x="20" y="34" width="24" height="14" rx="5" fill="#FACC15" stroke={INK} strokeWidth="3" />
      <circle cx="26" cy="26" r="2.2" fill="#FFFFFF" />
      <circle cx="38" cy="26" r="2.2" fill="#FFFFFF" />
      <path d="M28 30 Q32 33 36 30" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </g>
  ),
  toys: (
    <g>
      <rect x="14" y="30" width="18" height="18" rx="4" fill="#FF5A5F" stroke={INK} strokeWidth="3.2" />
      <rect x="32" y="30" width="18" height="18" rx="4" fill="#38BDF8" stroke={INK} strokeWidth="3.2" />
      <rect x="23" y="12" width="18" height="18" rx="4" fill="#FACC15" stroke={INK} strokeWidth="3.2" />
      <circle cx="29" cy="19" r="1.7" fill={INK} />
      <circle cx="35" cy="19" r="1.7" fill={INK} />
      <path d="M29 24 Q32 27 35 24" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  ),
  buildings: (
    <g>
      <rect x="14" y="24" width="36" height="30" rx="4" fill="#FDE68A" stroke={INK} strokeWidth="3.5" />
      <polygon points="10,24 20,10 28,24" fill="#F472B6" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <polygon points="26,24 32,12 38,24" fill="#A78BFA" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <polygon points="36,24 44,10 54,24" fill="#38BDF8" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M27 54 V40 C27 36 37 36 37 40 V54 Z" fill="#92400E" stroke={INK} strokeWidth="3" />
    </g>
  ),
  people: (
    <g>
      <circle cx="32" cy="24" r="14" fill="#FDBA74" stroke={INK} strokeWidth="3.5" />
      <path d="M18 22 C18 10 46 10 46 22 Q39 16 32 18 Q25 16 18 22 Z" fill="#78350F" stroke={INK} strokeWidth="3" />
      <circle cx="27" cy="24" r="2.2" fill={INK} />
      <circle cx="37" cy="24" r="2.2" fill={INK} />
      <path d="M27 30 Q32 34 37 30" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M18 54 C18 42 46 42 46 54 Z" fill="#2EC4B6" stroke={INK} strokeWidth="3.5" />
    </g>
  ),
  alphabetBook: (
    <g>
      <rect x="14" y="12" width="36" height="42" rx="6" fill="#FACC15" stroke={INK} strokeWidth="3.5" />
      <line x1="21" y1="12" x2="21" y2="54" stroke={INK} strokeWidth="3" />
      <text x="37" y="37" textAnchor="middle" fill={INK} fontWeight="800" fontSize="20" fontFamily="Fredoka, sans-serif">A</text>
      <path d="M31 44 Q36 48 41 44" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  numberBook: (
    <g>
      <rect x="14" y="12" width="36" height="42" rx="6" fill="#38BDF8" stroke={INK} strokeWidth="3.5" />
      <line x1="21" y1="12" x2="21" y2="54" stroke={INK} strokeWidth="3" />
      <text x="37" y="36" textAnchor="middle" fill="#FFFFFF" stroke={INK} strokeWidth="1" fontWeight="800" fontSize="14" fontFamily="Fredoka, sans-serif">123</text>
      <path d="M31 44 Q36 48 41 44" stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  ),
  animalBook: (
    <g>
      <rect x="14" y="12" width="36" height="42" rx="6" fill="#4ADE80" stroke={INK} strokeWidth="3.5" />
      <line x1="21" y1="12" x2="21" y2="54" stroke={INK} strokeWidth="3" />
      <circle cx="37" cy="36" r="5" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
      <circle cx="31" cy="27" r="2.5" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
      <circle cx="37" cy="25" r="2.5" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
      <circle cx="43" cy="27" r="2.5" fill="#FFFFFF" stroke={INK} strokeWidth="2" />
    </g>
  ),
  vehicleBook: (
    <g>
      <rect x="14" y="12" width="36" height="42" rx="6" fill="#FB923C" stroke={INK} strokeWidth="3.5" />
      <line x1="21" y1="12" x2="21" y2="54" stroke={INK} strokeWidth="3" />
      <circle cx="37" cy="33" r="8" fill="#FFFFFF" stroke={INK} strokeWidth="2.8" />
      <circle cx="37" cy="33" r="3" fill={INK} />
    </g>
  ),
  fantasyBook: (
    <g>
      <rect x="14" y="12" width="36" height="42" rx="6" fill="#C084FC" stroke={INK} strokeWidth="3.5" />
      <line x1="21" y1="12" x2="21" y2="54" stroke={INK} strokeWidth="3" />
      <path d="M37 22 L40 29 L47 30 L42 35 L43 42 L37 38 L31 42 L32 35 L27 30 L34 29 Z" fill="#FDE047" stroke={INK} strokeWidth="2.2" />
    </g>
  ),
  generateBook: (
    <g>
      <line x1="14" y1="50" x2="38" y2="26" stroke="#9333EA" strokeWidth="6" strokeLinecap="round" />
      <line x1="14" y1="50" x2="38" y2="26" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M41 10 L44 18 L52 21 L44 24 L41 32 L38 24 L30 21 L38 18 Z" fill="#FACC15" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <circle cx="22" cy="18" r="2.5" fill="#F472B6" />
      <circle cx="49" cy="38" r="2.5" fill="#38BDF8" />
    </g>
  ),
  regeneratePage: (
    <g>
      <path d="M46 24 A16 16 0 1 0 48 38" fill="none" stroke="#9333EA" strokeWidth="6" strokeLinecap="round" />
      <path d="M46 24 A16 16 0 1 0 48 38" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="49,14 51,27 38,25" fill="#FACC15" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="5" fill="#FDE047" stroke={INK} strokeWidth="2.5" />
    </g>
  ),
  preview: (
    <g>
      <circle cx="28" cy="28" r="14" fill="#E0F2FE" stroke={INK} strokeWidth="3.5" />
      <line x1="39" y1="39" x2="52" y2="52" stroke="#F59E0B" strokeWidth="7" strokeLinecap="round" />
      <line x1="39" y1="39" x2="52" y2="52" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="26" r="2" fill={INK} />
      <circle cx="32" cy="26" r="2" fill={INK} />
      <path d="M24 32 Q28 35 32 32" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </g>
  ),
  approve: (
    <g>
      <circle cx="32" cy="32" r="20" fill="#4ADE80" stroke={INK} strokeWidth="3.5" />
      <path d="M22 33 L29 40 L43 24" fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 33 L29 40 L43 24" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
};
