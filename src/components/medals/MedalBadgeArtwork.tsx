import { useId } from 'react';
import type { MedalEmblemKey, MedalTier } from '@/domain/medals/medalsCatalog';

const TIER_PALETTE: Readonly<
  Record<
    MedalTier,
    { outer: string; inner: string; rim: string; icon: string; sheen: string }
  >
> = {
  locked: {
    outer: '#1e293b',
    inner: '#0f172a',
    rim: '#475569',
    icon: '#64748b',
    sheen: '#334155',
  },
  bronze: {
    outer: '#7c3f1c',
    inner: '#431e0d',
    rim: '#d97745',
    icon: '#fed7aa',
    sheen: '#ea8c55',
  },
  silver: {
    outer: '#475569',
    inner: '#1e293b',
    rim: '#cbd5e1',
    icon: '#f8fafc',
    sheen: '#e2e8f0',
  },
  gold: {
    outer: '#92400e',
    inner: '#451a03',
    rim: '#fbbf24',
    icon: '#fef3c7',
    sheen: '#fcd34d',
  },
  platinum: {
    outer: '#0e7490',
    inner: '#083344',
    rim: '#67e8f9',
    icon: '#ecfeff',
    sheen: '#a5f3fc',
  },
};

function renderEmblemGlyph(emblemKey: MedalEmblemKey, stroke: string) {
  switch (emblemKey) {
    case 'meal_diary':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="21" y="19" width="22" height="26" rx="4" />
          <path d="M26 26h12M26 32h12M26 38h8" />
          <circle cx="42" cy="40" r="5" fill="currentColor" fillOpacity="0.18" />
          <path d="M40 40l1.5 1.5L44 39" />
        </g>
      );
    case 'protein_master':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 18l9 5.2v10.4L32 39l-9-5.4V23.2L32 18z" />
          <path d="M32 23v11M27 28h10" />
          <path d="M25 44h14" />
        </g>
      );
    case 'chef_crest':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M23 31a6 6 0 0 1 2-11.6 7 7 0 0 1 14 0A6 6 0 0 1 41 31v4H23v-4z" />
          <path d="M23 39h18M27 35v4M37 35v4M26 44h12" />
        </g>
      );
    case 'strength_anvil':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M20 26v12M24 22v20M40 22v20M44 26v12M24 32h16" />
          <path d="M32 20l2 4-2 2-2-2 2-4z" />
        </g>
      );
    case 'endurance_wing':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="32" cy="34" r="11" />
          <path d="M32 27v7l4.5 2.5M29 19h6M32 19v4" />
        </g>
      );
    case 'multimodal_prism':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polygon points="32,18 45,32 32,46 19,32" />
          <polygon points="32,24 39,32 32,40 25,32" />
        </g>
      );
    case 'flame_sentinel':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 18c4 5 9 9.5 9 16a9 9 0 0 1-18 0c0-4 2-7 4-9 0 3 2 4 3 4 0-4 1-8 2-11z" />
          <path d="M32 39a3.5 3.5 0 0 0 3.5-3.5c0-2-1.5-3.5-3.5-5.5-2 2-3.5 3.5-3.5 5.5A3.5 3.5 0 0 0 32 39z" />
        </g>
      );
    case 'aqua_crown':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 19s9 10.2 9 16.2a9 9 0 0 1-18 0C23 29.2 32 19 32 19z" />
          <path d="M27.5 36.5a4.5 4.5 0 0 0 4.5 4.5" />
        </g>
      );
    case 'vix_collector':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 18l4.2 8.5 9.3 1.3-6.8 6.6 1.6 9.3L32 39.2l-8.3 4.5 1.6-9.3-6.8-6.6 9.3-1.3L32 18z" />
        </g>
      );
  }
}

export function MedalBadgeArtwork({
  emblemKey,
  tier,
  size = 56,
}: {
  emblemKey: MedalEmblemKey;
  tier: MedalTier;
  size?: number;
}) {
  const gradId = useId();
  const palette = TIER_PALETTE[tier];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ color: palette.icon, flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.outer} />
          <stop offset="55%" stopColor={palette.inner} />
          <stop offset="100%" stopColor={palette.outer} />
        </linearGradient>
      </defs>

      {/* Fita superior discreta */}
      <path d="M22 6h20l-3 9H25L22 6z" fill={palette.rim} fillOpacity="0.28" stroke={palette.rim} strokeWidth="1.6" />

      {/* Brasão octogonal exclusivo */}
      <polygon
        points="22,12 42,12 54,24 54,42 42,54 22,54 10,42 10,24"
        fill={`url(#${gradId})`}
        stroke={palette.rim}
        strokeWidth="2.4"
      />
      <polygon
        points="23.5,16 40.5,16 50,25.5 50,40.5 40.5,50 23.5,50 14,40.5 14,25.5"
        fill="none"
        stroke={palette.sheen}
        strokeOpacity="0.35"
        strokeWidth="1.1"
      />

      {renderEmblemGlyph(emblemKey, palette.icon)}
    </svg>
  );
}
