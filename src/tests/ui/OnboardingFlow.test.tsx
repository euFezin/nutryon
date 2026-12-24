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
    const calorieBar = screen.getByRole('progressbar', { name: /Calorias consumidas/i });
    expect(calorieBar).toHaveAttribute('aria-valuenow', '0');
    expect(calorieBar).toHaveAttribute('aria-valuetext', 'Sem meta definida');

    // Em Refeições, o mesmo comportamento de barra inativa e aviso no topo se aplica após carregar o dia
    fireEvent.click(screen.getByRole('link', { name: /^Refeições$/i }));
    expect(
      await screen.findByText(/Ative uma meta nutricional em Perfil e Metas para acompanhar seu saldo diário/i),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Arroz integral cozido \(150 g\)/i)).toBeInTheDocument();
    const trackerCalorieBar = screen.getByRole('progressbar', {
      name: /Progresso de calorias do dia/i,
    });
    expect(trackerCalorieBar).toHaveAttribute('aria-valuenow', '0');
    expect(trackerCalorieBar).toHaveAttribute('aria-valuetext', 'Sem meta definida');
  });

  it('Calculadora (1º acesso): orienta preencher dados corporais em Editar Perfil e exibe CTAs após ativação', async () => {
    renderApp(bundle, ['/calculadora']);

    expect(await screen.findByText(/Dados corporais pendentes/i)).toBeInTheDocument();

    // Tentar atualizar sem dados corporais orienta ir para /perfil/editar
    fireEvent.click(screen.getByRole('button', { name: /Atualizar metas/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Complete seus dados corporais em Editar Perfil/i,
    );

    // Preenche altura em Editar Perfil para inicializar dados corporais
    fireEvent.click(screen.getAllByRole('link', { name: /Atualizar dados corporais/i })[0]);
    expect(await screen.findByRole('heading', { name: /^Editar Perfil$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Altura/i }));
    const heightDialog = await screen.findByRole('dialog');
    fireEvent.change(within(heightDialog).getByLabelText(/Altura \(cm\)/i), {
      target: { value: '165' },
    });
    fireEvent.click(within(heightDialog).getByRole('button', { name: /^Salvar$/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Altura atualizada/i);

    // Retorna para /calculadora, escolhe Emagrecer e atualiza metas
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Configurações/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Meta Nutricional/i }));

    expect(await screen.findByRole('button', { name: /Ver detalhes do cálculo/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Emagrecer/i }));
    fireEvent.click(screen.getByRole('button', { name: /Atualizar metas/i }));

    const bannerHeadline = await screen.findByText(/Metas atualizadas!.*Emagrecimento gradual/i);
    const statusBanner = bannerHeadline.closest('[role="status"]') as HTMLElement;
    expect(statusBanner).not.toBeNull();
    expect(
      within(statusBanner).getByRole('link', { name: /Ir para Refeições/i }),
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
    expect(screen.getByText(/^Pendente$/i)).toBeInTheDocument();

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

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    // Painel já abre diretamente funcional sem guia inicial ou sugestão de 1ª refeição
    expect(await screen.findByText(/Consumidas/i)).toBeInTheDocument();
    expect(screen.getByText(/^Meta$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Restantes$/i)).toBeInTheDocument();
    expect(screen.queryByText(/Primeiros passos/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Próximo passo sugerido: registre sua primeira refeição de hoje/i),
    ).not.toBeInTheDocument();
  });
});
