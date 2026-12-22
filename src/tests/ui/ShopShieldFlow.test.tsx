import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { StreakService } from '@/application/StreakService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Vitrine da Lojinha (/loja), Equipamentos e Prioridade de Escudos (v1.25.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_shop_shield_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Rafael Costa',
      email: 'rafael.loja@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = user.id;

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: { onboardingCompleted: true },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('compra Escudo Padrão e Flame EGG em /loja e permite equipar imediatamente', async () => {
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    const foods = await bundle.repositories.foodCatalog.search({ query: 'arroz', limit: 1 });
    const today = toLocalISODate();

    // 11 dias × 4 refeições = 44 slots * 10 = 440 NutryCoins
    const slots = ['meal-breakfast', 'meal-lunch', 'meal-dinner', 'meal-snack'] as const;
    for (let offset = 1; offset <= 11; offset += 1) {
      const date = shiftISODate(today, -offset);
      for (const slotId of slots) {
        await tracker.addFoodToMeal(userId, date, slotId, foods[0].id, 100, 'taco');
      }
    }

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/loja']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect((await screen.findAllByText('440')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('tab', { name: 'Tudo' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Escudos' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Chamas' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'VIX' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Temas' })).not.toBeInTheDocument();

    // Compra Escudo Padrão (150 NutryCoins) -> saldo cai para 290
    fireEvent.click(screen.getByRole('button', { name: /Comprar Escudo Padrão por 150 NutryCoins/i }));
    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.streakShieldCount).toBe(1);
      expect(prefs.uiPreferencesByUser?.[userId]?.shopSpentCoins).toBe(150);
    });

    // Compra Flame EGG (250 NutryCoins) -> botão vira Equipar -> equipa e vira Equipado
    fireEvent.click(screen.getByRole('button', { name: /Comprar Flame EGG por 250 NutryCoins/i }));
    const equipBtn = await screen.findByRole('button', { name: /Equipar Flame EGG/i });
    fireEvent.click(equipBtn);

    expect(await screen.findByRole('button', { name: /Flame EGG equipado/i })).toBeInTheDocument();
    const prefsAfter = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfter.uiPreferencesByUser?.[userId]?.selectedStreakFlameTier).toBe('flame_egg');
    expect(prefsAfter.uiPreferencesByUser?.[userId]?.purchasedShopItems).toContain('flame_egg');
  });

  it('consome Escudo Padrão antes do Reforçado em falha de 1 dia e usa Reforçado para até 3 dias seguidos', async () => {
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    const foods = await bundle.repositories.foodCatalog.search({ query: 'arroz', limit: 1 });
    const baseDate = '2026-12-10';

    await tracker.addFoodToMeal(userId, '2026-12-08', 'meal-lunch', foods[0].id, 100, 'taco');
    await tracker.addFoodToMeal(userId, '2026-12-09', 'meal-lunch', foods[0].id, 100, 'taco');
    await tracker.addFoodToMeal(userId, baseDate, 'meal-lunch', foods[0].id, 100, 'taco');

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          streakShieldCount: 1,
          reinforcedShieldCount: 1,
        },
      },
    });

    const streakService = new StreakService(
      bundle.repositories.mealLogs,
      bundle.repositories.dailyHabits,
      bundle.repositories.preferences,
    );

    // 1. Falha de apenas 1 dia (11/12 perdido, avaliando em 12/12) -> consome Escudo Padrão primeiro
    const afterOneMissed = await streakService.getSummary(userId, '2026-12-12');
    expect(afterOneMissed.currentStreak).toBe(4);
    let currentPrefs = await bundle.repositories.preferences.getPreferences();
    expect(currentPrefs.uiPreferencesByUser?.[userId]?.streakShieldCount).toBe(0);
    expect(currentPrefs.uiPreferencesByUser?.[userId]?.reinforcedShieldCount).toBe(1);
    expect(currentPrefs.uiPreferencesByUser?.[userId]?.protectedStreakDates).toEqual(['2026-12-11']);

    // Registra 12/12 e depois fica 3 dias seguidos sem registro (13, 14 e 15/12), avaliando em 16/12
    await tracker.addFoodToMeal(userId, '2026-12-12', 'meal-lunch', foods[0].id, 100, 'taco');
    const afterThreeMissed = await streakService.getSummary(userId, '2026-12-16');
    expect(afterThreeMissed.currentStreak).toBe(8);
    currentPrefs = await bundle.repositories.preferences.getPreferences();
    expect(currentPrefs.uiPreferencesByUser?.[userId]?.reinforcedShieldCount).toBe(0);
    expect(currentPrefs.uiPreferencesByUser?.[userId]?.protectedStreakDates).toEqual([
      '2026-12-11',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
    ]);
  });
});
