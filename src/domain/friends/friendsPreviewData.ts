import type { FriendDailySnapshot } from './friendsTypes';

/**
 * Gera um código determinístico e amigável (ex.: NTR-48K9) a partir do userId local.
 * Quando o Supabase for plugado, este campo será persistido no perfil público do usuário.
 */
export function buildUserFriendCode(userId: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let hash = 2166136261;
  for (let i = 0; i < userId.length; i += 1) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let suffix = '';
  let state = hash >>> 0;
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[state % alphabet.length];
    state = Math.floor(state / alphabet.length) ^ ((hash >>> (i * 5)) & 0xff);
  }
  return `NTR-${suffix}`;
}

export function buildUserHandle(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 14);
  return `@${normalized || 'atleta'}`;
}

/**
 * Lista de prévia local para validação visual e de fluxo da tela /amigos antes da conexão com Supabase.
 */
export const PREVIEW_FRIENDS_LIST: readonly FriendDailySnapshot[] = [
  {
    id: 'preview-friend-1',
    displayName: 'Lucas Andrade',
    handle: '@lucasandrade',
    friendCode: 'NTR-7K4M',
    vixAvatarId: 'vix_lutador',
    avatarFrameId: 'frame_gold_aura',
    streakDays: 34,
    flameTier: 'flame_obsidian',
    pinnedMedals: [
      { medalId: 'medal_strength_movement', title: 'Força em Movimento', emblemKey: 'strength_anvil', tier: 'gold' },
      { medalId: 'medal_flame_guardian', title: 'Guardião da Chama', emblemKey: 'flame_sentinel', tier: 'silver' },
      { medalId: 'medal_protein_master', title: 'Mestre da Proteína', emblemKey: 'protein_master', tier: 'gold' },
    ],
    displayMode: 'values',
    updatedLabel: 'há 18 min',
    goals: {
      calories: { visible: true, consumed: 1840, target: 2350 },
      water: { visible: true, consumedMl: 2500, targetMl: 2500 },
      exercises: { visible: true, minutesToday: 55, weekDaysDone: 4, weekDaysGoal: 5 },
      steps: { visible: true, current: 7420, target: 8000 },
    },
  },
  {
    id: 'preview-friend-2',
    displayName: 'Marina Costa',
    handle: '@marinacosta',
    friendCode: 'NTR-9P2X',
    vixAvatarId: 'vix_aqua',
    avatarFrameId: 'frame_emerald_pulse',
    streakDays: 19,
    flameTier: 'flame_silver',
    pinnedMedals: [
      { medalId: 'medal_aqua_crown', title: 'Hidratação Exemplar', emblemKey: 'aqua_crown', tier: 'platinum' },
      { medalId: 'medal_clean_palate', title: 'Paladar Limpo', emblemKey: 'clean_palate', tier: 'gold' },
      { medalId: 'medal_fasting_master', title: 'Mestre do Jejum', emblemKey: 'fasting_master', tier: 'silver' },
    ],
    displayMode: 'percent',
    updatedLabel: 'há 42 min',
    goals: {
      calories: { visible: true, consumed: 1420, target: 1750 },
      water: { visible: true, consumedMl: 2300, targetMl: 2200 },
      exercises: { visible: true, minutesToday: 0, weekDaysDone: 3, weekDaysGoal: 4 },
      steps: { visible: true, current: 9150, target: 8000 },
    },
  },
  {
    id: 'preview-friend-3',
    displayName: 'Rafael Nogueira',
    handle: '@rafanogueira',
    friendCode: 'NTR-3D8V',
    vixAvatarId: 'vix_sombrio',
    avatarFrameId: 'frame_cosmic_crown',
    streakDays: 68,
    flameTier: 'flame_cosmic',
    pinnedMedals: [
      { medalId: 'medal_nutryon_veteran', title: 'Veterano Nutryon', emblemKey: 'nutryon_veteran', tier: 'diamond' },
      { medalId: 'medal_endurance_minutes', title: 'Maratonista de Tempo', emblemKey: 'endurance_wing', tier: 'platinum' },
      { medalId: 'medal_perfect_day', title: 'Dia Perfeito', emblemKey: 'perfect_day', tier: 'gold' },
    ],
    displayMode: 'values',
    updatedLabel: 'há 2 h',
    goals: {
      calories: { visible: true, consumed: 2110, target: 2200 },
      water: { visible: true, consumedMl: 1900, targetMl: 2800 },
      exercises: { visible: true, minutesToday: 40, weekDaysDone: 5, weekDaysGoal: 5 },
      steps: { visible: true, current: 11200, target: 10000 },
    },
  },
];
