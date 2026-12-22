import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Sequência Diária / Streak no Dashboard (Etapa 3 — v1.10.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_streak_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Lucas Mendes',
      email: 'lucas@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = registered.id;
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

  function renderApp(initialEntry: string = '/dashboard') {
    return render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={[initialEntry]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );
  }

  it('exibe 🔥 com 0 dias e Recorde 0 dias para usuário novo, não ativa com água repetida e ativa silenciosamente após registrar alimento', async () => {
    renderApp('/dashboard');

    const streakBadge = await screen.findByLabelText(
      /Sequência atual: 0 dias\. Recorde histórico: 0 dias\./i,
    );
    expect(streakBadge.querySelector('img[src="/assets/streaks/Fogo_Apagado.png"]')).not.toBeNull();
    expect(streakBadge).toHaveTextContent('0 dias');
    expect(streakBadge).toHaveTextContent('Recorde: 0 dias');

    // Registrar água 2x no mesmo dia (mesma categoria repetida) NÃO ativa o streak
    fireEvent.click(screen.getByRole('button', { name: '+250 ml' }));
    expect(await screen.findByText('250 ml')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+250 ml' }));
    expect(await screen.findByText('500 ml')).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Sequência atual: 0 dias\. Recorde histórico: 0 dias\./i),
    ).toBeInTheDocument();

    // Vai para Refeições, registra um alimento e volta ao Dashboard -> atualiza silenciosamente para 1 dia
    fireEvent.click(screen.getByRole('link', { name: /^Refeições$/i }));
    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    fireEvent.click(
      (await within(dialog).findAllByRole('option', { name: /Arroz integral cozido/i }))[0],
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));
    expect(await screen.findByText(/Arroz integral cozido \(100 g\)/i)).toBeInTheDocument();

    // Retorna ao Dashboard
    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));
    const activeBadge = await screen.findByLabelText(
      /Sequência atual: 1 dia\. Recorde histórico: 1 dia\./i,
    );
    expect(activeBadge.querySelector('img[src="/assets/streaks/Fogo_Normal.png"]')).not.toBeNull();
    expect(activeBadge).toHaveTextContent('1 dia');
    expect(activeBadge).toHaveTextContent('Recorde: 1 dia');

    // v1.24.0: pop-up comemorativo ao acender o streak hoje; ao fechar não reabre no mesmo dia
    const celebration = screen.queryByRole('dialog');
    if (celebration) {
      expect(within(celebration).getByText(/Chama acesa hoje!/i)).toBeInTheDocument();
      fireEvent.click(within(celebration).getByRole('button', { name: /Continuar/i }));
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('atualiza imediatamente em O(1) ao completar 2 categorias secundárias no Dashboard e reverte ao clicar em Desfazer sem reler todo o histórico', async () => {
    const today = toLocalISODate();
    const habitService = new DailyHabitService(
      bundle.repositories.dailyHabits,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    // Usuário já registrou sono hoje (1 categoria secundária)
    await habitService.setSleepHours(userId, today, 7);

    const mealListSpy = vi.spyOn(bundle.repositories.mealLogs, 'listByUser');
    const habitListSpy = vi.spyOn(bundle.repositories.dailyHabits, 'listByUser');

    renderApp('/dashboard');

    expect(
      await screen.findByLabelText(/Sequência atual: 0 dias\. Recorde histórico: 0 dias\./i),
    ).toBeInTheDocument();
    expect(mealListSpy).toHaveBeenCalledTimes(1);
    expect(habitListSpy).toHaveBeenCalledTimes(1);

    // Adiciona água direto no Dashboard -> sono + água = 2 categorias distintas -> sobe imediatamente para 1 dia
    fireEvent.click(screen.getByRole('button', { name: '+250 ml' }));
    expect(
      await screen.findByLabelText(/Sequência atual: 1 dia\. Recorde histórico: 1 dia\./i),
    ).toBeInTheDocument();

    // Nenhuma nova varredura do histórico completo foi disparada
    expect(mealListSpy).toHaveBeenCalledTimes(1);
    expect(habitListSpy).toHaveBeenCalledTimes(1);

    // Clicar em Desfazer restaura água para 0 ml e volta silenciosamente para 0 dias
    fireEvent.click(await screen.findByRole('button', { name: /^Desfazer$/i }));
    expect(
      await screen.findByLabelText(/Sequência atual: 0 dias\. Recorde histórico: 0 dias\./i),
    ).toBeInTheDocument();
    expect(mealListSpy).toHaveBeenCalledTimes(1);
    expect(habitListSpy).toHaveBeenCalledTimes(1);
  });

  it('preserva sequência ativa até ontem e recorde histórico após recarregamento completo da aplicação', async () => {
    const today = toLocalISODate();
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    // Recorde histórico anterior de 3 dias (today-5, today-4, today-3) + lacuna em today-2 + dia ativo ontem (today-1)
    await trackerService.addFoodToMeal(userId, shiftISODate(today, -5), 'meal-lunch', 'taco-1', 100);
    await trackerService.addFoodToMeal(userId, shiftISODate(today, -4), 'meal-lunch', 'taco-1', 100);
    await trackerService.addFoodToMeal(userId, shiftISODate(today, -3), 'meal-lunch', 'taco-1', 100);
    await trackerService.addFoodToMeal(userId, shiftISODate(today, -1), 'meal-lunch', 'taco-1', 100);

    const firstMount = renderApp('/dashboard');
    expect(
      await screen.findByLabelText(/Sequência atual: 1 dia\. Recorde histórico: 3 dias\./i),
    ).toBeInTheDocument();

    // Simula recarregamento da página / reinicialização do app
    firstMount.unmount();
    renderApp('/dashboard');

    const reloadedBadge = await screen.findByLabelText(
      /Sequência atual: 1 dia\. Recorde histórico: 3 dias\./i,
    );
    expect(reloadedBadge).toHaveTextContent('1 dia');
    expect(reloadedBadge).toHaveTextContent('Recorde: 3 dias');
  });
});
