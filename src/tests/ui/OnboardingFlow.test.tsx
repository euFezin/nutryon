import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function renderApp(bundle: LocalPersistenceBundle, initialEntries: string[]) {
  return render(
    <PersistenceProvider repositories={bundle.repositories}>
      <AuthProvider pbkdf2Iterations={1_000}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </PersistenceProvider>,
  );
}

describe('Etapa 1 (v1.8.0) — Onboarding e Jornada Inicial', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_onboarding_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Marina Silva',
      email: 'marina@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = user.id;
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('Cenário A (usuário novo): exibe guia de 2 etapas (0/2), mantém barras inativas sem meta mesmo após registrar alimento', async () => {
    // Registra um alimento no dia SEM ter perfil ou plano ativo para testar que as barras não vão a 100%
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    const today = toLocalISODate();
    const tacoFoods = await bundle.repositories.foodCatalog.search({
      query: 'arroz integral cozido',
      limit: 1,
    });
    await tracker.addFoodToMeal(userId, today, 'meal-lunch', tacoFoods[0].id, 150, 'taco');

    renderApp(bundle, ['/dashboard']);

    expect(
      await screen.findByRole('heading', { name: /Configure seu perfil para começar no Nutryon/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/0 de 2 concluídas/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Configurar perfil e objetivo/i }),
    ).toBeInTheDocument();

    // Mesmo com consumo > 0 kcal, sem meta ativa a barra permanece inativa (aria-valuenow="0")
    const calorieBar = screen.getByRole('progressbar', { name: /Calorias consumidas hoje/i });
    expect(calorieBar).toHaveAttribute('aria-valuenow', '0');
    expect(calorieBar).toHaveAttribute('aria-valuetext', 'Sem meta definida');

    // No Rastreador, o mesmo comportamento de barra inativa e aviso no topo se aplica após carregar o dia
    fireEvent.click(screen.getByRole('link', { name: /^Rastreador$/i }));
    expect(
      await screen.findByText(/Você ainda não ativou uma meta nutricional/i),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Arroz, integral, cozido \(150 g\)/i)).toBeInTheDocument();
    const trackerCalorieBar = screen.getByRole('progressbar', {
      name: /Progresso de calorias do dia/i,
    });
    expect(trackerCalorieBar).toHaveAttribute('aria-valuenow', '0');
    expect(trackerCalorieBar).toHaveAttribute('aria-valuetext', 'Sem meta definida');
  });

  it('Calculadora (1º acesso): inicia sem valores fictícios, valida campos vazios e exibe CTAs de próximo passo após ativação', async () => {
    renderApp(bundle, ['/calculadora']);

    const ageInput = (await screen.findByLabelText(/^Idade$/i)) as HTMLInputElement;
    const weightInput = screen.getByLabelText(/Peso atual/i) as HTMLInputElement;
    const heightInput = screen.getByLabelText(/Altura/i) as HTMLInputElement;

    expect(ageInput.value).toBe('');
    expect(weightInput.value).toBe('');
    expect(heightInput.value).toBe('');

    // Tentar calcular sem preencher exibe orientação clara
    fireEvent.click(screen.getByRole('button', { name: /Calcular metas nutricionais/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Preencha sua idade, peso atual e altura/i,
    );

    // Preenche dados reais, escolhe Emagrecimento (2 cenários) e calcula
    fireEvent.change(ageInput, { target: { value: '29' } });
    fireEvent.change(weightInput, { target: { value: '68' } });
    fireEvent.change(heightInput, { target: { value: '165' } });
    fireEvent.change(screen.getByLabelText(/Objetivo principal/i), {
      target: { value: 'cutting' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Calcular metas nutricionais/i }));

    expect(await screen.findByText(/Mais equilibrado/i)).toBeInTheDocument();

    const activateButtons = screen.getAllByRole('button', { name: /Ativar este plano/i });
    fireEvent.click(activateButtons[0]);

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent(/Emagrecimento gradual/i);
    expect(
      within(statusBanner).getByRole('link', { name: /Registrar primeira refeição/i }),
    ).toBeInTheDocument();
    expect(
      within(statusBanner).getByRole('link', { name: /Ir para o Painel/i }),
    ).toBeInTheDocument();
  });

  it('Cenário B (configuração parcial): reconhece perfil salvo sem plano (1/2) e conduz direto para ativar', async () => {
    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    await nutrition.calculateAndSaveProfile(userId, {
      sex: 'female',
      ageYears: 29,
      weightKg: 64,
      heightCm: 165,
      activityLevel: 'moderate',
      goal: 'cutting',
    });

    renderApp(bundle, ['/dashboard']);

    expect(
      await screen.findByRole('heading', {
        name: /Seu perfil está salvo — falta só ativar seu plano/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 de 2 concluídas/i)).toBeInTheDocument();
    expect(screen.getByText(/^Concluída$/i)).toBeInTheDocument();
    expect(screen.getByText(/Falta ativar plano/i)).toBeInTheDocument();

    const choosePlanLinks = screen.getAllByRole('link', { name: /Escolher e ativar plano/i });
    expect(choosePlanLinks.length).toBeGreaterThanOrEqual(1);
    expect(choosePlanLinks[0]).toHaveAttribute('href', '/calculadora#recomendacoes');
  });

  it('Cenário C (configuração essencial concluída): oculta onboarding automaticamente e sugere 1ª refeição sem obrigatoriedade', async () => {
    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    const calc = await nutrition.calculateAndSaveProfile(userId, {
      sex: 'female',
      ageYears: 29,
      weightKg: 64,
      heightCm: 165,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await nutrition.activateScenario(userId, calc.metrics, calc.scenarios[0]);

    renderApp(bundle, ['/dashboard']);

    expect(await screen.findByRole('heading', { name: /Olá, Marina/i })).toBeInTheDocument();
    // Sugestão discreta de primeira refeição aparece após carregamento quando consumo de hoje ainda é 0
    expect(
      await screen.findByText(/Próximo passo sugerido: registre sua primeira refeição de hoje/i),
    ).toBeInTheDocument();
    // Guia de primeiros passos desaparece naturalmente quando perfil + plano estão ativos
    expect(screen.queryByText(/Primeiros passos/i)).not.toBeInTheDocument();
  });
});
