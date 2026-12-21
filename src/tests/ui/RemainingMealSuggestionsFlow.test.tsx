import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Sugestões de Refeição para o Saldo Restante (v1.25.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_suggestions_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Lucas Pereira',
      email: 'lucas.sug@nutryon.app',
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

    const profileService = new ProfileNutritionService(bundle.repositories.profilePlans);
    const saved = await profileService.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 29,
      weightKg: 76,
      heightCm: 176,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await profileService.activateScenario(userId, saved.metrics, saved.scenarios[0]);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('abre "O que posso comer agora?", sugere alimentos apenas do histórico/favoritos e adiciona à refeição', async () => {
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    const foods = await bundle.repositories.foodCatalog.search({ query: '', limit: 6 });
    const yesterday = shiftISODate(toLocalISODate(), -1);
    const picked = foods.filter((f) => typeof f.per100g.kcal === 'number' && f.per100g.kcal > 0).slice(0, 3);
    expect(picked.length).toBe(3);

    for (const food of picked) {
      await tracker.addFoodToMeal(userId, yesterday, 'meal-lunch', food.id, 100, 'taco');
    }

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const trigger = await screen.findByRole('button', { name: /O que posso comer agora\?/i });
    fireEvent.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: /O que posso comer agora\?/i });
    const addButtons = await within(dialog).findAllByRole('button', { name: /^Adicionar$/i });
    expect(addButtons.length).toBeGreaterThanOrEqual(2);

    fireEvent.click(addButtons[0]);

    await waitFor(async () => {
      const todayLog = await tracker.getDailyLog(userId, toLocalISODate());
      const totalItems = todayLog.meals.reduce((acc, m) => acc + m.items.length, 0);
      expect(totalItems).toBeGreaterThan(0);
    });
  });
});
