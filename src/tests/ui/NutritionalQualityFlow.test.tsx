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

    // Pesquisa por "pao frances" na aba TACO
    fireEvent.click(within(dialog).getByRole('tab', { name: /Tabela TACO/i }));
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'pao frances' },
    });

    const paoOption = await within(dialog).findByRole(
      'option',
      { name: /Pão francês.*TACO #53/i },
      { timeout: 3000 },
    );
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

  it('permite cadastrar açúcares opcionais em Meus alimentos, alerta sódio excedido no resumo diário recolhido e ajusta referências inline', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/alimentos?tab=custom']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // 1. Cadastra alimento personalizado com fibras, sódio elevado e açúcares totais
    fireEvent.change(await screen.findByLabelText(/Nome do alimento/i), {
      target: { value: 'Molho shoyu adocicado' },
    });
    fireEvent.change(screen.getByLabelText(/Calorias/i), { target: { value: '120' } });
    fireEvent.change(screen.getByLabelText(/Proteínas/i), { target: { value: '6' } });
    fireEvent.change(screen.getByLabelText(/Carboidratos/i), { target: { value: '24' } });
    fireEvent.change(screen.getByLabelText(/Gorduras/i), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText(/Fibras \(opcional\)/i), { target: { value: '1.5' } });
    fireEvent.change(screen.getByLabelText(/Sódio \(opcional\)/i), { target: { value: '2400' } });
    fireEvent.change(screen.getByLabelText(/Açúcares totais \(opcional\)/i), {
      target: { value: '14' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Salvar alimento personalizado/i }));

    expect(
      await screen.findByText(/Alimento "Molho shoyu adocicado" cadastrado em Meus alimentos/i),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Açúcares: 14 g/i)).toBeInTheDocument();

    // 2. Registra no diário hoje via botão do card
    fireEvent.click(
      screen.getByRole('button', { name: /Adicionar Molho shoyu adocicado ao diário de hoje/i }),
    );
    const logDialog = await screen.findByRole('dialog');
    fireEvent.click(within(logDialog).getByRole('button', { name: /Adicionar ao diário/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 3. Vai para o Rastreador e verifica selo discreto no acordeão fechado + expansão com açúcares
    fireEvent.click(screen.getByRole('link', { name: /Ver no Rastreador/i }));

    const summaryToggle = await screen.findByRole('button', { name: /Exibir mais detalhes/i });
    expect(summaryToggle).toHaveAttribute('aria-expanded', 'false');
    expect(await within(summaryToggle).findByText(/Sódio acima da ref\./i)).toBeInTheDocument();

    fireEvent.click(summaryToggle);
    expect(summaryToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Açúcares totais/i)).toBeInTheDocument();
    expect(screen.getByText(/14 g/i)).toBeInTheDocument();
    expect(screen.getByText(/Acima do limite referencial de 2\.000 mg\/dia/i)).toBeInTheDocument();

    // 4. Ajusta limite de sódio para 3000 mg inline -> selo de aviso desaparece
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

    // Botão Trimestral (90 dias) disponível e funcional
    const btn90 = await screen.findByRole('button', { name: /Trimestral \(90 dias\)/i });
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
