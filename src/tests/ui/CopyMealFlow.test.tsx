import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('Fluxo Copiar Refeição Anterior (/rastreador -> /dashboard) (Etapa 3 — v1.11.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_copy_meal_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Rafael Costa',
      email: 'rafael@nutryon.app',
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
        [userId]: { onboardingCompleted: true, streakPopupEnabled: false },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  function renderApp(initialRoute: string) {
    return render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );
  }

  it('exibe estado vazio sem histórico, depois copia refeição de ontem anexando ao dia, exibe toast sem Desfazer e atualiza Streak no Painel', async () => {
    const today = toLocalISODate();
    const yesterday = shiftISODate(today, -1);

    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    // 1. Sem registros anteriores, modal exibe estado vazio instrutivo
    const firstRender = renderApp('/rastreador');
    fireEvent.click(
      await screen.findByRole('button', { name: /Copiar anterior para Café da manhã/i }),
    );
    const emptyDialog = await screen.findByRole('dialog');
    expect(
      await within(emptyDialog).findByText(/Você ainda não possui refeições registradas em datas anteriores/i),
    ).toBeInTheDocument();
    firstRender.unmount();

    // 2. Popula ontem (Café da manhã: Arroz integral cozido 100g + Whey WPC 30g) e hoje (Café da manhã: 1 item pré-existente)
    await trackerService.addFoodToMeal(userId, yesterday, 'meal-breakfast', 'taco-1', 100, 'taco');
    await trackerService.addFoodToMeal(
      userId,
      yesterday,
      'meal-breakfast',
      'supp-wpc',
      30,
      'supplement',
    );
    await trackerService.addFoodToMeal(userId, today, 'meal-lunch', 'taco-3', 100, 'taco');

    renderApp('/rastreador');

    // Abre "Copiar anterior" para o Café da manhã de hoje
    fireEvent.click(
      await screen.findByRole('button', { name: /Copiar anterior para Café da manhã/i }),
    );
    const dialog = await screen.findByRole('dialog');

    // Verifica atalho rápido de Ontem pré-selecionado, prévia limpa sem vírgulas e totais
    const yesterdayChip = await within(dialog).findByRole('button', {
      name: /Ontem .* · Café da manhã/i,
    });
    expect(yesterdayChip).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByText('Arroz integral cozido (100 g)')).toBeInTheDocument();
    expect(within(dialog).getByText('Whey Protein Concentrado (WPC) (30 g)')).toBeInTheDocument();
    expect(within(dialog).getByText('244,7 kcal')).toBeInTheDocument();

    // Confirma cópia
    fireEvent.click(within(dialog).getByRole('button', { name: /Copiar para Café da manhã/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Verifica itens anexados no Café da manhã de hoje e toast informativo SEM ação "Desfazer"
    expect(await screen.findByText('Arroz integral cozido (100 g)')).toBeInTheDocument();
    expect(screen.getByText('Whey Protein Concentrado (WPC) (30 g)')).toBeInTheDocument();
    expect(
      await screen.findByText(/2 alimentos copiados de .* para Café da manhã\./i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Desfazer$/i })).not.toBeInTheDocument();

    // Navega ao Dashboard e confirma Streak de 2 dias (ontem + hoje) refletido imediatamente
    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));
    expect(
      await screen.findByLabelText(/Sequência atual: 2 dias\. Recorde histórico: 2 dias\./i),
    ).toBeInTheDocument();
  });

  it('repete refeição de ontem em 1 toque e permite desfazer pelo toast (v1.22.0)', async () => {
    const today = toLocalISODate();
    const yesterday = shiftISODate(today, -1);

    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    await trackerService.addFoodToMeal(userId, yesterday, 'meal-dinner', 'taco-3', 150, 'taco');

    renderApp('/rastreador');

    // Jantar possui equivalente ontem; Almoço não possui
    const repeatDinnerBtn = await screen.findByRole('button', {
      name: /Repetir ontem em Jantar/i,
    });
    expect(screen.queryByRole('button', { name: /Repetir ontem em Almoço/i })).not.toBeInTheDocument();

    fireEvent.click(repeatDinnerBtn);

    expect(await screen.findByText('Arroz cozido (150 g)')).toBeInTheDocument();
    expect(await screen.findByText(/1 alimento repetido de ontem para Jantar\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Desfazer$/i }));

    await waitFor(() => {
      expect(screen.queryByText('Arroz cozido (150 g)')).not.toBeInTheDocument();
    });
  });
});
