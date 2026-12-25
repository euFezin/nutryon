import { describe, expect, it } from 'vitest';
import {
  DEFAULT_USER_UI_PREFERENCES,
  resolveUserUiPreferences,
  sanitizeBottomNavItems,
} from '@/domain/types';

describe('uiPreferences (v1.22.0)', () => {
  it('retorna os padrões esperados quando não há preferências salvas', () => {
    expect(resolveUserUiPreferences(null)).toEqual(DEFAULT_USER_UI_PREFERENCES);
  });

  it('converte o legado toastMode para toastDuration quando toastDuration não foi definido', () => {
    expect(resolveUserUiPreferences({ toastMode: 'actions_only' }).toastDuration).toBe('off');
    expect(resolveUserUiPreferences({ toastMode: 'normal' }).toastDuration).toBe('2s');
    expect(resolveUserUiPreferences({ toastMode: 'short' }).toastDuration).toBe('2s');
    expect(
      resolveUserUiPreferences({ toastMode: 'actions_only', toastDuration: '4s' }).toastDuration,
    ).toBe('4s');
  });

  it('valida selectedVixAvatarId, birthDate, city e sanitiza bottomNavItems (1 a 4 itens)', () => {
    const resolved = resolveUserUiPreferences({
      selectedVixAvatarId: 'vix_fogo',
      birthDate: '1998-11-20',
      city: '  Curitiba  ',
      bottomNavItems: ['dashboard', 'dashboard', 'tracker', 'profile', 'evolution', 'habits'],
    });

    expect(resolved.selectedVixAvatarId).toBe('vix_fogo');
    expect(resolved.birthDate).toBe('1998-11-20');
    expect(resolved.city).toBe('Curitiba');
    expect(resolved.bottomNavItems).toEqual(['dashboard', 'tracker', 'profile', 'evolution']);

    expect(sanitizeBottomNavItems([])).toBeNull();
    expect(sanitizeBottomNavItems(['invalid'])).toBeNull();
    expect(resolveUserUiPreferences({ birthDate: '2026-02-30' }).birthDate).toBeNull();
  });

  it('resolve selectedStreakFlameTier, streakGoalDays sanitizado, streakPopupEnabled e lastStreakPopupDate', () => {
    const resolved = resolveUserUiPreferences({
      selectedStreakFlameTier: 'blue',
      streakGoalDays: 999,
      lastStreakPopupDate: '2026-12-21',
      streakPopupEnabled: false,
    });

    expect(resolved.selectedStreakFlameTier).toBe('blue');
    expect(resolved.streakGoalDays).toBe(365);
    expect(resolved.lastStreakPopupDate).toBe('2026-12-21');
    expect(resolved.streakPopupEnabled).toBe(false);

    expect(resolveUserUiPreferences({ streakGoalDays: 1 }).streakGoalDays).toBe(3);
    expect(
      resolveUserUiPreferences({ lastStreakPopupDate: '2026-99-99' }).lastStreakPopupDate,
    ).toBeNull();
  });

  it('sanitiza weeklyFlexDays (máx 3 dias únicos), weeklyFlexBonusKcal e carteira/escudos da lojinha', () => {
    const resolved = resolveUserUiPreferences({
      weeklyFlexDays: [6, 0, 5, 5, 1, 9, -1],
      weeklyFlexBonusKcal: 350.4,
      shopSpentCoins: 80.2,
      streakShieldCount: 99,
      reinforcedShieldCount: 9,
      purchasedShopItems: ['flame_cosmic', 'vix_sombrio', 'flame_cosmic', 'invalido'],
      protectedStreakDates: ['2026-12-20', '2026-12-19', '2026-12-20', 'invalido'],
    });

    expect(resolved.weeklyFlexDays).toEqual([0, 5, 6]);
    expect(resolved.weeklyFlexBonusKcal).toBe(350);
    expect(resolved.shopSpentCoins).toBe(80);
    expect(resolved.streakShieldCount).toBe(10);
    expect(resolved.reinforcedShieldCount).toBe(5);
    expect(resolved.purchasedShopItems).toEqual(['flame_cosmic', 'vix_sombrio']);
    expect(resolved.protectedStreakDates).toEqual(['2026-12-19', '2026-12-20']);
  });

  it('sanitiza atalhos configuráveis de água, passos e estado de jejum intermitente', () => {
    const resolved = resolveUserUiPreferences({
      waterQuickShortcutsMl: [350, 2000],
      stepsQuickShortcuts: [750, 2500],
      fastingState: {
        selectedProtocolId: '18:6',
        customTargetHours: 20,
        activeSession: {
          id: 'fast-1',
          protocolId: '18:6',
          targetHours: 18,
          startedAtIso: '2026-12-25T08:00:00.000Z',
        },
        history: [],
      },
    });

    expect(resolved.waterQuickShortcutsMl).toEqual([350, 2000]);
    expect(resolved.stepsQuickShortcuts).toEqual([750, 2500]);
    expect(resolved.fastingState?.selectedProtocolId).toBe('18:6');
    expect(resolved.fastingState?.activeSession?.targetHours).toBe(18);
  });
});
