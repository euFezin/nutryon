import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Central de Streaks e Pop-up diário (v1.24.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_streaks_hub_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Marina Silva',
      email: 'marina@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = registered.id;

    const today = toLocalISODate();
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: today,
        },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  function renderApp(initialEntry = '/dashboard') {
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

  it('navega para /streaks ao tocar no foguinho, exibe desbloqueios por recorde e salva cor + meta', async () => {
    const today = toLocalISODate();
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    // 7 dias consecutivos incluindo hoje -> desbloqueia Laranja (1d) e Azul (7d)
    for (let offset = 0; offset < 7; offset += 1) {
      await tracker.addFoodToMeal(userId, shiftISODate(today, -offset), 'meal-lunch', 'taco-1', 100);
    }

    renderApp('/dashboard');

    const streakLink = await screen.findByLabelText(/Sequência atual: 7 dias/i);
    fireEvent.click(streakLink);

    expect(await screen.findByRole('heading', { name: /^Streaks$/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /^dias em sequência$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Dias seguidos construindo hábitos mais fortes\./i)).not.toBeInTheDocument();
    const calendarRegion = screen.getByRole('region', { name: /Calendário de consistência/i });
    expect(calendarRegion).toBeInTheDocument();
    expect(calendarRegion.querySelector('[data-streak-run]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Ver resumo/i })).not.toBeInTheDocument();

    // Expande dropdown "Ver detalhes" para acessar cores da chama e escudos
    fireEvent.click(screen.getByRole('button', { name: /Ver detalhes/i }));

    const blueTile = screen.getByRole('button', { name: /Azul/i });
    const greenTile = screen.getByRole('button', { name: /Verde/i });
    expect(blueTile).not.toBeDisabled();
    expect(greenTile).toBeDisabled();

    // Seleciona Laranja (desbloqueada) e confirma persistência na preferência
    const orangeTile = screen.getByRole('button', { name: /Laranja/i });
    fireEvent.click(orangeTile);

    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.selectedStreakFlameTier).toBe('normal');
    });

    // Atualiza meta de sequência para 21 dias
    fireEvent.click(screen.getByRole('button', { name: /Meta pessoal/i }));
    const goalDialog = await screen.findByRole('dialog');
    fireEvent.click(within(goalDialog).getByRole('button', { name: '21 dias' }));
    fireEvent.click(within(goalDialog).getByRole('button', { name: /Salvar meta/i }));

    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.streakGoalDays).toBe(21);
    });
  });

  it('exibe o pop-up de ativação ao acender o streak e garante disparo único no dia', async () => {
    const today = toLocalISODate();
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: null,
        },
      },
    });

    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    await tracker.addFoodToMeal(userId, today, 'meal-lunch', 'taco-1', 100);

    const first = renderApp('/dashboard');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Chama acesa hoje!/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/1 dia seguido/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Últimos 7 dias/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Ver resumo de hoje/i })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Ver meus streaks/i })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Fechar/i })).not.toBeInTheDocument();

    // Não fecha via Escape — apenas pelo botão Continuar
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Continuar/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await waitFor(async () => {
      const updated = await bundle.repositories.preferences.getPreferences();
      expect(updated.uiPreferencesByUser?.[userId]?.lastStreakPopupDate).toBe(today);
    });

    // Ao recarregar no mesmo dia, o pop-up não reabre
    first.unmount();
    renderApp('/dashboard');
    await screen.findByLabelText(/Sequência atual: 1 dia/i);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('permite desativar o pop-up de streak nas configurações', async () => {
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: null,
          streakPopupEnabled: true,
        },
      },
    });

    renderApp('/configuracoes');

    const toggle = await screen.findByRole('switch', { name: /Pop-up de streak ao ativar/i });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(toggle);

    await waitFor(async () => {
      const updated = await bundle.repositories.preferences.getPreferences();
      expect(updated.uiPreferencesByUser?.[userId]?.streakPopupEnabled).toBe(false);
    });
  });

  it('adia o pop-up de streak enquanto houver modal aberto e exibe apenas uma vez após fechar (v1.25.1)', async () => {
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: null,
          streakPopupEnabled: true,
        },
      },
    });

    renderApp('/rastreador');

    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const addDialog = await screen.findByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    const riceOption = (
      await within(addDialog).findAllByRole('option', { name: /Arroz integral cozido/i })
    )[0];
    fireEvent.click(riceOption);
    fireEvent.click(within(addDialog).getByRole('button', { name: /Incluir na listinha/i }));

    // Enquanto o AddFoodModal estiver aberto, nenhum pop-up de streak deve interromper
    expect(screen.queryByText(/Chama acesa hoje!/i)).not.toBeInTheDocument();

    // Fecha modal gravando em lote -> ao concluir e fechar, pop-up aparece após flush sem duplicar
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Chama acesa hoje!/i)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(screen.getAllByText(/Chama acesa hoje!/i)).toHaveLength(1);
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
    });
    expect(screen.getAllByText(/Chama acesa hoje!/i)).toHaveLength(1);
  });
});
