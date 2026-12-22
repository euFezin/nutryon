import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { CustomFoodService } from '@/application/CustomFoodService';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Qualidade Nutricional e Refinamento do Rastreador (v1.14.0 — Etapa 2)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_quality_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Clara Mendes',
      email: 'clara@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = registered.id;
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('remove textos redundantes no AddFoodModal, mantém acordeão fechado por padrão e oculta açúcares em itens TACO/TBCA', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const dialog = await screen.findByRole('dialog');

    // Textos redundantes removidos do topo do modal
    expect(within(dialog).queryByText(/Busca unificada na Tabela TACO/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Dica: digite o que você comeu/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/TACO: \d+ · TBCA:/i)).not.toBeInTheDocument();

    // Pesquisa por "pao frances" na busca unificada
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'pao frances' },
    });

    const paoOption = (
      await within(dialog).findAllByRole(
        'option',
        { name: /^Pão francês/i },
        { timeout: 3000 },
      )
    )[0];
    fireEvent.click(paoOption);

    // Acordeão de detalhes do alimento começa fechado
    const detailsToggle = within(dialog).getByRole('button', { name: /Exibir mais detalhes/i });
    expect(detailsToggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(dialog).queryByText(/^Fibras$/i)).not.toBeInTheDocument();

    // Ao expandir, exibe Fibras e Sódio proporcionais e NÃO exibe Açúcares totais (ausente na TACO)
    fireEvent.click(detailsToggle);
    expect(detailsToggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(dialog).getByText(/^Fibras$/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/^Sódio$/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Açúcares totais/i)).not.toBeInTheDocument();
  });

  it('exibe açúcares opcionais de alimento personalizado no diário, alerta sódio excedido no resumo recolhido e ajusta referências inline', async () => {
    const customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    await customFoodService.create(userId, {
      name: 'Molho shoyu adocicado',
      category: 'Condimentos e molhos',
      unit: 'g',
      mode: 'per100g',
      kcal: 120,
      proteinG: 6,
      carbsG: 24,
      fatG: 0,
      fiberG: 1.5,
      sodiumMg: 2400,
      sugarG: 14,
    });

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const addDialog = await screen.findByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText(/^Lista$/i), {
      target: { value: 'custom' },
    });
    const shoyuOption = await within(addDialog).findByRole('option', {
      name: /Molho shoyu adocicado/i,
    });
    fireEvent.click(shoyuOption);
    fireEvent.click(within(addDialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));

    // Verifica selo discreto no acordeão fechado + expansão com açúcares
    const summaryToggle = await screen.findByRole('button', { name: /Exibir mais detalhes/i });
    expect(summaryToggle).toHaveAttribute('aria-expanded', 'false');
    expect(await within(summaryToggle).findByText(/Sódio acima da ref\./i)).toBeInTheDocument();

    fireEvent.click(summaryToggle);
    expect(summaryToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Açúcares totais/i)).toBeInTheDocument();
    expect(screen.getByText(/14 g/i)).toBeInTheDocument();
    expect(screen.getByText(/Acima do limite referencial de 2\.000 mg\/dia/i)).toBeInTheDocument();

    // Ajusta limite de sódio para 3000 mg inline -> selo de aviso desaparece
    fireEvent.click(screen.getByRole('button', { name: /Ajustar referências/i }));
    fireEvent.change(screen.getByLabelText(/Limite referencial de sódio/i), {
      target: { value: '3000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar referências/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Sódio acima da ref\./i)).not.toBeInTheDocument();
    });
  });

  it('exibe janela de 90 dias e painel recolhível de qualidade nutricional em /evolucao?tab=reports', async () => {
    const customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    const food = await customFoodService.create(userId, {
      name: 'Refeição completa teste',
      category: 'Receitas caseiras',
      mode: 'per100g',
      kcal: 300,
      proteinG: 20,
      carbsG: 35,
      fatG: 8,
      fiberG: 6,
      sodiumMg: 450,
      sugarG: 4,
    });

    const today = toLocalISODate();
    await trackerService.addFoodToMeal(userId, today, 'meal-lunch', food.id, 200, 'custom');
    await trackerService.addFoodToMeal(userId, today, 'meal-dinner', food.id, 200, 'custom');

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/evolucao?tab=reports']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // Botão 90 dias disponível e funcional
    const btn90 = await screen.findByRole('button', { name: /^90 dias$/i });
    fireEvent.click(btn90);
    expect(btn90).toHaveAttribute('aria-pressed', 'true');

    // Painel de qualidade nutricional começa fechado
    const qualityToggle = await screen.findByRole('button', {
      name: /Exibir qualidade nutricional \(fibras e sódio\)/i,
    });
    expect(qualityToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Média diária de fibras/i)).not.toBeInTheDocument();

    // Ao expandir, exibe médias de fibras (24 g), sódio (1.800 mg) e açúcares totais (16 g)
    fireEvent.click(qualityToggle);
    expect(qualityToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Média diária de fibras/i)).toBeInTheDocument();
    expect(screen.getByText('24 g')).toBeInTheDocument();
    expect(screen.getByText(/Média diária de sódio/i)).toBeInTheDocument();
    expect(screen.getByText('1.800 mg')).toBeInTheDocument();
    expect(screen.getByText(/Média diária de açúcares totais/i)).toBeInTheDocument();
    expect(screen.getByText('16 g')).toBeInTheDocument();
  });
});
