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
});
