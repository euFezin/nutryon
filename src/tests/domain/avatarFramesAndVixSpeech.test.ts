import { describe, expect, it } from 'vitest';
import { buildUserFriendCode, buildUserHandle } from '@/domain/friends/friendsPreviewData';
import {
  DEFAULT_AVATAR_FRAME_ID,
  DEFAULT_FRIENDS_PRIVACY,
  MAX_PINNED_MEDALS,
  sanitizeFriendsPrivacy,
  sanitizePinnedMedalIds,
} from '@/domain/types/uiPreferences';
import {
  AVATAR_FRAME_CATALOG,
  evaluateAvatarFrames,
  getAvatarFrameById,
} from '@/domain/vix/avatarFrameCatalog';
import { buildVixSpeechEntries } from '@/domain/vix/vixSpeech';

describe('Avatar Frames, VIX Speech v2, Pinned Medals e Friends Privacy (v1.37.0)', () => {
  it('desbloqueia bordas por progressão de medalhas e itens comprados na Lojinha', () => {
    const base = evaluateAvatarFrames({
      achievedTiersCount: 0,
      hasDiamondMedal: false,
      bestStreak: 0,
      purchasedShopItems: [],
    });
    expect(base.find((f) => f.id === DEFAULT_AVATAR_FRAME_ID)?.unlocked).toBe(true);
    expect(base.find((f) => f.id === 'frame_bronze_laurel')?.unlocked).toBe(false);
    expect(base.find((f) => f.id === 'frame_solar_ember')?.unlocked).toBe(false);

    const mid = evaluateAvatarFrames({
      achievedTiersCount: 20,
      hasDiamondMedal: false,
      bestStreak: 14,
      purchasedShopItems: ['frame_solar_ember'],
    });
    expect(mid.find((f) => f.id === 'frame_bronze_laurel')?.unlocked).toBe(true);
    expect(mid.find((f) => f.id === 'frame_emerald_pulse')?.unlocked).toBe(true);
    expect(mid.find((f) => f.id === 'frame_silver_crest')?.unlocked).toBe(true);
    expect(mid.find((f) => f.id === 'frame_gold_aura')?.unlocked).toBe(false);
    expect(mid.find((f) => f.id === 'frame_solar_ember')?.unlocked).toBe(true);
    expect(getAvatarFrameById('inexistente').id).toBe(DEFAULT_AVATAR_FRAME_ID);
    expect(AVATAR_FRAME_CATALOG.length).toBe(9);
  });

  it('gera falas contextuais com personalidade da skin, chama apagada e apoio empático', () => {
    const entries = buildVixSpeechEntries({
      userName: 'Fernando Lins',
      avatarId: 'vix_aqua',
      streakDays: 12,
      isTodayStreakCompleted: false,
      waterMl: 800,
      waterGoalMl: 2000,
      kcalRemaining: -250,
      isFastingActive: true,
      fastingRemainingLabel: '3h 20min',
      closestUnlockHint: { name: 'VIX Aqua', progressLabel: '12/14 dias' },
      hourOfDay: 10,
    });

    const texts = entries.map((e) => e.text).join(' | ');
    expect(texts).toContain('sua chama ainda não acendeu hoje');
    expect(texts).toContain('3h 20min');
    expect(texts).toContain('Passou um pouco da meta hoje');
    expect(texts).toContain('Modo Aqua ativado');
    expect(texts).toContain('VIX Aqua está quase liberado');
    expect(entries.some((e) => e.actionTo === '/streaks')).toBe(true);
    expect(entries.some((e) => e.actionTo === '/habitos')).toBe(true);
  });

  it('sanitiza até 3 medalhas fixadas únicas e configurações de privacidade de amigos', () => {
    expect(
      sanitizePinnedMedalIds(['m1', 'm1', 'm2', '  ', 'm3', 'm4']),
    ).toEqual(['m1', 'm2', 'm3']);
    expect(sanitizePinnedMedalIds(['m1', 'm2', 'm3', 'm4']).length).toBe(MAX_PINNED_MEDALS);

    expect(sanitizeFriendsPrivacy(undefined)).toEqual(DEFAULT_FRIENDS_PRIVACY);
    expect(
      sanitizeFriendsPrivacy({
        displayMode: 'percent',
        showCalories: false,
        showWater: true,
        showExercises: false,
        showSteps: true,
      }),
    ).toEqual({
      displayMode: 'percent',
      showCalories: false,
      showWater: true,
      showExercises: false,
      showSteps: true,
    });

    expect(buildUserFriendCode('user-123')).toMatch(/^NTR-[A-Z2-9]{4}$/);
    expect(buildUserFriendCode('user-123')).toBe(buildUserFriendCode('user-123'));
    expect(buildUserHandle('Fernando Lins')).toBe('@fernandolins');
  });
});
