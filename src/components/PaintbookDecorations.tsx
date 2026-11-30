import React from 'react';

const INK = '#1E1B4B';

export const PaintSplashDoodle: React.FC<{
  color?: string;
  className?: string;
}> = ({ color = '#FFD166', className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M40 12 C47 12 48 24 56 22 C63 20 69 29 62 36 C57 41 68 47 64 55 C60 63 48 56 44 65 C40 73 29 70 28 60 C27 52 16 58 13 49 C10 41 21 37 19 29 C17 20 27 16 33 21 C36 24 34 12 40 12 Z"
      fill={color}
      stroke={INK}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <circle cx="66" cy="16" r="4" fill={color} stroke={INK} strokeWidth="2.5" />
    <circle cx="13" cy="22" r="3" fill={color} stroke={INK} strokeWidth="2" />
  </svg>
);

export const PlayfulCrayonDoodle: React.FC<{
  color?: string;
  className?: string;
}> = ({ color = '#FF5A5F', className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none shrink-0 ${className}`}
    aria-hidden="true"
  >
    <g transform="rotate(-28 40 40)">
      <rect x="28" y="24" width="24" height="44" rx="5" fill={color} stroke={INK} strokeWidth="3.5" />
      <polygon points="28,24 40,6 52,24" fill={color} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="28" y="33" width="24" height="8" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
      <rect x="28" y="55" width="24" height="6" fill={INK} opacity="0.2" />
    </g>
  </svg>
);

export const RainbowArcDoodle: React.FC<{ className?: string }> = ({
  className = 'w-28 h-16',
}) => (
  <svg
    viewBox="0 0 140 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path d="M18 66 A52 52 0 0 1 122 66" stroke="#FF5A5F" strokeWidth="9" strokeLinecap="round" />
    <path d="M28 66 A42 42 0 0 1 112 66" stroke="#FFD166" strokeWidth="9" strokeLinecap="round" />
    <path d="M38 66 A32 32 0 0 1 102 66" stroke="#2EC4B6" strokeWidth="9" strokeLinecap="round" />
    <path d="M48 66 A22 22 0 0 1 92 66" stroke="#9B5DE5" strokeWidth="9" strokeLinecap="round" />
    <path
      d="M8 68 C8 60 16 56 22 60 C26 53 36 56 36 64 C40 66 38 72 30 72 H12 C8 72 8 70 8 68 Z"
      fill="#FFFFFF"
      stroke={INK}
      strokeWidth="2.5"
    />
    <path
      d="M102 68 C102 60 110 56 116 60 C120 53 130 56 130 64 C134 66 132 72 124 72 H106 C102 72 102 70 102 68 Z"
      fill="#FFFFFF"
      stroke={INK}
      strokeWidth="2.5"
    />
  </svg>
);

export const SparkleStarDoodle: React.FC<{
  color?: string;
  className?: string;
}> = ({ color = '#FACC15', className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M32 6 L39 22 L56 24 L43 35 L47 52 L32 43 L17 52 L21 35 L8 24 L25 22 Z"
      fill={color}
      stroke={INK}
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
  </svg>
);
