import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('Fluxo Backup Local JSON (/configuracoes -> /dashboard) (Etapa 1 — v1.11.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_backup_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Clara Oliveira',
      email: 'clara@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = registered.id;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await bundle.dbClient.close();
  });

  function renderApp(initialEntry: string = '/configuracoes') {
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

  it('exporta JSON, rejeita arquivo inválido, exibe prévia com confirmação explícita e atualiza Dashboard e Streak sem recarregar', async () => {
    const today = toLocalISODate();
    const yesterday = shiftISODate(today, -1);

    const nutritionService = new ProfileNutritionService(bundle.repositories.profilePlans);
    const calc = await nutritionService.calculateAndSaveProfile(userId, {
      sex: 'female',
      ageYears: 26,
      weightKg: 62,
      heightCm: 166,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await nutritionService.activateScenario(userId, calc.metrics, calc.scenarios[0]);

    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    await trackerService.addFoodToMeal(userId, yesterday, 'meal-lunch', 'taco-1', 100, 'taco');
    await trackerService.addFoodToMeal(userId, today, 'meal-breakfast', 'taco-1', 100, 'taco');

    // Captura o Blob exportado sem depender de download real do navegador no jsdom
    let capturedBlob: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectUrlMock = vi.fn((obj: Blob | MediaSource) => {
      capturedBlob = obj as Blob;
      return 'blob:nutryon-backup-mock';
    });
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlMock,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    try {
      renderApp('/configuracoes');

      fireEvent.click(
        await screen.findByRole('button', { name: /Informações\/Backup da conta/i }),
      );

      expect(await screen.findByText(/Sessão local:/i)).toBeInTheDocument();

      // 1. Exportar backup JSON
      fireEvent.click(screen.getByRole('button', { name: /Exportar backup \(\.json\)/i }));
      await waitFor(() => {
        expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      });
      expect(capturedBlob).not.toBeNull();
      const exportedJson = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler Blob'));
        reader.readAsText(capturedBlob!);
      });
      expect(exportedJson).toContain('"app": "nutryon"');

      // 2. Simula perda dos dados locais (perfil, planos e refeições zerados)
      await bundle.repositories.userDataBackup.replaceAllForUserAtomically(userId, {
        profile: null,
        plans: [],
        mealLogs: [],
        dailyHabits: [],
        weightEntries: [],
        customFoods: [],
        savedMeals: [],
      });

      // 3. Tentar importar arquivo inválido exibe erro sem alterar dados
      const fileInput = screen.getByLabelText(/Selecionar arquivo de backup JSON/i);
      const badFile = new File(['{"app":"invalido"}'], 'invalido.json', {
        type: 'application/json',
      });
      fireEvent.change(fileInput, { target: { files: [badFile] } });

      expect(
        await screen.findByText(/Este arquivo não pertence ao aplicativo Nutryon/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('dialog', { name: /Confirmar restauração de backup/i }),
      ).not.toBeInTheDocument();

      // 4. Selecionar o backup válido abre modal de prévia com aviso de sobrescrita
      const validFile = new File([exportedJson], 'nutryon-backup.json', {
        type: 'application/json',
      });
      fireEvent.change(fileInput, { target: { files: [validFile] } });

      const dialog = await screen.findByRole('dialog', {
        name: /Confirmar restauração de backup/i,
      });
      expect(within(dialog).getByText(/Confirmar restauração de backup/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/2 \(2 alimentos\)/i)).toBeInTheDocument();
      expect(
        within(dialog).getByText(/todos os dados locais da sua conta atual/i),
      ).toBeInTheDocument();

      // Cancelar não grava nada
      fireEvent.click(within(dialog).getByRole('button', { name: /^Cancelar$/i }));
      expect(
        screen.queryByRole('dialog', { name: /Confirmar restauração de backup/i }),
      ).not.toBeInTheDocument();
      expect(await bundle.repositories.mealLogs.listByUser(userId)).toHaveLength(0);

      // 5. Selecionar novamente e confirmar restauração
      fireEvent.change(fileInput, { target: { files: [validFile] } });
      const confirmDialog = await screen.findByRole('dialog', {
        name: /Confirmar restauração de backup/i,
      });
      fireEvent.click(
        within(confirmDialog).getByRole('button', { name: /Confirmar e substituir dados/i }),
      );

      expect(
        (await screen.findAllByText(/Backup restaurado com sucesso\. Sequência atual: 2 dias\./i))
          .length,
      ).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Sessão local:/i)).toBeInTheDocument();

      // 6. Navegar ao Dashboard sem recarregar a página confirma perfil, calorias e Streak atualizados
      fireEvent.click(screen.getAllByRole('link', { name: /^Painel$/i })[0]);
      expect(
        await screen.findByLabelText(/Sequência atual: 2 dias\. Recorde histórico: 2 dias\./i),
      ).toBeInTheDocument();
      expect((await screen.findAllByText(/^124$/)).length).toBeGreaterThanOrEqual(1);
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: originalCreateObjectURL,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: originalRevokeObjectURL,
      });
    }
  });
});
