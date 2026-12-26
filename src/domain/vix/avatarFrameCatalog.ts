import { DEFAULT_AVATAR_FRAME_ID } from '@/domain/types';

export type AvatarFrameCategory = 'default' | 'level' | 'shop';

export interface AvatarFrameUnlockStats {
  achievedTiersCount: number;
  hasDiamondMedal: boolean;
  bestStreak: number;
  purchasedShopItems: readonly string[];
}

export interface AvatarFrameDefinition {
  id: string;
  name: string;
  category: AvatarFrameCategory;
  rarityLabel: string;
  description: string;
  requirementText: string;
  /** CSS gradient do anel externo da borda */
  ringGradient: string;
  /** Cor principal para destaque/brilho sutil */
  accentColor: string;
  /** Glow externo suave (CSS rgba) */
  glowColor: string;
  /** Ornamento SVG sutil opcional */
  ornament?: 'none' | 'dots' | 'stars' | 'crown';
  shopItemId?: string;
  targetValue?: number;
  getCurrentValue?: (stats: AvatarFrameUnlockStats) => number;
  isUnlocked: (stats: AvatarFrameUnlockStats) => boolean;
  progressText?: (stats: AvatarFrameUnlockStats) => string;
}

export interface AvatarFrameWithStatus extends AvatarFrameDefinition {
  unlocked: boolean;
  progressLabel: string | null;
  progressPct: number;
}

export const AVATAR_FRAME_CATEGORY_LABELS: Readonly<Record<AvatarFrameCategory, string>> = {
  default: 'Padrão',
  level: 'Por Nível',
  shop: 'Lojinha',
};

export const AVATAR_FRAME_CATALOG: readonly AvatarFrameDefinition[] = [
  {
    id: DEFAULT_AVATAR_FRAME_ID,
    name: 'Sem borda',
    category: 'default',
    rarityLabel: 'Padrão',
    description: 'Visual limpo original sem moldura ao redor do seu VIX.',
    requirementText: 'Liberada desde o início',
    ringGradient: 'linear-gradient(135deg, rgba(148, 163, 184, 0.32), rgba(148, 163, 184, 0.16))',
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.12)',
    ornament: 'none',
    isUnlocked: () => true,
  },
  {
    id: 'frame_bronze_laurel',
    name: 'Aro Bronze',
    category: 'level',
    rarityLabel: 'Nível I',
    description: 'Moldura metálica bronze para celebrar suas primeiras conquistas.',
    requirementText: 'Conquiste 3 graus em Medalhas',
    ringGradient: 'linear-gradient(135deg, #f59e6c 0%, #b4532a 52%, #fed7aa 100%)',
    accentColor: '#e0844f',
    glowColor: 'rgba(217, 119, 69, 0.28)',
    ornament: 'none',
    targetValue: 3,
    getCurrentValue: (s) => s.achievedTiersCount,
    isUnlocked: (s) => s.achievedTiersCount >= 3,
    progressText: (s) => `${Math.min(3, s.achievedTiersCount)}/3 graus`,
  },
  {
    id: 'frame_emerald_pulse',
    name: 'Esmeralda Vital',
    category: 'level',
    rarityLabel: 'Nível II',
    description: 'Aro verde esmeralda radiante que simboliza constância real.',
    requirementText: 'Conquiste 10 graus em Medalhas ou 14 dias de streak',
    ringGradient: 'linear-gradient(135deg, #34d399 0%, #059669 52%, #6ee7b7 100%)',
    accentColor: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.34)',
    ornament: 'dots',
    targetValue: 10,
    getCurrentValue: (s) => Math.max(s.achievedTiersCount, Math.round((s.bestStreak / 14) * 10)),
    isUnlocked: (s) => s.achievedTiersCount >= 10 || s.bestStreak >= 14,
    progressText: (s) => `${Math.min(10, s.achievedTiersCount)}/10 graus`,
  },
  {
    id: 'frame_silver_crest',
    name: 'Prata Lapidada',
    category: 'level',
    rarityLabel: 'Nível III',
    description: 'Acabamento prateado metálico com brilho frio de alto contraste.',
    requirementText: 'Conquiste 20 graus em Medalhas',
    ringGradient: 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 50%, #e2e8f0 100%)',
    accentColor: '#cbd5e1',
    glowColor: 'rgba(203, 213, 225, 0.32)',
    ornament: 'dots',
    targetValue: 20,
    getCurrentValue: (s) => s.achievedTiersCount,
    isUnlocked: (s) => s.achievedTiersCount >= 20,
    progressText: (s) => `${Math.min(20, s.achievedTiersCount)}/20 graus`,
  },
  {
    id: 'frame_gold_aura',
    name: 'Ouro Campeão',
    category: 'level',
    rarityLabel: 'Nível IV',
    description: 'Moldura dourada de campeonato visível para todos os seus amigos.',
    requirementText: 'Conquiste 40 graus em Medalhas',
    ringGradient: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 48%, #b45309 82%, #fde68a 100%)',
    accentColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.38)',
    ornament: 'stars',
    targetValue: 40,
    getCurrentValue: (s) => s.achievedTiersCount,
    isUnlocked: (s) => s.achievedTiersCount >= 40,
    progressText: (s) => `${Math.min(40, s.achievedTiersCount)}/40 graus`,
  },
  {
    id: 'frame_diamond_prism',
    name: 'Prisma Diamante',
    category: 'level',
    rarityLabel: 'Nível V',
    description: 'Anel iridescente ciano-violeta reservado aos veteranos do Nutryon.',
    requirementText: 'Conquiste 70 graus em Medalhas ou 1 medalha Diamante',
    ringGradient: 'linear-gradient(135deg, #67e8f9 0%, #818cf8 45%, #e879f9 80%, #a5f3fc 100%)',
    accentColor: '#c4b5fd',
    glowColor: 'rgba(167, 139, 250, 0.44)',
    ornament: 'crown',
    targetValue: 70,
    getCurrentValue: (s) => (s.hasDiamondMedal ? 70 : s.achievedTiersCount),
    isUnlocked: (s) => s.achievedTiersCount >= 70 || s.hasDiamondMedal,
    progressText: (s) => `${Math.min(70, s.achievedTiersCount)}/70 graus`,
  },
  // Lojinha (3 exclusivas)
  {
    id: 'frame_solar_ember',
    name: 'Chama Solar',
    category: 'shop',
    rarityLabel: 'Rara',
    description: 'Aro laranja-âmbar incandescente que destaca seu VIX no Perfil e em Amigos.',
    requirementText: 'Disponível na Lojinha por 350 NutryCoins',
    ringGradient: 'linear-gradient(135deg, #fde047 0%, #f97316 50%, #ea580c 100%)',
    accentColor: '#fb923c',
    glowColor: 'rgba(249, 115, 22, 0.40)',
    ornament: 'dots',
    shopItemId: 'frame_solar_ember',
    isUnlocked: (s) => s.purchasedShopItems.includes('frame_solar_ember'),
  },
  {
    id: 'frame_midnight_neon',
    name: 'Neon Midnight',
    category: 'shop',
    rarityLabel: 'Épica',
    description: 'Borda elétrica azul-ciano com estética midnight futurista.',
    requirementText: 'Disponível na Lojinha por 550 NutryCoins',
    ringGradient: 'linear-gradient(135deg, #22d3ee 0%, #3b82f6 52%, #6366f1 100%)',
    accentColor: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.42)',
    ornament: 'stars',
    shopItemId: 'frame_midnight_neon',
    isUnlocked: (s) => s.purchasedShopItems.includes('frame_midnight_neon'),
  },
  {
    id: 'frame_cosmic_crown',
    name: 'Coroa Cósmica',
    category: 'shop',
    rarityLabel: 'Lendária',
    description: 'Moldura cósmica violeta-dourada com coroa estelar exclusiva da Lojinha.',
    requirementText: 'Disponível na Lojinha por 850 NutryCoins',
    ringGradient: 'linear-gradient(135deg, #f472b6 0%, #8b5cf6 42%, #38bdf8 76%, #fde047 100%)',
    accentColor: '#e879f9',
    glowColor: 'rgba(192, 132, 252, 0.48)',
    ornament: 'crown',
    shopItemId: 'frame_cosmic_crown',
    isUnlocked: (s) => s.purchasedShopItems.includes('frame_cosmic_crown'),
  },
];

export function getAvatarFrameById(frameId?: string | null): AvatarFrameDefinition {
  if (frameId) {
    const match = AVATAR_FRAME_CATALOG.find((item) => item.id === frameId);
    if (match) return match;
  }
  return AVATAR_FRAME_CATALOG[0];
}

export function evaluateAvatarFrames(stats: AvatarFrameUnlockStats): AvatarFrameWithStatus[] {
  return AVATAR_FRAME_CATALOG.map((def) => {
    const unlocked = def.isUnlocked(stats);
    let progressPct = unlocked ? 100 : 0;
    if (!unlocked && def.targetValue && def.getCurrentValue) {
      progressPct = Math.min(
        99,
        Math.max(0, Math.round((def.getCurrentValue(stats) / def.targetValue) * 100)),
      );
    }
    return {
      ...def,
      unlocked,
      progressLabel: !unlocked && def.progressText ? def.progressText(stats) : null,
      progressPct,
    };
  });
}
