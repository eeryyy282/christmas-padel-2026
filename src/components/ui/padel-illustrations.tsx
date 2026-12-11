'use client';

import { motion } from 'framer-motion';

interface PadelCourtHeroArtProps {
  className?: string;
  courtOpacityClass?: string;
}

/**
 * Architectural isometric padel court diagram in Deep Pine Emerald with glass walls,
 * net mesh, subtle low-opacity geometric 4-point winter stars (<= 18%), and a looping
 * Champagne Gold padel ball trajectory arc.
 */
export function PadelCourtHeroArt({
  className = '',
  courtOpacityClass = 'opacity-100',
}: PadelCourtHeroArtProps) {
  return (
    <svg
      viewBox="0 0 420 220"
      fill="none"
      aria-hidden="true"
      className={`select-none ${className}`}
    >
      {/* Minimal crisp geometric 4-point star / frost motifs (<= 18% opacity) */}
      <g aria-hidden="true">
        <path
          d="M 56 26 L 58.2 31.8 L 64 34 L 58.2 36.2 L 56 42 L 53.8 36.2 L 48 34 L 53.8 31.8 Z"
          fill="#F5C451"
          fillOpacity="0.18"
        />
        <line
          x1="56"
          y1="22"
          x2="56"
          y2="46"
          stroke="#FFFFFF"
          strokeOpacity="0.12"
          strokeWidth="0.85"
        />
        <line
          x1="44"
          y1="34"
          x2="68"
          y2="34"
          stroke="#FFFFFF"
          strokeOpacity="0.12"
          strokeWidth="0.85"
        />

        <path
          d="M 356 22 L 357.8 26.8 L 362.5 28.5 L 357.8 30.2 L 356 35 L 354.2 30.2 L 349.5 28.5 L 354.2 26.8 Z"
          fill="#F5C451"
          fillOpacity="0.16"
        />
        <path
          d="M 392 48 L 393.2 51.2 L 396.5 52.5 L 393.2 53.8 L 392 57 L 390.8 53.8 L 387.5 52.5 L 390.8 51.2 Z"
          fill="#FFFFFF"
          fillOpacity="0.15"
        />
      </g>

      <g className={courtOpacityClass}>
        {/* Deep Pine Emerald isometric court floor */}
        <polygon
          points="42,148 182,42 384,96 244,204"
          fill="#154036"
          stroke="#1F5447"
          strokeWidth="1.5"
        />
        <polygon
          points="42,148 182,42 384,96 244,204"
          fill="none"
          stroke="rgba(255, 255, 255, 0.24)"
          strokeWidth="1.25"
        />

        {/* Back left panoramic glass wall */}
        <polygon
          points="42,148 42,106 182,14 182,42"
          fill="rgba(255, 255, 255, 0.045)"
          stroke="rgba(255, 255, 255, 0.22)"
          strokeWidth="1.25"
        />
        <line x1="88" y1="118" x2="88" y2="76" stroke="rgba(255, 255, 255, 0.14)" strokeWidth="1" />
        <line
          x1="136"
          y1="80"
          x2="136"
          y2="44"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth="1"
        />

        {/* Far side glass & mesh wall */}
        <polygon
          points="182,42 182,14 384,68 384,96"
          fill="rgba(255, 255, 255, 0.035)"
          stroke="rgba(255, 255, 255, 0.2)"
          strokeWidth="1.25"
        />
        <line
          x1="232"
          y1="55"
          x2="232"
          y2="27"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="1"
        />
        <line
          x1="283"
          y1="69"
          x2="283"
          y2="41"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="1"
        />
        <line
          x1="334"
          y1="83"
          x2="334"
          y2="55"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="1"
        />

        {/* Court inner service lines with delicate architectural shimmer */}
        <g className="animate-court-shimmer">
          <line x1="84" y1="159" x2="224" y2="53" stroke="#FAF8F5" strokeWidth="1.35" />
          <line x1="202" y1="192" x2="342" y2="85" stroke="#FAF8F5" strokeWidth="1.35" />
          <line x1="154" y1="106" x2="272" y2="138" stroke="#FAF8F5" strokeWidth="1.35" />
        </g>

        {/* Net structure at court midpoint */}
        <polygon
          points="143,176 143,154 283,48 283,69"
          fill="rgba(245, 196, 81, 0.10)"
          stroke="rgba(255, 255, 255, 0.55)"
          strokeWidth="1.5"
        />
        <line x1="143" y1="154" x2="283" y2="48" stroke="#FAF8F5" strokeWidth="2" />
        <line
          x1="171"
          y1="155"
          x2="171"
          y2="133"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />
        <line
          x1="199"
          y1="133"
          x2="199"
          y2="112"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />
        <line
          x1="227"
          y1="112"
          x2="227"
          y2="91"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />
        <line
          x1="255"
          y1="91"
          x2="255"
          y2="69"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1"
        />

        {/* Near right glass corner accent */}
        <polyline
          points="384,96 384,68 352,92"
          stroke="rgba(255, 255, 255, 0.28)"
          strokeWidth="1.25"
        />
        <polyline
          points="244,204 244,178 278,152"
          stroke="rgba(255, 255, 255, 0.24)"
          strokeWidth="1.25"
        />
      </g>

      {/* Origin rebound point on left court */}
      <circle cx="104" cy="118" r="3" fill="#FAF8F5" fillOpacity="0.75" />

      {/* Animated Champagne Gold ball trajectory arc over the net */}
      <motion.path
        d="M 104 118 C 156 36, 236 32, 294 116"
        stroke="#F5C451"
        strokeOpacity="0.84"
        strokeWidth="2"
        strokeDasharray="4 4"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      />

      {/* Target landing ripple ring & resting Champagne Gold padel ball */}
      <ellipse
        cx="294"
        cy="118"
        rx="10"
        ry="5.5"
        stroke="#F5C451"
        strokeWidth="1.25"
        className="animate-rally-impact"
      />
      <circle cx="294" cy="115" r="4" fill="#F5C451" stroke="#0D2E26" strokeWidth="1.25" />

      {/* Looping gliding Champagne Gold rally ball along the arc (hidden under reduced motion) */}
      <g className="animate-rally-ball">
        <circle cx="0" cy="0" r="5" fill="#F5C451" stroke="#0D2E26" strokeWidth="1.35" />
      </g>
    </svg>
  );
}

interface PadelRacketEmblemProps {
  className?: string;
  variant?: 'dark' | 'light';
}

/**
 * Geometric perforated padel racket + Champagne Gold ball mark for brand headers and empty states.
 */
export function PadelRacketEmblem({
  className = 'h-8 w-8',
  variant = 'dark',
}: PadelRacketEmblemProps) {
  const strokeColor = variant === 'dark' ? '#FAF8F5' : '#0D2E26';
  const surfaceFill = variant === 'dark' ? '#154036' : '#FAF8F5';
  const holeFill = variant === 'dark' ? 'rgba(255, 255, 255, 0.58)' : '#4B5E57';

  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <ellipse
        cx="18"
        cy="15.5"
        rx="11"
        ry="12.5"
        fill={surfaceFill}
        stroke={strokeColor}
        strokeWidth="2"
      />
      <circle cx="14.5" cy="11.5" r="1.15" fill={holeFill} />
      <circle cx="18" cy="11.5" r="1.15" fill={holeFill} />
      <circle cx="21.5" cy="11.5" r="1.15" fill={holeFill} />
      <circle cx="14.5" cy="15.5" r="1.15" fill={holeFill} />
      <circle cx="18" cy="15.5" r="1.15" fill={holeFill} />
      <circle cx="21.5" cy="15.5" r="1.15" fill={holeFill} />
      <circle cx="16" cy="19.5" r="1.15" fill={holeFill} />
      <circle cx="20" cy="19.5" r="1.15" fill={holeFill} />

      <path
        d="M15 27.5 L16 36.5 L20 36.5 L21 27.5"
        fill={surfaceFill}
        stroke={strokeColor}
        strokeWidth="1.85"
        strokeLinejoin="round"
      />

      <circle cx="29.5" cy="26.5" r="5.5" fill="#F5C451" stroke="#0D2E26" strokeWidth="1.75" />
      <path
        d="M26.5 24.2 C28.2 25.8, 28.2 27.4, 26.5 29"
        stroke="#0D2E26"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface EmblemClassProps {
  className?: string;
}

/**
 * Geometric Champagne-Gold Championship Trophy emblem for Juara 1 (#01).
 */
export function ChampionTrophyArt({ className = 'h-12 w-12' }: EmblemClassProps) {
  return (
    <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      {/* Subtle geometric crest frame */}
      <circle
        cx="28"
        cy="26"
        r="22"
        fill="rgba(245, 196, 81, 0.14)"
        stroke="rgba(253, 230, 138, 0.38)"
        strokeWidth="1.25"
      />
      {/* Handles */}
      <path
        d="M17 16 H12 C10.3 16 9 17.3 9 19 V21 C9 25 12.2 28 16.5 28 H18.5"
        stroke="#FDE68A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M39 16 H44 C45.7 16 47 17.3 47 19 V21 C47 25 43.8 28 39.5 28 H37.5"
        stroke="#FDE68A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Cup bowl */}
      <path
        d="M17 13 H39 V23 C39 29.1 34.1 34 28 34 C21.9 34 17 29.1 17 23 V13 Z"
        fill="#F5C451"
        stroke="#FEF3C7"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      {/* Metallic facet highlight inside cup */}
      <path
        d="M21 16 V23 C21 26.5 23.2 29.4 26.2 30.4"
        stroke="#FFFBEB"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Deep Pine Emerald & Berry crest at cup center */}
      <circle cx="28" cy="22" r="4" fill="#0D2E26" stroke="#FEF3C7" strokeWidth="1.35" />
      {/* Stem & stepped pedestal */}
      <path d="M28 34 V41" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
      <rect
        x="20"
        y="41"
        width="16"
        height="4"
        rx="1.5"
        fill="#A16207"
        stroke="#FDE68A"
        strokeWidth="1.5"
      />
      <rect
        x="17"
        y="45"
        width="22"
        height="3.5"
        rx="1"
        fill="#0D2E26"
        stroke="#F5C451"
        strokeWidth="1.35"
      />
    </svg>
  );
}

/**
 * Geometric Silver Medallion emblem for Juara 2 (#02).
 */
export function SilverMedalArt({ className = 'h-10 w-10' }: EmblemClassProps) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      {/* V-ribbon */}
      <path d="M15 5 L20 17 H24 L19 5 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.25" />
      <path d="M29 5 L24 17 H20 L25 5 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.25" />
      {/* Medallion disc */}
      <circle cx="22" cy="26.5" r="11.5" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.85" />
      <circle cx="22" cy="26.5" r="8.2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.25" />
      {/* Geometric II bars */}
      <rect x="19.2" y="22.5" width="2" height="8" rx="0.75" fill="#16241F" />
      <rect x="22.8" y="22.5" width="2" height="8" rx="0.75" fill="#16241F" />
    </svg>
  );
}

/**
 * Geometric Warm Bronze Medallion emblem for Juara 3 (#03).
 */
export function BronzeMedalArt({ className = 'h-10 w-10' }: EmblemClassProps) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      {/* V-ribbon */}
      <path d="M15 5 L20 17 H24 L19 5 Z" fill="#FED7AA" stroke="#A16207" strokeWidth="1.25" />
      <path d="M29 5 L24 17 H20 L25 5 Z" fill="#FDBA74" stroke="#A16207" strokeWidth="1.25" />
      {/* Medallion disc */}
      <circle cx="22" cy="26.5" r="11.5" fill="#FFFBEB" stroke="#A16207" strokeWidth="1.85" />
      <circle cx="22" cy="26.5" r="8.2" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.25" />
      {/* Geometric III bars */}
      <rect x="17.6" y="22.5" width="1.8" height="8" rx="0.75" fill="#78350F" />
      <rect x="21.1" y="22.5" width="1.8" height="8" rx="0.75" fill="#78350F" />
      <rect x="24.6" y="22.5" width="1.8" height="8" rx="0.75" fill="#78350F" />
    </svg>
  );
}
