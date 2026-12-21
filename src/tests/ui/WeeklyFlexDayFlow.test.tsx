import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Banco Calórico Semanal com até 3 Dias Flexíveis (v1.25.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_flex_days_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Bruno Dias',
      email: 'bruno.flex@nutryon.app',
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
      ageYears: 30,
      weightKg: 80,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await profileService.activateScenario(userId, saved.metrics, saved.scenarios[0]);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('permite selecionar até 3 dias flexíveis, bloqueia o 4º dia e persiste em UiPreferences', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/calculadora']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Dias Flexíveis/i }),
    ).toBeInTheDocument();

    const friday = screen.getByRole('button', { name: 'Sexta-feira' });
    const saturday = screen.getByRole('button', { name: 'Sábado' });
    const sunday = screen.getByRole('button', { name: 'Domingo' });
    const monday = screen.getByRole('button', { name: 'Segunda-feira' });

    fireEvent.click(friday);
    fireEvent.click(saturday);
    fireEvent.click(sunday);

    expect(screen.getByText('3/3 selecionados')).toBeInTheDocument();
    expect(monday).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '+400 kcal' }));
    const applyFlexBtn = await screen.findByRole('button', { name: /Aplicar dias flexíveis/i });
    fireEvent.click(applyFlexBtn);

    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.weeklyFlexDays).toEqual([0, 5, 6]);
      expect(prefs.uiPreferencesByUser?.[userId]?.weeklyFlexBonusKcal).toBe(400);
    });
  });
});
