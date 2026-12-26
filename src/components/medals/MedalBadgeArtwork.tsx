import { useId } from 'react';
import type { MedalEmblemKey, MedalTier } from '@/domain/medals/medalsCatalog';

interface TierPalette {
  outer: string;
  mid: string;
  inner: string;
  rim: string;
  icon: string;
  sheen: string;
  accent: string;
}

const TIER_PALETTE: Readonly<Record<MedalTier, TierPalette>> = {
  locked: {
    outer: '#1e293b',
    mid: '#141e30',
    inner: '#0f172a',
    rim: '#475569',
    icon: '#64748b',
    sheen: '#334155',
    accent: '#475569',
  },
  bronze: {
    outer: '#8a441f',
    mid: '#5c2b12',
    inner: '#3f1b0a',
    rim: '#e0844f',
    icon: '#fed7aa',
    sheen: '#f6ad7b',
    accent: '#fb923c',
  },
  silver: {
    outer: '#5b6b82',
    mid: '#334155',
    inner: '#1e293b',
    rim: '#cbd5e1',
    icon: '#f8fafc',
    sheen: '#e2e8f0',
    accent: '#94a3b8',
  },
  gold: {
    outer: '#a1520a',
    mid: '#6b3204',
    inner: '#451a03',
    rim: '#fbbf24',
    icon: '#fef3c7',
    sheen: '#fde68a',
    accent: '#f59e0b',
  },
  platinum: {
    outer: '#0e7490',
    mid: '#0c4a6e',
    inner: '#083344',
    rim: '#67e8f9',
    icon: '#ecfeff',
    sheen: '#a5f3fc',
    accent: '#22d3ee',
  },
  diamond: {
    outer: '#6d28d9',
    mid: '#312e81',
    inner: '#0f172a',
    rim: '#c4b5fd',
    icon: '#f5f3ff',
    sheen: '#67e8f9',
    accent: '#38bdf8',
  },
};

function renderEmblemGlyph(emblemKey: MedalEmblemKey, stroke: string) {
  switch (emblemKey) {
    // Nutrição (6)
    case 'meal_diary':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="21" y="20" width="22" height="25" rx="4" />
          <path d="M26 27h12M26 32.5h12M26 38h7" />
          <circle cx="41.5" cy="40" r="4.8" fill="currentColor" fillOpacity="0.2" />
          <path d="M39.5 40l1.4 1.4 2.6-2.8" />
        </g>
      );
    case 'protein_master':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 19l9 5.2v10.4L32 40l-9-5.4V24.2L32 19z" fill="currentColor" fillOpacity="0.14" />
          <path d="M32 24v11M27 29.5h10" />
          <path d="M25 45h14" />
        </g>
      );
    case 'chef_crest':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M23 32a5.8 5.8 0 0 1 2-11.2 6.8 6.8 0 0 1 14 0A5.8 5.8 0 0 1 41 32v4H23v-4z" fill="currentColor" fillOpacity="0.14" />
          <path d="M23 40h18M27 36v4M37 36v4M26 45h12" />
        </g>
      );
    case 'calorie_bullseye':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="32" cy="33" r="11.5" />
          <circle cx="32" cy="33" r="6.8" fill="currentColor" fillOpacity="0.14" />
          <circle cx="32" cy="33" r="2.2" fill="currentColor" />
          <path d="M32 33l10-10M38.5 23h3.5v3.5" />
        </g>
      );
    case 'clean_palate':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M43 21c-10 0-18 6.5-19 17.5 11-1 19-7.5 19-17.5z" fill="currentColor" fillOpacity="0.16" />
          <path d="M22 43c3-4.5 7.5-9 14-14" />
          <path d="M26 30l2 3M31 26l1.8 2.8" />
        </g>
      );
    case 'meal_vault':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M20 35a12 12 0 0 1 24 0z" fill="currentColor" fillOpacity="0.15" />
          <path d="M18 39h28M22 43h20" />
          <circle cx="32" cy="21" r="2" />
        </g>
      );

    // Exercícios (5)
    case 'strength_anvil':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M19.5 27v12M23.5 23v20M40.5 23v20M44.5 27v12M23.5 33h17" />
          <path d="M32 19.5l2.2 4.2-2.2 2.2-2.2-2.2 2.2-4.2z" fill="currentColor" fillOpacity="0.22" />
        </g>
      );
    case 'endurance_wing':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="32" cy="35" r="10.5" fill="currentColor" fillOpacity="0.14" />
          <path d="M32 28.5v6.5l4.4 2.4M29 20h6M32 20v4" />
        </g>
      );
    case 'multimodal_prism':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polygon points="32,19 45,33 32,47 19,33" fill="currentColor" fillOpacity="0.12" />
          <polygon points="32,25 39,33 32,41 25,33" />
          <path d="M32 19v6M32 41v6M19 33h6M39 33h6" opacity="0.7" />
        </g>
      );
    case 'metabolic_furnace':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M34 19l-11 15h8.5L29 47l12-16h-8.5L34 19z" fill="currentColor" fillOpacity="0.18" />
        </g>
      );
    case 'shielded_week':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="20" y="23" width="24" height="21" rx="3.5" fill="currentColor" fillOpacity="0.12" />
          <path d="M20 29h24M26 19.5v4.5M38 19.5v4.5" />
          <path d="M27.5 36.5l3 3 6.2-6.4" />
        </g>
      );

    // Hábitos & Jejum (5)
    case 'aqua_crown':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 20s9 10 9 16a9 9 0 0 1-18 0c0-6 9-16 9-16z" fill="currentColor" fillOpacity="0.18" />
          <path d="M27.5 37a4.5 4.5 0 0 0 4.5 4.5" />
        </g>
      );
    case 'tireless_walker':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M26 21c-2.6 0-4.2 2.4-4.2 5.4 0 2.5 1.1 5 2 6.5.6 1 1.8 1.4 3 .9 1.2-.4 1.8-1.6 1.7-3.1-.1-1.9.7-3.6.7-5.5 0-2.6-1.2-4.2-3.2-4.2z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="26" cy="38.5" r="2.2" />
          <path d="M38 26c2.6 0 4.2 2.4 4.2 5.4 0 2.5-1.1 5-2 6.5-.6 1-1.8 1.4-3 .9-1.2-.4-1.8-1.6-1.7-3.1.1-1.9-.7-3.6-.7-5.5 0-2.6 1.2-4.2 3.2-4.2z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="38" cy="43.5" r="2.2" />
        </g>
      );
    case 'sleep_guardian':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M36.5 21.5a11.5 11.5 0 1 0 5.5 19.8 9.2 9.2 0 0 1-5.5-19.8z" fill="currentColor" fillOpacity="0.18" />
          <path d="M39 24.5v4M37 26.5h4M43 30v3M41.5 31.5h3" />
        </g>
      );
    case 'fasting_master':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M24 20h16M24 46h16" />
          <path d="M26 20v4.5c0 3.2 2.4 6 6 8.5-3.6 2.5-6 5.3-6 8.5V46h12v-4.5c0-3.2-2.4-6-6-8.5 3.6-2.5 6-5.3 6-8.5V20" fill="currentColor" fillOpacity="0.15" />
          <path d="M29 43h6" />
        </g>
      );
    case 'fasting_hours':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="32" cy="33" r="11.5" fill="currentColor" fillOpacity="0.14" />
          <path d="M32 25.5V33l5 3" />
          <path d="M26 21l2.5 2.5M38 21l-2.5 2.5" />
        </g>
      );

    // Consistência & Maestria (5)
    case 'flame_sentinel':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 19c4 5 9 9.5 9 16a9 9 0 0 1-18 0c0-4 2-7 4-9 0 3 2 4 3 4 0-4 1-8 2-11z" fill="currentColor" fillOpacity="0.18" />
          <path d="M32 40a3.5 3.5 0 0 0 3.5-3.5c0-2-1.5-3.5-3.5-5.5-2 2-3.5 3.5-3.5 5.5A3.5 3.5 0 0 0 32 40z" />
        </g>
      );
    case 'vix_collector':
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 19l4 8.2 9 1.3-6.5 6.4 1.5 9-8-4.3-8 4.3 1.5-9-6.5-6.4 9-1.3L32 19z" fill="currentColor" fillOpacity="0.18" />
        </g>
      );
    case 'scale_focus':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="20" y="21" width="24" height="24" rx="5" fill="currentColor" fillOpacity="0.14" />
          <path d="M25.5 31.5a6.5 6.5 0 0 1 13 0z" />
          <path d="M32 31.5l2.8-4.2" />
          <path d="M25 39h14" opacity="0.65" />
        </g>
      );
    case 'perfect_day':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="32" cy="33" r="6.2" fill="currentColor" fillOpacity="0.2" />
          <path d="M32 19.5v4M32 42.5v4M18.5 33h4M41.5 33h4M22.5 23.5l2.8 2.8M38.7 39.7l2.8 2.8M41.5 23.5l-2.8 2.8M25.3 39.7l-2.8 2.8" />
        </g>
      );
    case 'nutryon_veteran':
      return (
        <g stroke={stroke} strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M19 39l3-14 6.5 6L32 21l3.5 10L42 25l3 14H19z" fill="currentColor" fillOpacity="0.2" />
          <path d="M21 44h22" />
          <circle cx="32" cy="20" r="1.5" fill="currentColor" />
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
  const rimGradId = useId();
  const palette = TIER_PALETTE[tier];
  const isDiamond = tier === 'diamond';
  const isPlatinumOrHigher = tier === 'platinum' || isDiamond;
  const isGoldOrHigher = tier === 'gold' || isPlatinumOrHigher;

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
          <stop offset="50%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.inner} />
        </linearGradient>
        {isDiamond && (
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="50%" stopColor="#c4b5fd" />
            <stop offset="100%" stopColor="#f0abfc" />
          </linearGradient>
        )}
      </defs>

      {/* Coroa ou fita superior evolutiva */}
      {isDiamond ? (
        <path
          d="M21 12 24 5.5 29 9.5 32 4 35 9.5 40 5.5 43 12Z"
          fill={`url(#${rimGradId})`}
          fillOpacity="0.45"
          stroke={`url(#${rimGradId})`}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M22 6h20l-3 8H25L22 6z"
          fill={palette.rim}
          fillOpacity={tier === 'locked' ? '0.16' : '0.3'}
          stroke={palette.rim}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}

      {/* Brasão octogonal lapidado */}
      <polygon
        points="22,12 42,12 54,24 54,42 42,54 22,54 10,42 10,24"
        fill={`url(#${gradId})`}
        stroke={isDiamond ? `url(#${rimGradId})` : palette.rim}
        strokeWidth={isDiamond ? '2.8' : '2.3'}
        strokeLinejoin="round"
      />

      {/* Chanfro interno */}
      <polygon
        points="23.5,16 40.5,16 50,25.5 50,40.5 40.5,50 23.5,50 14,40.5 14,25.5"
        fill="none"
        stroke={palette.sheen}
        strokeOpacity={tier === 'locked' ? '0.18' : isDiamond ? '0.58' : '0.38'}
        strokeWidth={isPlatinumOrHigher ? '1.35' : '1.1'}
      />

      {/* Detalhes evolutivos de grau: estrelas laterais (Ouro+), facetas (Platina+) e brilhos (Diamante) */}
      {isGoldOrHigher && (
        <g fill={palette.sheen} opacity={isDiamond ? '0.95' : '0.78'}>
          <circle cx="14.5" cy="33" r="1.4" />
          <circle cx="49.5" cy="33" r="1.4" />
        </g>
      )}
      {isPlatinumOrHigher && (
        <path
          d="M15 24.5 23.5 16M49 24.5 40.5 16M15 41.5 23.5 50M49 41.5 40.5 50"
          stroke={palette.sheen}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
      )}
      {isDiamond && (
        <g stroke="#e0f2fe" strokeWidth="1.4" strokeLinecap="round">
          <path d="M55 15v5M52.5 17.5h5" />
          <path d="M9 48v4M7 50h4" />
        </g>
      )}

      {renderEmblemGlyph(emblemKey, palette.icon)}
    </svg>
  );
}
