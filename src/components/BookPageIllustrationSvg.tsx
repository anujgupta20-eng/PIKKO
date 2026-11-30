import React from 'react';

interface BookPageIllustrationSvgProps {
  subjectKey: string;
  title: string;
  countNumber?: number;
  complexity?: 'Easy' | 'Medium' | 'Detailed';
  variantIndex?: number;
  className?: string;
}

/**
 * Crisp black-and-white printable colouring line art for all 14 PIKKO book categories.
 * Every subjectKey in bookLibrary.ts maps directly to its own distinct enclosed-line illustration.
 */
export const BookPageIllustrationSvg: React.FC<BookPageIllustrationSvgProps> = ({
  subjectKey,
  title,
  countNumber,
  complexity = 'Easy',
  variantIndex = 0,
  className = 'w-56 h-44',
}) => {
  const sw = complexity === 'Easy' ? 4.8 : complexity === 'Medium' ? 4.2 : 3.6;

  // Background scene decorations that vary cleanly per variantIndex & complexity
  const renderSceneAccents = () => (
    <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw * 0.65} strokeLinecap="round" strokeLinejoin="round">
      {variantIndex === 1 && (
        <>
          <path d="M22 36 Q32 24 44 32 Q54 24 62 36 Q68 44 58 48 H26 Q16 44 22 36 Z" />
          <path d="M210 34 Q218 24 228 30 Q238 24 244 34 Q248 42 240 44 H212 Q204 42 210 34 Z" />
        </>
      )}
      {variantIndex === 2 && (
        <>
          <polygon points="34,20 37,28 45,28 39,33 41,41 34,36 27,41 29,33 23,28 31,28" />
          <polygon points="224,22 227,30 235,30 229,35 231,43 224,38 217,43 219,35 213,30 221,30" />
        </>
      )}
      {complexity === 'Detailed' && (
        <path d="M16 172 Q75 162 130 172 Q185 182 244 170" fill="none" strokeDasharray="none" />
      )}
    </g>
  );

  const renderCountItems = () => {
    const n = countNumber || 1;
    const positionsByCount: Record<number, [number, number][]> = {
      1: [[130, 96]],
      2: [
        [88, 96],
        [172, 96],
      ],
      3: [
        [68, 98],
        [130, 74],
        [192, 98],
      ],
      4: [
        [82, 68],
        [176, 68],
        [82, 134],
        [176, 134],
      ],
      5: [
        [64, 72],
        [130, 62],
        [196, 72],
        [94, 134],
        [166, 134],
      ],
      6: [
        [68, 68],
        [130, 68],
        [192, 68],
        [68, 132],
        [130, 132],
        [192, 132],
      ],
    };

    const coords = positionsByCount[Math.min(6, Math.max(1, n))];

    return (
      <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw * 0.8} strokeLinejoin="round" strokeLinecap="round">
        {coords.map(([cx, cy], i) => {
          if (subjectKey === 'count-sun') {
            return (
              <g key={i} transform={`translate(${cx}, ${cy})`}>
                <circle cx="0" cy="0" r="30" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <line
                    key={deg}
                    x1="0"
                    y1="-38"
                    x2="0"
                    y2="-50"
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle cx="-9" cy="-4" r="3" fill="#0F172A" />
                <circle cx="9" cy="-4" r="3" fill="#0F172A" />
                <path d="M-10 8 Q0 16 10 8" fill="none" />
              </g>
            );
          }
          if (subjectKey === 'count-apple') {
            return (
              <g key={i} transform={`translate(${cx}, ${cy})`}>
                <path d="M0 -18 C-22 -26 -34 -6 -30 14 C-26 32 -10 36 0 32 C10 36 26 32 30 14 C34 -6 22 -26 0 -18 Z" />
                <path d="M2 -20 Q16 -34 28 -24 Q18 -12 2 -20 Z" />
                <path d="M0 -18 Q-2 -30 5 -36" fill="none" />
              </g>
            );
          }
          if (subjectKey === 'count-star') {
            return (
              <g key={i} transform={`translate(${cx}, ${cy})`}>
                <polygon points="0,-28 8,-10 28,-8 13,5 17,24 0,14 -17,24 -13,5 -28,-8 -8,-10" />
              </g>
            );
          }
          if (subjectKey === 'count-fish') {
            return (
              <g key={i} transform={`translate(${cx}, ${cy})`}>
                <polygon points="18,0 34,-14 34,14" />
                <ellipse cx="-4" cy="0" rx="26" ry="16" />
                <circle cx="-18" cy="-4" r="3" fill="#0F172A" />
                <path d="M-8 -12 Q-2 0 -8 12" fill="none" />
              </g>
            );
          }
          if (subjectKey === 'count-balloon') {
            return (
              <g key={i} transform={`translate(${cx}, ${cy})`}>
                <ellipse cx="0" cy="-6" rx="18" ry="23" />
                <polygon points="0,17 -5,23 5,23" />
                <path d="M0 23 Q-5 34 2 44" fill="none" />
              </g>
            );
          }
          // count-flower
          return (
            <g key={i} transform={`translate(${cx}, ${cy})`}>
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <ellipse key={deg} cx="0" cy="-16" rx="7" ry="11" transform={`rotate(${deg})`} />
              ))}
              <circle cx="0" cy="0" r="9" />
            </g>
          );
        })}
      </g>
    );
  };

  const renderSubject = () => {
    if (subjectKey.startsWith('count-')) {
      return renderCountItems();
    }

    switch (subjectKey) {
      // --- FRUITS & ALPHABET OBJECTS ---
      case 'apple':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M130 56 C82 38 48 74 56 124 C63 162 104 174 130 164 C156 174 197 162 204 124 C212 74 178 38 130 56 Z" />
            <path d="M132 52 Q162 22 188 38 Q166 64 132 52 Z" />
            <path d="M130 56 Q126 30 138 18" fill="none" />
            {complexity !== 'Easy' && <path d="M78 96 Q74 114 82 128" fill="none" />}
          </g>
        );
      case 'banana':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M56 138 C108 164 184 128 202 44 C208 26 188 20 182 36 C166 96 108 122 56 114 C40 112 40 132 56 138 Z" />
            <path d="M84 144 C132 162 192 132 208 58" fill="none" />
            <path d="M192 32 L202 18" fill="none" />
          </g>
        );
      case 'orange':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="130" cy="108" r="56" />
            <path d="M130 52 Q164 24 188 42 Q164 64 130 52 Z" />
            <path d="M130 52 L130 34" fill="none" />
            <circle cx="110" cy="88" r="3" fill="#0F172A" />
            <circle cx="150" cy="96" r="3" fill="#0F172A" />
            <circle cx="122" cy="126" r="3" fill="#0F172A" />
          </g>
        );
      case 'grapes':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M130 22 L130 48" fill="none" />
            <path d="M130 36 Q160 16 178 34 Q156 54 130 36 Z" />
            <circle cx="102" cy="68" r="19" />
            <circle cx="130" cy="68" r="19" />
            <circle cx="158" cy="68" r="19" />
            <circle cx="115" cy="96" r="19" />
            <circle cx="145" cy="96" r="19" />
            <circle cx="130" cy="124" r="19" />
            <circle cx="130" cy="150" r="17" />
          </g>
        );
      case 'strawberry':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M130 164 C90 150 68 96 86 64 C100 46 160 46 174 64 C192 96 170 150 130 164 Z" />
            <path d="M84 62 Q104 42 130 56 Q156 42 176 62 Q154 72 130 66 Q106 72 84 62 Z" />
            <path d="M130 50 L130 28" fill="none" />
            <circle cx="110" cy="92" r="2.5" fill="#0F172A" />
            <circle cx="148" cy="92" r="2.5" fill="#0F172A" />
            <circle cx="130" cy="112" r="2.5" fill="#0F172A" />
            <circle cx="114" cy="130" r="2.5" fill="#0F172A" />
            <circle cx="146" cy="130" r="2.5" fill="#0F172A" />
          </g>
        );
      case 'watermelon':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M44 74 A88 88 0 0 0 216 74 Z" />
            <path d="M60 74 A72 72 0 0 0 200 74" fill="none" />
            <ellipse cx="102" cy="100" rx="3" ry="5" fill="#0F172A" />
            <ellipse cx="130" cy="112" rx="3" ry="5" fill="#0F172A" />
            <ellipse cx="158" cy="100" rx="3" ry="5" fill="#0F172A" />
          </g>
        );

      // --- VEGETABLES ---
      case 'carrot':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M130 56 Q106 24 94 34 Q108 54 126 58 Z" />
            <path d="M130 56 Q130 16 144 26 Q142 52 130 58 Z" />
            <path d="M134 56 Q162 28 170 40 Q152 56 134 58 Z" />
            <path d="M98 62 Q130 52 162 62 L134 170 Q130 178 126 170 Z" />
            <line x1="108" y1="88" x2="128" y2="88" />
            <line x1="132" y1="112" x2="148" y2="112" />
            <line x1="116" y1="136" x2="132" y2="136" />
          </g>
        );
      case 'tomato':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="130" cy="114" rx="64" ry="52" />
            <polygon points="130,44 138,60 156,56 144,68 152,82 130,72 108,82 116,68 104,56 122,60" />
            <path d="M130 56 L130 34" fill="none" />
            <path d="M84 96 Q78 112 86 126" fill="none" />
          </g>
        );
      case 'pumpkin':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M122 52 Q122 26 144 24 Q142 44 138 54 Z" />
            <ellipse cx="86" cy="112" rx="34" ry="50" />
            <ellipse cx="174" cy="112" rx="34" ry="50" />
            <ellipse cx="130" cy="112" rx="36" ry="54" />
            <circle cx="116" cy="104" r="4" fill="#0F172A" />
            <circle cx="144" cy="104" r="4" fill="#0F172A" />
            <path d="M116 122 Q130 134 144 122" fill="none" />
          </g>
        );
      case 'broccoli':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M112 104 L104 166 Q130 174 156 166 L148 104 Z" />
            <circle cx="88" cy="84" r="28" />
            <circle cx="172" cy="84" r="28" />
            <circle cx="110" cy="56" r="28" />
            <circle cx="150" cy="56" r="28" />
            <circle cx="130" cy="82" r="30" />
          </g>
        );
      case 'corn':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="130" cy="94" rx="28" ry="62" />
            <line x1="106" y1="68" x2="154" y2="68" />
            <line x1="104" y1="92" x2="156" y2="92" />
            <line x1="106" y1="116" x2="154" y2="116" />
            <line x1="120" y1="36" x2="120" y2="148" />
            <line x1="140" y1="36" x2="140" y2="148" />
            <path d="M100 100 Q72 132 126 168 Q112 132 100 100 Z" />
            <path d="M160 100 Q188 132 134 168 Q148 132 160 100 Z" />
          </g>
        );
      case 'potato':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M62 114 C58 76 92 48 134 52 C178 56 206 84 200 118 C194 152 154 166 116 160 C82 156 64 140 62 114 Z" />
            <circle cx="110" cy="96" r="4" fill="#0F172A" />
            <circle cx="146" cy="96" r="4" fill="#0F172A" />
            <path d="M116 114 Q128 124 140 114" fill="none" />
            <circle cx="88" cy="126" r="3" />
            <circle cx="172" cy="84" r="3" />
          </g>
        );

      // --- BIRDS ---
      case 'parrot':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M96 132 L78 176 L108 168 Z" />
            <ellipse cx="126" cy="108" rx="34" ry="44" />
            <circle cx="130" cy="54" r="24" />
            <path d="M150 48 Q174 52 166 72 Q154 66 148 64 Z" />
            <circle cx="136" cy="48" r="4" fill="#0F172A" />
            <path d="M100 94 Q138 92 140 132 Q106 138 100 94 Z" />
            <line x1="60" y1="154" x2="196" y2="154" />
          </g>
        );
      case 'owl':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <polygon points="88,48 96,24 112,42" />
            <polygon points="172,48 164,24 148,42" />
            <ellipse cx="130" cy="104" rx="48" ry="56" />
            <circle cx="110" cy="78" r="16" />
            <circle cx="150" cy="78" r="16" />
            <circle cx="110" cy="78" r="5" fill="#0F172A" />
            <circle cx="150" cy="78" r="5" fill="#0F172A" />
            <polygon points="122,90 138,90 130,106" />
            <ellipse cx="130" cy="130" rx="26" ry="22" />
            <path d="M84 96 Q68 124 90 140" fill="none" />
            <path d="M176 96 Q192 124 170 140" fill="none" />
          </g>
        );
      case 'eagle':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M114 96 Q54 46 36 84 Q66 112 110 116 Z" />
            <path d="M146 96 Q206 46 224 84 Q194 112 150 116 Z" />
            <ellipse cx="130" cy="118" rx="28" ry="38" />
            <circle cx="130" cy="68" r="22" />
            <path d="M148 64 Q172 68 164 82 Q152 76 146 74 Z" />
            <circle cx="136" cy="64" r="3.5" fill="#0F172A" />
            <polygon points="116,152 130,174 144,152" />
          </g>
        );
      case 'peacock':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            {[-60, -35, -12, 12, 35, 60].map((deg) => (
              <g key={deg} transform={`translate(130, 124) rotate(${deg})`}>
                <ellipse cx="0" cy="-64" rx="16" ry="44" />
                <circle cx="0" cy="-84" r="7" />
              </g>
            ))}
            <ellipse cx="130" cy="134" rx="24" ry="32" />
            <circle cx="130" cy="92" r="16" />
            <polygon points="144,88 158,92 144,96" />
            <circle cx="135" cy="88" r="3" fill="#0F172A" />
            <line x1="124" y1="76" x2="118" y2="62" />
            <line x1="132" y1="76" x2="134" y2="60" />
          </g>
        );
      case 'penguin':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="130" cy="108" rx="44" ry="56" />
            <ellipse cx="130" cy="116" rx="28" ry="40" />
            <circle cx="116" cy="76" r="4" fill="#0F172A" />
            <circle cx="144" cy="76" r="4" fill="#0F172A" />
            <polygon points="122,86 138,86 130,98" />
            <path d="M86 98 Q64 118 84 136 Z" />
            <path d="M174 98 Q196 118 176 136 Z" />
            <ellipse cx="110" cy="166" rx="14" ry="7" />
            <ellipse cx="150" cy="166" rx="14" ry="7" />
          </g>
        );
      case 'bluebird':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <polygon points="78,118 42,104 54,132" />
            <ellipse cx="122" cy="116" rx="42" ry="32" />
            <circle cx="156" cy="84" r="24" />
            <polygon points="178,80 198,86 178,92" />
            <circle cx="164" cy="80" r="4" fill="#0F172A" />
            <path d="M100 108 Q128 96 136 124 Q108 134 100 108 Z" />
            <line x1="114" y1="148" x2="110" y2="168" />
            <line x1="134" y1="148" x2="138" y2="168" />
          </g>
        );

      // --- DINOSAURS ---
      case 'stegosaurus':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <polygon points="94,78 106,46 122,72" />
            <polygon points="120,72 134,38 148,70" />
            <polygon points="146,74 162,48 172,82" />
            <path d="M72 126 Q70 72 134 72 Q188 72 192 124 L224 112 L192 138 L86 138 Z" />
            <circle cx="62" cy="108" r="20" />
            <circle cx="56" cy="102" r="3.5" fill="#0F172A" />
            <path d="M48 116 Q56 122 64 116" fill="none" />
            <rect x="92" y="136" width="20" height="30" rx="6" />
            <rect x="150" y="136" width="20" height="30" rx="6" />
          </g>
        );
      case 'triceratops':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="146" cy="118" rx="54" ry="34" />
            <path d="M198 118 L234 112 L196 134 Z" />
            <ellipse cx="94" cy="94" rx="22" ry="34" transform="rotate(-20 94 94)" />
            <ellipse cx="74" cy="112" rx="28" ry="20" />
            <polygon points="74,94 42,74 68,104" />
            <polygon points="52,108 32,96 50,118" />
            <circle cx="72" cy="106" r="3.5" fill="#0F172A" />
            <rect x="108" y="144" width="20" height="26" rx="6" />
            <rect x="160" y="144" width="20" height="26" rx="6" />
          </g>
        );
      case 'brontosaurus':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M84 120 Q84 44 62 34 Q42 30 42 46 Q44 60 66 56 Q68 100 72 136 L176 138 L224 126 L180 148 L72 148 Z" />
            <ellipse cx="132" cy="116" rx="52" ry="32" />
            <circle cx="52" cy="40" r="3.5" fill="#0F172A" />
            <rect x="92" y="142" width="20" height="28" rx="6" />
            <rect x="148" y="142" width="20" height="28" rx="6" />
          </g>
        );
      case 'trex':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M110 116 L188 136 L138 148 Z" />
            <ellipse cx="118" cy="118" rx="36" ry="38" />
            <path d="M98 42 Q146 34 152 62 Q152 84 108 82 Q92 80 98 42 Z" />
            <circle cx="134" cy="54" r="4" fill="#0F172A" />
            <path d="M126 70 Q142 74 150 68" fill="none" />
            <path d="M148 106 L168 112" fill="none" />
            <rect x="98" y="148" width="20" height="26" rx="6" />
            <rect x="128" y="148" width="20" height="26" rx="6" />
          </g>
        );
      case 'pterodactyl':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M114 96 L38 56 L66 116 Z" />
            <path d="M146 96 L222 56 L194 116 Z" />
            <ellipse cx="130" cy="112" rx="22" ry="32" />
            <polygon points="118,84 130,44 142,84" />
            <polygon points="130,68 176,78 130,86" />
            <circle cx="132" cy="74" r="3.5" fill="#0F172A" />
          </g>
        );
      case 'ankylosaurus':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M188 124 L224 118" fill="none" />
            <circle cx="228" cy="118" r="10" />
            <path d="M68 132 Q80 68 138 70 Q192 72 196 132 Z" />
            <ellipse cx="58" cy="118" rx="22" ry="18" />
            <circle cx="52" cy="114" r="3.5" fill="#0F172A" />
            <circle cx="110" cy="96" r="7" />
            <circle cx="138" cy="92" r="7" />
            <circle cx="164" cy="98" r="7" />
            <rect x="90" y="132" width="18" height="26" rx="5" />
            <rect x="156" y="132" width="18" height="26" rx="5" />
          </g>
        );

      // --- ANIMALS ---
      case 'cat':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M158 148 Q198 138 192 104" fill="none" />
            <ellipse cx="126" cy="140" rx="34" ry="26" />
            <polygon points="88,64 98,26 120,52" />
            <polygon points="164,64 154,26 132,52" />
            <circle cx="126" cy="84" r="38" />
            <circle cx="112" cy="78" r="4" fill="#0F172A" />
            <circle cx="140" cy="78" r="4" fill="#0F172A" />
            <polygon points="122,88 130,88 126,93" fill="#0F172A" />
            <path d="M114 98 Q126 106 138 98" fill="none" />
            <line x1="78" y1="84" x2="100" y2="88" />
            <line x1="174" y1="84" x2="152" y2="88" />
          </g>
        );
      case 'lion':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="152" cy="134" rx="44" ry="28" />
            <path d="M194 128 Q220 118 214 98" fill="none" />
            <circle cx="96" cy="84" r="46" />
            <circle cx="96" cy="84" r="30" />
            <circle cx="84" cy="78" r="4" fill="#0F172A" />
            <circle cx="108" cy="78" r="4" fill="#0F172A" />
            <polygon points="90,88 102,88 96,95" fill="#0F172A" />
            <path d="M84 100 Q96 108 108 100" fill="none" />
            <rect x="116" y="152" width="16" height="20" rx="5" />
            <rect x="164" y="152" width="16" height="20" rx="5" />
          </g>
        );
      case 'elephant':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="154" cy="118" rx="48" ry="38" />
            <ellipse cx="116" cy="84" rx="30" ry="36" />
            <circle cx="88" cy="84" r="30" />
            <path d="M62 90 Q34 100 42 132 Q48 144 60 132 Q54 114 70 104" />
            <circle cx="78" cy="76" r="4" fill="#0F172A" />
            <rect x="116" y="144" width="20" height="28" rx="6" />
            <rect x="166" y="144" width="20" height="28" rx="6" />
          </g>
        );
      case 'rabbit':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="112" cy="48" rx="12" ry="32" transform="rotate(-10 112 48)" />
            <ellipse cx="148" cy="48" rx="12" ry="32" transform="rotate(10 148 48)" />
            <ellipse cx="130" cy="136" rx="36" ry="30" />
            <circle cx="130" cy="88" r="30" />
            <circle cx="118" cy="82" r="4" fill="#0F172A" />
            <circle cx="142" cy="82" r="4" fill="#0F172A" />
            <polygon points="125,92 135,92 130,98" fill="#0F172A" />
            <path d="M120 102 Q130 110 140 102" fill="none" />
            <circle cx="170" cy="142" r="11" />
          </g>
        );
      case 'tiger':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="148" cy="132" rx="46" ry="28" />
            <circle cx="96" cy="86" r="34" />
            <circle cx="72" cy="60" r="10" />
            <circle cx="120" cy="60" r="10" />
            <circle cx="84" cy="80" r="4" fill="#0F172A" />
            <circle cx="108" cy="80" r="4" fill="#0F172A" />
            <polygon points="90,90 102,90 96,97" fill="#0F172A" />
            <line x1="134" y1="108" x2="138" y2="128" />
            <line x1="154" y1="108" x2="158" y2="128" />
            <line x1="172" y1="112" x2="174" y2="130" />
            <rect x="116" y="150" width="16" height="22" rx="5" />
            <rect x="164" y="150" width="16" height="22" rx="5" />
          </g>
        );
      case 'giraffe':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="86" y="54" width="22" height="72" rx="8" />
            <ellipse cx="144" cy="126" rx="44" ry="26" />
            <ellipse cx="96" cy="46" rx="22" ry="16" />
            <line x1="90" y1="30" x2="86" y2="18" />
            <line x1="104" y1="30" x2="108" y2="18" />
            <circle cx="88" cy="42" r="3.5" fill="#0F172A" />
            <circle cx="130" cy="122" r="7" />
            <circle cx="156" cy="128" r="8" />
            <circle cx="97" cy="82" r="5" />
            <rect x="114" y="144" width="14" height="30" rx="4" />
            <rect x="162" y="144" width="14" height="30" rx="4" />
          </g>
        );
      case 'puppy':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="148" cy="134" rx="40" ry="26" />
            <ellipse cx="74" cy="88" rx="12" ry="24" transform="rotate(14 74 88)" />
            <ellipse cx="122" cy="88" rx="12" ry="24" transform="rotate(-14 122 88)" />
            <circle cx="98" cy="82" r="28" />
            <circle cx="88" cy="76" r="4" fill="#0F172A" />
            <circle cx="108" cy="76" r="4" fill="#0F172A" />
            <ellipse cx="98" cy="88" rx="6" ry="4" fill="#0F172A" />
            <path d="M88 96 Q98 104 108 96" fill="none" />
            <rect x="118" y="150" width="15" height="22" rx="5" />
            <rect x="162" y="150" width="15" height="22" rx="5" />
          </g>
        );

      // --- FLOWERS ---
      case 'daisy':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="130" y1="106" x2="130" y2="176" />
            <path d="M130 146 Q160 132 168 148 Q150 162 130 146 Z" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <ellipse key={deg} cx="130" cy="46" rx="14" ry="26" transform={`rotate(${deg} 130 82)`} />
            ))}
            <circle cx="130" cy="82" r="20" />
          </g>
        );
      case 'sunflower':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="130" y1="110" x2="130" y2="176" />
            <path d="M130 148 Q100 134 90 150 Q108 164 130 148 Z" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <ellipse key={deg} cx="130" cy="40" rx="10" ry="24" transform={`rotate(${deg} 130 82)`} />
            ))}
            <circle cx="130" cy="82" r="26" />
            <circle cx="122" cy="76" r="2.5" fill="#0F172A" />
            <circle cx="138" cy="76" r="2.5" fill="#0F172A" />
            <circle cx="130" cy="88" r="2.5" fill="#0F172A" />
          </g>
        );
      case 'tulip':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="130" y1="114" x2="130" y2="176" />
            <path d="M130 168 Q94 140 84 118 Q106 126 130 156 Z" />
            <path d="M130 168 Q166 140 176 118 Q154 126 130 156 Z" />
            <path d="M90 54 C86 102 104 116 130 116 C156 116 174 102 170 54 L150 74 L130 46 L110 74 Z" />
          </g>
        );
      case 'rose':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="130" y1="112" x2="130" y2="176" />
            <path d="M130 146 Q162 132 168 148 Q150 162 130 146 Z" />
            <path d="M90 66 C84 104 106 118 130 118 C154 118 176 104 170 66 C164 40 96 40 90 66 Z" />
            <path d="M116 74 C116 60 144 60 144 74 C144 90 110 90 110 70 C110 48 154 48 154 74" fill="none" />
          </g>
        );
      case 'lotus':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="130" cy="148" rx="84" ry="20" />
            <path d="M130 42 Q154 84 130 132 Q106 84 130 42 Z" />
            <path d="M92 60 Q122 86 126 132 Q88 112 92 60 Z" />
            <path d="M168 60 Q138 86 134 132 Q172 112 168 60 Z" />
          </g>
        );
      case 'bluebell':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M108 174 Q102 64 164 48" fill="none" />
            <path d="M124 62 Q104 82 114 104 L126 98 L138 104 Q146 82 124 62 Z" />
            <path d="M158 58 Q144 78 152 98 L164 92 L176 98 Q180 76 158 58 Z" />
            <path d="M112 168 Q82 146 82 122 Q102 132 112 168 Z" />
          </g>
        );

      // --- VEHICLES & SCHOOL BUS ---
      case 'car':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M46 116 L66 74 Q82 62 128 62 Q168 62 184 74 L212 104 Q224 114 218 134 H44 Q38 124 46 116 Z" />
            <rect x="86" y="74" width="40" height="26" rx="4" />
            <rect x="134" y="74" width="40" height="26" rx="4" />
            <circle cx="82" cy="138" r="22" />
            <circle cx="82" cy="138" r="9" />
            <circle cx="178" cy="138" r="22" />
            <circle cx="178" cy="138" r="9" />
          </g>
        );
      case 'bus':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="38" y="54" width="184" height="86" rx="16" />
            <rect x="52" y="68" width="32" height="28" rx="4" />
            <rect x="94" y="68" width="32" height="28" rx="4" />
            <rect x="136" y="68" width="32" height="28" rx="4" />
            <rect x="178" y="68" width="30" height="28" rx="4" />
            <circle cx="82" cy="142" r="20" />
            <circle cx="82" cy="142" r="8" />
            <circle cx="178" cy="142" r="20" />
            <circle cx="178" cy="142" r="8" />
          </g>
        );
      case 'train':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="88" cy="36" r="12" />
            <circle cx="114" cy="28" r="15" />
            <rect x="64" y="52" width="24" height="24" />
            <rect x="48" y="76" width="112" height="58" rx="8" />
            <rect x="132" y="48" width="66" height="86" rx="8" />
            <rect x="148" y="62" width="34" height="28" rx="4" />
            <circle cx="78" cy="142" r="18" />
            <circle cx="122" cy="142" r="18" />
            <circle cx="170" cy="142" r="20" />
          </g>
        );
      case 'aeroplane':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M44 102 L26 66 L54 66 L76 92 H178 Q216 92 226 108 Q216 124 178 124 H64 Q44 124 44 102 Z" />
            <polygon points="104,96 146,96 122,48 96,48" />
            <polygon points="108,118 148,118 128,162 102,162" />
            <circle cx="102" cy="108" r="6" />
            <circle cx="128" cy="108" r="6" />
            <circle cx="154" cy="108" r="6" />
          </g>
        );
      case 'firetruck':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="164" y="42" width="16" height="14" rx="4" />
            <rect x="38" y="70" width="112" height="68" rx="8" />
            <rect x="150" y="56" width="64" height="82" rx="10" />
            <rect x="166" y="70" width="34" height="26" rx="4" />
            <rect x="46" y="52" width="96" height="14" rx="3" />
            <circle cx="80" cy="142" r="20" />
            <circle cx="80" cy="142" r="8" />
            <circle cx="182" cy="142" r="20" />
            <circle cx="182" cy="142" r="8" />
          </g>
        );
      case 'sailboat':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="130" y1="24" x2="130" y2="128" />
            <polygon points="130,30 130,116 64,116" />
            <polygon points="136,42 136,116 190,116" />
            <path d="M46 126 H214 L188 158 H72 Z" />
            <path d="M26 168 Q56 156 86 168 Q116 180 146 168 Q176 156 206 168 Q224 176 238 168" fill="none" />
          </g>
        );

      // --- SPACE ---
      case 'rocket':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M98 122 L72 152 L98 144 Z" />
            <path d="M162 122 L188 152 L162 144 Z" />
            <path d="M130 22 C160 54 166 102 158 142 H102 C94 102 100 54 130 22 Z" />
            <circle cx="130" cy="84" r="18" />
            <path d="M114 142 L130 174 L146 142 Z" />
          </g>
        );
      case 'planet':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="130" cy="96" r="48" />
            <ellipse cx="130" cy="98" rx="92" ry="22" transform="rotate(-18 130 98)" fill="none" strokeWidth={sw * 1.3} />
            <circle cx="114" cy="78" r="8" />
            <circle cx="152" cy="112" r="10" />
          </g>
        );
      case 'astronaut':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="100" y="96" width="60" height="54" rx="14" />
            <rect x="112" y="108" width="36" height="22" rx="4" />
            <circle cx="130" cy="64" r="34" />
            <ellipse cx="130" cy="66" rx="22" ry="18" />
            <path d="M100 108 L72 90" fill="none" strokeWidth={sw * 1.4} />
            <path d="M160 108 L188 90" fill="none" strokeWidth={sw * 1.4} />
            <rect x="104" y="148" width="18" height="26" rx="6" />
            <rect x="138" y="148" width="18" height="26" rx="6" />
          </g>
        );
      case 'moon':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M148 34 A62 62 0 1 0 148 164 A46 56 0 1 1 148 34 Z" />
            <circle cx="104" cy="84" r="4" fill="#0F172A" />
            <path d="M98 108 Q110 116 118 106" fill="none" />
            <polygon points="186,44 191,56 204,56 194,64 198,76 186,68 174,76 178,64 168,56 181,56" />
          </g>
        );
      case 'star':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M40 132 Q84 114 128 108" fill="none" />
            <path d="M48 150 Q94 134 138 124" fill="none" />
            <polygon points="164,34 178,68 214,70 186,94 196,130 164,110 132,130 142,94 114,70 150,68" />
          </g>
        );
      case 'rover':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="168" y1="74" x2="168" y2="38" />
            <circle cx="168" cy="36" r="8" />
            <rect x="74" y="74" width="112" height="54" rx="10" />
            <rect x="90" y="88" width="46" height="24" rx="4" />
            <circle cx="88" cy="144" r="18" />
            <circle cx="130" cy="144" r="18" />
            <circle cx="172" cy="144" r="18" />
          </g>
        );

      // --- FISH & SEA ---
      case 'reef-fish':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <polygon points="168,98 214,64 214,132" />
            <ellipse cx="116" cy="98" rx="60" ry="38" />
            <circle cx="78" cy="88" r="6" />
            <circle cx="78" cy="88" r="3" fill="#0F172A" />
            <path d="M104 64 Q122 98 104 132" fill="none" />
            <path d="M132 62 Q148 98 132 134" fill="none" />
            <circle cx="44" cy="64" r="8" />
            <circle cx="34" cy="42" r="5" />
          </g>
        );
      case 'dolphin':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M48 118 Q76 48 154 68 Q196 80 210 124 L230 132 L206 144 Q170 104 114 108 Q84 112 64 128 Z" />
            <polygon points="122,64 138,38 148,66" />
            <circle cx="82" cy="96" r="4" fill="#0F172A" />
            <path d="M30 156 Q72 142 114 156 Q156 170 198 156 Q220 148 236 156" fill="none" />
          </g>
        );
      case 'turtle':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="128" cy="108" rx="54" ry="38" />
            <circle cx="196" cy="102" r="20" />
            <circle cx="202" cy="96" r="3.5" fill="#0F172A" />
            <ellipse cx="96" cy="148" rx="16" ry="10" />
            <ellipse cx="162" cy="148" rx="16" ry="10" />
            <polygon points="108,92 148,92 160,114 96,114" />
          </g>
        );
      case 'octopus':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="130" cy="76" r="44" />
            <circle cx="114" cy="72" r="5" fill="#0F172A" />
            <circle cx="146" cy="72" r="5" fill="#0F172A" />
            <path d="M118 90 Q130 100 142 90" fill="none" />
            <path d="M92 108 Q58 134 72 162" fill="none" strokeWidth={sw * 1.4} />
            <path d="M112 116 Q96 146 106 168" fill="none" strokeWidth={sw * 1.4} />
            <path d="M148 116 Q164 146 154 168" fill="none" strokeWidth={sw * 1.4} />
            <path d="M168 108 Q202 134 188 162" fill="none" strokeWidth={sw * 1.4} />
          </g>
        );
      case 'whale':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M126 52 Q112 30 98 38" fill="none" />
            <path d="M126 52 Q140 30 154 38" fill="none" />
            <path d="M52 106 C52 64 168 64 184 114 L216 96 L208 130 L182 128 C164 156 52 152 52 106 Z" />
            <circle cx="88" cy="100" r="4.5" fill="#0F172A" />
            <path d="M72 124 Q108 138 148 128" fill="none" />
          </g>
        );
      case 'starfish':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <polygon points="130,26 150,74 202,78 162,112 174,162 130,136 86,162 98,112 58,78 110,74" />
            <circle cx="118" cy="92" r="4" fill="#0F172A" />
            <circle cx="142" cy="92" r="4" fill="#0F172A" />
            <path d="M120 106 Q130 114 140 106" fill="none" />
          </g>
        );

      // --- FANTASY ---
      case 'dragon':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M136 96 Q178 40 202 74 Q174 102 146 112 Z" />
            <ellipse cx="122" cy="126" rx="44" ry="30" />
            <path d="M164 134 L212 124 L172 148 Z" />
            <circle cx="74" cy="78" r="24" />
            <polygon points="64,56 58,36 74,52" />
            <polygon points="84,56 90,36 74,52" />
            <circle cx="68" cy="74" r="4" fill="#0F172A" />
            <rect x="92" y="148" width="16" height="22" rx="5" />
            <rect x="136" y="148" width="16" height="22" rx="5" />
          </g>
        );
      case 'unicorn':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="146" cy="124" rx="44" ry="26" />
            <path d="M190 120 Q218 114 214 146" fill="none" strokeWidth={sw * 1.4} />
            <path d="M104 114 L92 64 L118 68 L124 112 Z" />
            <circle cx="88" cy="64" r="24" />
            <polygon points="82,42 74,12 94,40" />
            <circle cx="80" cy="60" r="3.5" fill="#0F172A" />
            <rect x="114" y="144" width="14" height="28" rx="4" />
            <rect x="164" y="144" width="14" height="28" rx="4" />
          </g>
        );
      case 'castle':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="52" y="80" width="34" height="90" />
            <polygon points="48,80 69,44 90,80" />
            <rect x="174" y="80" width="34" height="90" />
            <polygon points="170,80 191,44 212,80" />
            <rect x="86" y="96" width="88" height="74" />
            <rect x="110" y="54" width="40" height="42" />
            <polygon points="106,54 130,22 154,54" />
            <path d="M112 170 V132 A18 18 0 0 1 148 132 V170 Z" />
          </g>
        );
      case 'wand':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <line x1="68" y1="164" x2="148" y2="84" strokeWidth={sw * 1.5} />
            <polygon points="168,26 178,56 210,56 184,74 194,104 168,86 142,104 152,74 126,56 158,56" />
            <circle cx="82" cy="54" r="6" />
            <circle cx="206" cy="122" r="5" />
          </g>
        );
      case 'wizard-hat':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <ellipse cx="130" cy="144" rx="84" ry="20" />
            <path d="M76 138 L122 28 Q144 46 184 138 Z" />
            <polygon points="128,68 133,80 146,80 136,88 140,100 128,92 116,100 120,88 110,80 123,80" />
          </g>
        );
      case 'phoenix':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M112 96 Q54 34 38 78 Q64 114 110 118 Z" />
            <path d="M148 96 Q206 34 222 78 Q196 114 150 118 Z" />
            <ellipse cx="130" cy="112" rx="22" ry="34" />
            <circle cx="130" cy="64" r="18" />
            <polygon points="146,60 162,64 146,70" />
            <circle cx="134" cy="60" r="3" fill="#0F172A" />
            <path d="M118 144 Q110 174 130 168 Q150 174 142 144 Z" />
          </g>
        );

      // --- SCHOOL ---
      case 'open-book':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M36 52 Q82 38 130 56 V154 Q82 138 36 150 Z" />
            <path d="M224 52 Q178 38 130 56 V154 Q178 138 224 150 Z" />
            <line x1="54" y1="78" x2="108" y2="78" />
            <line x1="54" y1="98" x2="108" y2="98" />
            <line x1="54" y1="118" x2="96" y2="118" />
            <line x1="152" y1="78" x2="206" y2="78" />
            <line x1="152" y1="98" x2="206" y2="98" />
            <polygon points="178,108 183,120 196,120 186,128 190,140 178,132 166,140 170,128 160,120 173,120" />
          </g>
        );
      case 'pencil':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="98" y="22" width="64" height="24" rx="10" />
            <rect x="96" y="44" width="68" height="16" rx="4" />
            <rect x="98" y="60" width="64" height="74" />
            <polygon points="98,134 162,134 130,174" />
            <circle cx="116" cy="86" r="4" fill="#0F172A" />
            <circle cx="144" cy="86" r="4" fill="#0F172A" />
            <path d="M120 102 Q130 110 140 102" fill="none" />
          </g>
        );
      case 'backpack':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <path d="M108 46 C108 26 152 26 152 46" fill="none" />
            <rect x="74" y="46" width="112" height="122" rx="28" />
            <rect x="92" y="108" width="76" height="44" rx="12" />
            <line x1="92" y1="126" x2="168" y2="126" />
          </g>
        );
      case 'globe':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="130" cy="88" r="52" />
            <path d="M104 56 Q126 70 118 92 Q102 106 86 92" fill="none" />
            <path d="M148 64 Q168 82 154 108 Q138 118 144 92" fill="none" />
            <path d="M84 148 H176" fill="none" />
            <line x1="130" y1="140" x2="130" y2="168" />
            <rect x="96" y="168" width="68" height="10" rx="4" />
          </g>
        );
      case 'crayon-box':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="76" y="34" width="22" height="58" />
            <polygon points="76,34 87,16 98,34" />
            <rect x="119" y="28" width="22" height="64" />
            <polygon points="119,28 130,10 141,28" />
            <rect x="162" y="34" width="22" height="58" />
            <polygon points="162,34 173,16 184,34" />
            <rect x="64" y="72" width="132" height="96" rx="8" />
            <circle cx="130" cy="120" r="24" />
          </g>
        );

      // --- TOYS ---
      case 'teddy':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="94" cy="44" r="14" />
            <circle cx="166" cy="44" r="14" />
            <ellipse cx="130" cy="132" rx="38" ry="36" />
            <circle cx="130" cy="72" r="32" />
            <ellipse cx="130" cy="82" rx="14" ry="10" />
            <circle cx="118" cy="64" r="4" fill="#0F172A" />
            <circle cx="142" cy="64" r="4" fill="#0F172A" />
            <circle cx="130" cy="79" r="4" fill="#0F172A" />
            <circle cx="88" cy="116" r="14" />
            <circle cx="172" cy="116" r="14" />
            <circle cx="102" cy="162" r="14" />
            <circle cx="158" cy="162" r="14" />
          </g>
        );
      case 'blocks':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="58" y="108" width="64" height="62" rx="6" />
            <rect x="138" y="108" width="64" height="62" rx="6" />
            <rect x="98" y="46" width="64" height="62" rx="6" />
            <polygon points="130,60 116,92 144,92" />
            <circle cx="90" cy="139" r="14" />
            <rect x="156" y="124" width="28" height="28" rx="3" />
          </g>
        );
      case 'ball':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="130" cy="100" r="62" />
            <path d="M130 38 Q92 100 130 162" fill="none" />
            <path d="M130 38 Q168 100 130 162" fill="none" />
            <circle cx="130" cy="100" r="14" />
          </g>
        );
      case 'spinning-top':
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <rect x="122" y="24" width="16" height="28" rx="4" />
            <ellipse cx="130" cy="78" rx="66" ry="26" />
            <polygon points="68,84 192,84 130,170" />
            <line x1="88" y1="112" x2="172" y2="112" />
            <line x1="106" y1="136" x2="154" y2="136" />
          </g>
        );

      default:
        return (
          <g fill="#FFFFFF" stroke="#0F172A" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
            <circle cx="130" cy="100" r="54" />
            <circle cx="112" cy="88" r="5" fill="#0F172A" />
            <circle cx="148" cy="88" r="5" fill="#0F172A" />
            <path d="M110 114 Q130 128 150 114" fill="none" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 260 190"
      className={className}
      role="img"
      aria-label={`Black and white colouring illustration for ${title}`}
    >
      {renderSceneAccents()}
      {renderSubject()}
    </svg>
  );
};
