import React from 'react';

interface MegaMendungPatternProps {
  className?: string;
}

/**
 * Artistic Cirebonese Mega Mendung layered cloud line-art silhouette.
 * Designed for low-opacity (5-8%) architectural backdrops and craft accents.
 */
export const MegaMendungPattern: React.FC<MegaMendungPatternProps> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 1200 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="mmStrokeGrad" x1="0" y1="0" x2="1200" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#D4AF37" />
        </linearGradient>
      </defs>

      {/* Primary layered cloud wave */}
      <g stroke="url(#mmStrokeGrad)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-40 280C20 280 55 245 95 245C130 245 148 270 180 270C225 270 245 215 310 215C360 215 390 250 435 250C490 250 515 190 595 190C670 190 705 245 765 245C820 245 848 205 905 205C965 205 995 255 1060 255C1120 255 1150 220 1240 220" />
        <path d="M-20 252C38 252 68 212 118 212C155 212 178 238 215 238C268 238 292 178 362 178C418 178 448 218 498 218C558 218 590 150 676 150C758 150 792 212 854 212C912 212 945 168 1008 168C1072 168 1105 224 1175 224C1205 224 1225 210 1245 205" />
        <path d="M35 216C85 216 112 175 168 175C208 175 232 204 275 204C328 204 358 140 432 140C495 140 526 184 580 184C648 184 684 112 778 112C864 112 900 176 966 176C1028 176 1062 132 1130 132C1182 132 1212 165 1255 170" />

        {/* Iconic Mega Mendung spiral curls */}
        <path d="M168 175C192 175 206 156 196 140C186 125 162 130 158 146C155 159 169 168 178 158" />
        <path d="M432 140C462 140 480 116 466 96C452 77 422 83 416 103C412 120 429 131 442 119" />
        <path d="M778 112C814 112 835 84 818 60C802 38 765 45 758 69C753 89 773 102 789 88" />
        <path d="M1008 168C1036 168 1052 146 1040 128C1028 111 1000 116 995 135C991 150 1006 160 1018 149" />

        {/* Secondary lower crest echoes */}
        <path d="M-40 330C40 330 85 292 150 292C210 292 238 332 308 332C376 332 412 282 488 282C560 282 595 328 672 328C745 328 784 275 862 275C935 275 970 322 1046 322C1116 322 1152 285 1245 285" />
        <path d="M90 365C165 365 205 335 270 335C332 335 368 370 438 370C512 370 545 324 622 324C698 324 736 368 812 368C888 368 924 328 998 328C1068 328 1105 360 1180 360" />

        {/* Inner delicate contour accents */}
        <path d="M292 260C325 238 370 238 405 262C372 280 326 280 292 260Z" />
        <path d="M565 228C605 202 662 202 702 230C662 252 605 252 565 228Z" />
        <path d="M876 238C910 216 958 216 992 240C958 258 910 258 876 238Z" />
      </g>
    </svg>
  );
};

export const MegaMendungCrestIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 64 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M4 28C11 28 14 21 21 21C26 21 28 24 32 24C36 24 38 21 43 21C50 21 53 28 60 28"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path
      d="M11 21C15 16 20 13 26 13C30 13 31 15 32 15C33 15 34 13 38 13C44 13 49 16 53 21"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path
      d="M23 13C24 9 28 6 32 6C36 6 40 9 41 13"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path
      d="M17 34C23 34 27 31 32 31C37 31 41 34 47 34"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.7"
    />
  </svg>
);
