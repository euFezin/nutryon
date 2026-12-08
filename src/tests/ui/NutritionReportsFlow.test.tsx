import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Relatórios Nutricionais (/evolucao)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_reports_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Elena Costa',
      email: 'elena@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    const calc = await nutrition.calculateAndSaveProfile(user.id, {
      sex: 'female',
      ageYears: 27,
      weightKg: 62,
      heightCm: 166,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await nutrition.activateCustomPlan(user.id, {
      sex: 'female',
      weightKg: 62,
      bmrKcal: calc.metrics.bmrKcal,
      tdeeKcal: calc.metrics.tdeeKcal,
      goal: 'maintenance',
      mode: 'grams',
      name: 'Meta 2000',
      proteinG: 150,
      carbsG: 215,
      fatG: 60, // 2000 kcal
    });

    const today = toLocalISODate();
    const yesterday = shiftISODate(today, -1);

    // Dia completo (2000 kcal)
    await bundle.repositories.mealLogs.save({
      id: `${user.id}:${yesterday}`,
      userId: user.id,
      date: yesterday,
      meals: [
        {
          id: 'meal-lunch',
          name: 'Almoço',
          slot: 'lunch',
          items: [
            {
              id: 'i1',
              foodId: 'taco-1',
              foodSource: 'taco',
              foodName: 'Refeição completa',
              grams: 500,
              kcal: 2000,
              proteinG: 150,
              carbsG: 215,
              fatG: 60,
              addedAt: `${yesterday}T13:00:00.000Z`,
            },
          ],
        },
      ],
      updatedAt: `${yesterday}T13:00:00.000Z`,
    });

    // Dia parcial pela heurística (400 kcal < 50% de 2000)
    await bundle.repositories.mealLogs.save({
      id: `${user.id}:${today}`,
      userId: user.id,
      date: today,
      meals: [
        {
          id: 'meal-breakfast',
          name: 'Café da manhã',
          slot: 'breakfast',
          items: [
            {
              id: 'i2',
              foodId: 'taco-2',
              foodSource: 'taco',
              foodName: 'Lanche leve',
              grams: 100,
              kcal: 400,
              proteinG: 30,
              carbsG: 45,
              fatG: 10,
              addedAt: `${today}T08:00:00.000Z`,
            },
          ],
        },
      ],
      updatedAt: `${today}T08:00:00.000Z`,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('exibe resumo semanal e mensal, diferencia dias parciais pela heurística e permite alternar inclusão nas médias', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/evolucao']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const reportsTab = await screen.findByRole('tab', { name: /Relatórios nutricionais/i });
    fireEvent.click(reportsTab);

    // Por padrão, média usa apenas o dia aparentemente completo (2000 kcal)
    expect(await screen.findByText(/1 aparentemente completo/i)).toBeInTheDocument();
    expect(screen.getByText(/1 parcial \(heurística\)/i)).toBeInTheDocument();
    expect(screen.getByText(/5 sem registros/i)).toBeInTheDocument();
    expect(screen.getByText(/Base: 1 dia aparentemente completo/i)).toBeInTheDocument();

    // Ao marcar inclusão de parciais, média passa a (2000 + 400) / 2 = 1200 kcal
    const toggle = screen.getByLabelText(/Incluir dias com registro parcial nas médias/i);
    fireEvent.click(toggle);

    expect(await screen.findByText('1200 kcal')).toBeInTheDocument();
    expect(screen.getByText(/Base: 2 dias com registros \(incluindo parciais\)/i)).toBeInTheDocument();

    // Troca para resumo mensal (30 dias) -> ativa filtro visual de dias com registro sem alterar médias/contagens
    fireEvent.click(screen.getByRole('button', { name: /Resumo mensal \(30 dias\)/i }));
    expect(await screen.findByText(/28 sem registros/i)).toBeInTheDocument();
    const onlyLoggedCheckbox = screen.getByLabelText(
      /Mostrar apenas dias com registro/i,
    ) as HTMLInputElement;
    expect(onlyLoggedCheckbox.checked).toBe(true);
    expect(screen.queryByText('Nenhum alimento registrado neste dia')).not.toBeInTheDocument();

    // Desmarcar volta a exibir dias sem registro
    fireEvent.click(onlyLoggedCheckbox);
    expect(screen.getAllByText('Nenhum alimento registrado neste dia').length).toBe(28);
  });
});
