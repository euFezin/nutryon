import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { AddFoodModal } from '@/pages/CalorieTrackerPage/AddFoodModal';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Seleção de Alimentos: TACO + TBCA/USP, indisponíveis e filtros', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_food_ux_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Marina Rocha',
      email: 'marina@nutryon.app',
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

  it('bloqueia registro silencioso com 0 kcal para TACO #458, oferece atalho para TBCA/USP e preserva gramagem editada ao alternar alimentos', async () => {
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

    // 1. Pesquisa TACO #458 (Leite, de vaca, integral) que possui '*' na fonte oficial (sem badge técnica no card de resultado)
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'leite de vaca integral' },
    });

    const unavailableMilk = await within(dialog).findByRole(
      'option',
      { name: /Leite integral.*Dados indisponíveis na fonte/i },
      { timeout: 3000 },
    );
    expect(unavailableMilk).not.toHaveTextContent(/TACO #458/i);
    fireEvent.click(unavailableMilk);

    // Exibe alerta explícito e desabilita inclusão para não registrar 0 kcal
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /Dados nutricionais indisponíveis na fonte oficial/i,
    );
    expect(within(dialog).getByRole('button', { name: /Incluir na listinha/i })).toBeDisabled();

    // 2. Define gramagem manual (180) e aciona atalho "Buscar equivalente na TBCA/USP"
    const gramsInput = within(dialog).getByLabelText(/Quantidade consumida/i) as HTMLInputElement;
    fireEvent.change(gramsInput, { target: { value: '180' } });

    fireEvent.click(within(dialog).getByRole('button', { name: /Buscar equivalente na TBCA\/USP/i }));

    // Confirma encontro de Leite integral UHT mantendo 180
    const tbcaMilk = await within(dialog).findByRole(
      'option',
      { name: /Leite integral UHT/i },
      { timeout: 3000 },
    );
    fireEvent.click(tbcaMilk);

    expect(
      (within(dialog).getByLabelText(/Quantidade consumida/i) as HTMLInputElement).value,
    ).toBe('180');
    expect(
      within(dialog).getByRole('button', { name: /Incluir na listinha/i }),
    ).not.toBeDisabled();
  });

  it('redireciona /alimentos para /rastreador e exibe catálogo TBCA/USP dentro do AddFoodModal', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/alimentos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // /alimentos agora redireciona direto para /rastreador (Refeições)
    expect(await screen.findByRole('heading', { name: /^Refeições$/i })).toBeInTheDocument();

    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz polido cozido' },
    });

    const riceOptions = await within(dialog).findAllByRole(
      'option',
      { name: /Arroz cozido.*polido/i },
      { timeout: 3000 },
    );
    expect(riceOptions.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(riceOptions[0]);
    expect(within(dialog).getByLabelText(/Quantidade consumida/i)).toBeInTheDocument();
  });

  it('impede que respostas lentas de buscas anteriores sobrescrevam resultados mais recentes no AddFoodModal', async () => {
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    const originalSearch = trackerService.searchCatalogWithMeta.bind(trackerService);
    const slowResolver: { resolve: (() => void) | null } = { resolve: null };

    vi.spyOn(trackerService, 'searchCatalogWithMeta').mockImplementation(
      async (userId, options) => {
        if (options?.query === 'banana') {
          await new Promise<void>((resolve) => {
            slowResolver.resolve = resolve;
          });
        }
        return originalSearch(userId, options);
      },
    );

    render(
      <MemoryRouter>
        <AddFoodModal
          userId="user-race"
          mealName="Almoço"
          trackerService={trackerService}
          onConfirm={async () => undefined}
          onClose={() => undefined}
        />
      </MemoryRouter>,
    );

    const dialog = await screen.findByRole('dialog');
    const searchInput = within(dialog).getByLabelText(/Pesquisar alimento/i);

    // 1. Dispara busca "banana" (ficará pendente propositalmente)
    fireEvent.change(searchInput, { target: { value: 'banana' } });
    await waitFor(
      () => {
        expect(slowResolver.resolve).not.toBeNull();
      },
      { timeout: 2000 },
    );

    // 2. Antes da resposta antiga chegar, usuário limpa e busca "feijao carioca"
    fireEvent.change(searchInput, { target: { value: 'feijao carioca' } });

    try {
      const beansOptions = await within(dialog).findAllByRole(
        'option',
        { name: /Feijão,? carioca/i },
        { timeout: 3000 },
      );
      expect(beansOptions.length).toBeGreaterThanOrEqual(1);

      // 3. Agora a resposta antiga ("banana") finalmente resolve -> NÃO deve sobrescrever "feijao carioca"
      slowResolver.resolve?.();
      await new Promise((resolve) => setTimeout(resolve, 60));

      expect(
        within(dialog).getAllByRole('option', { name: /Feijão,? carioca/i }).length,
      ).toBeGreaterThanOrEqual(1);
      expect(within(dialog).queryByRole('option', { name: /Banana/i })).not.toBeInTheDocument();
    } finally {
      slowResolver.resolve?.();
    }
  });

  it('no modo mobile (<= 820px), navega em 2 etapas no AddFoodModal preservando busca e gramagem ao voltar', async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: /max-width:\s*(820|768)px/.test(query),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    try {
      const trackerService = new CalorieTrackerService(
        bundle.repositories.mealLogs,
        bundle.repositories.foodCatalog,
        bundle.repositories.customFoods,
        bundle.repositories.tbcaCatalog,
      );
      const onConfirm = vi.fn().mockResolvedValue(undefined);

      render(
        <MemoryRouter>
          <AddFoodModal
            userId="user-mobile-steps"
            mealName="Almoço"
            trackerService={trackerService}
            onConfirm={onConfirm}
            onClose={() => undefined}
          />
        </MemoryRouter>,
      );

      const dialog = await screen.findByRole('dialog');

      // Etapa 1 (browse): busca e pílulas de filtro visíveis no topo, sem barra inferior antes de escolher
      expect(within(dialog).getByLabelText(/Pesquisar alimento/i)).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /^Todos$/i })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /^Recentes$/i })).toBeInTheDocument();
      expect(
        within(dialog).queryByRole('button', { name: /Ajustar porção/i }),
      ).not.toBeInTheDocument();
      expect(
        within(dialog).queryByRole('button', { name: /Adicionar à refeição/i }),
      ).not.toBeInTheDocument();

      fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
        target: { value: 'arroz integral cozido' },
      });

      const riceOption = (
        await within(dialog).findAllByRole(
          'option',
          { name: /Arroz integral cozido/i },
          { timeout: 3000 },
        )
      )[0];
      fireEvent.click(riceOption);

      // Etapa 2 (confirm): seleciona antes de entrar na listinha, exibe "Voltar aos resultados", input de gramas e CTA "Incluir na listinha"
      expect(
        within(dialog).queryByRole('button', { name: /1 item ·/i }),
      ).not.toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: /Voltar aos resultados/i }),
      ).toBeInTheDocument();
      const gramsInput = within(dialog).getByLabelText(/Quantidade consumida/i) as HTMLInputElement;
      fireEvent.change(gramsInput, { target: { value: '180' } });

      // Volta para Etapa 1 -> busca preservada e atalho "Ajustar porção" disponível antes mesmo de incluir na listinha
      fireEvent.click(within(dialog).getByRole('button', { name: /Voltar aos resultados/i }));
      expect(
        (within(dialog).getByLabelText(/Pesquisar alimento/i) as HTMLInputElement).value,
      ).toBe('arroz integral cozido');

      fireEvent.click(within(dialog).getByRole('button', { name: /Ajustar porção/i }));
      expect(
        (within(dialog).getByLabelText(/Quantidade consumida/i) as HTMLInputElement).value,
      ).toBe('180');
      fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));

      // Volta para lista com o item na listinha (180 g), oculta barra redundante "Ajustar porção" e permite expandir e confirmar pela barra fixa inferior
      expect(within(dialog).getByText(/Na listinha · 180 g/i)).toBeInTheDocument();
      expect(
        within(dialog).queryByRole('button', { name: /Ajustar porção/i }),
      ).not.toBeInTheDocument();
      const batchSummaryBtn = within(dialog).getByRole('button', { name: /1 item ·/i });
      fireEvent.click(batchSummaryBtn);
      expect(batchSummaryBtn).toHaveAttribute('aria-expanded', 'true');
      const confirmBatchBtn = within(dialog).getByRole('button', { name: /Adicionar à refeição/i });
      expect(confirmBatchBtn).toHaveAttribute('aria-label', 'Adicionar à refeição');
      expect(within(confirmBatchBtn).getByText('Adicionar')).toBeInTheDocument();
      fireEvent.click(confirmBatchBtn);
      await waitFor(() => {
        expect(onConfirm).toHaveBeenCalledWith(
          expect.any(String),
          180,
          expect.any(String),
          expect.any(Object),
          undefined,
        );
      });
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('prioriza Pão francês limpo no topo do AddFoodModal ao pesquisar "pao frances" e preserva rastreabilidade no detalhe', async () => {
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    render(
      <MemoryRouter>
        <AddFoodModal
          userId="user-pao-ranking"
          mealName="Café da manhã"
          trackerService={trackerService}
          onConfirm={async () => undefined}
          onClose={() => undefined}
        />
      </MemoryRouter>,
    );

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'pao frances' },
    });

    await waitFor(
      () => {
        const listbox = within(dialog).getByRole('listbox', { name: /Resultados de alimentos/i });
        const options = within(listbox).getAllByRole('option');
        expect(options.length).toBeGreaterThanOrEqual(4);
        // Primeiro resultado deve ser Pão francês (não Pão francês com geleia)
        expect(options[0].textContent).toMatch(/^Pão francês(?! com)/i);
        expect(options[1].textContent).toMatch(/^Pão francês(?! com)/i);
      },
      { timeout: 3000 },
    );

    // Painel de detalhe permanece limpo sem a linha técnica "Registro na fonte:"
    expect(within(dialog).queryByText(/Registro na fonte:/i)).not.toBeInTheDocument();

    // Etapa 2 (1.9.0): "arroz branco" retorna arroz cozido no topo exibindo badge discreto de preparo
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz branco' },
    });
    await waitFor(
      () => {
        const listbox = within(dialog).getByRole('listbox', { name: /Resultados de alimentos/i });
        const riceOptions = within(listbox).getAllByRole('option');
        expect(riceOptions.length).toBeGreaterThan(0);
        expect(riceOptions[0]).toHaveTextContent(/Arroz/i);
        expect(riceOptions[0]).toHaveTextContent(/Cozido/i);
      },
      { timeout: 3000 },
    );
  });

  it('exibe suplementos genéricos com selo Genérico · Estimativa, coexistência com personalizado, banner orientativo e atalho pelo rótulo sem macros preenchidos', async () => {
    const now = new Date().toISOString();
    await bundle.repositories.customFoods.save({
      id: 'custom-whey-usuario',
      userId,
      name: 'Whey Growth Chocolate',
      brandOrNotes: 'Growth · meu rótulo',
      category: 'Industrializados e suplementos',
      servingLabel: '1 scoop',
      servingGrams: 30,
      per100g: { kcal: 400, proteinG: 70, carbsG: 15, fatG: 6.5, fiberG: null, sodiumMg: null },
      createdAt: now,
      updatedAt: now,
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

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Pesquisar alimento/i)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'whey' },
    });

    await waitFor(
      () => {
        const listbox = within(dialog).getByRole('listbox', { name: /Resultados de alimentos/i });
        // Coexistência: alimento personalizado do usuário aparece junto com WPC, WPI e WPH genéricos
        expect(within(listbox).getByText('Whey Growth Chocolate')).toBeInTheDocument();
        expect(within(listbox).getByText('Whey Protein Concentrado (WPC)')).toBeInTheDocument();
        expect(within(listbox).getByText('Whey Protein Isolado (WPI)')).toBeInTheDocument();
        expect(within(listbox).getByText('Whey Protein Hidrolisado (WPH)')).toBeInTheDocument();
        expect(
          within(listbox).getAllByText('Estimativa IA').length,
        ).toBeGreaterThanOrEqual(3);
      },
      { timeout: 3000 },
    );

    // Banner orientativo abre cadastro rápido inline pelo rótulo com identificação e porção pré-preenchidas e macros VAZIOS
    expect(
      within(dialog).getByText(/Suplementos variam conforme marca, sabor e formulação/i),
    ).toBeInTheDocument();
    const labelBtn = within(dialog).getAllByRole('button', {
      name: /Cadastrar meu produto pelo rótulo/i,
    })[0];
    fireEvent.click(labelBtn);

    expect(
      await within(dialog).findByRole('heading', { name: /Novo alimento/i }),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Nome do alimento/i)).toHaveValue('whey');
    expect(within(dialog).getByLabelText(/^Categoria$/i)).toHaveValue(
      'Industrializados e suplementos',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /^Próximo$/i }));
    expect(
      await within(dialog).findByRole('heading', { name: /Valores nutricionais/i }),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Descrição da porção/i)).toHaveValue('1 scoop');
    expect(within(dialog).getByLabelText(/Peso da porção/i)).toHaveValue(30);
    expect(within(dialog).getByLabelText(/Calorias/i)).toHaveValue(null);
    expect(within(dialog).getByLabelText(/Proteínas/i)).toHaveValue(null);
    expect(within(dialog).getByLabelText(/Carboidratos/i)).toHaveValue(null);
    expect(within(dialog).getByLabelText(/Gorduras/i)).toHaveValue(null);
  });

  it('organiza Favoritos em aba própria no AddFoodModal com estado vazio, filtro de busca e remoção imediata', async () => {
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

    let dialog = await screen.findByRole('dialog');

    // 1. Pílula Favoritos vazia exibe orientação clara e atalho para explorar o catálogo
    fireEvent.click(within(dialog).getByRole('button', { name: /^Favoritos/i }));
    expect(
      await within(dialog).findByText(/Você ainda não marcou alimentos como favoritos/i),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /Explorar catálogo/i }));
    expect(within(dialog).getByRole('button', { name: /^Todos$/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // 2. Busca "pao frances", seleciona e favorita no cabeçalho do detalhe
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'pao frances' },
    });

    const initialListbox = within(dialog).getByRole('listbox', {
      name: /Resultados de alimentos/i,
    });
    const breadOption = (
      await within(initialListbox).findAllByRole(
        'option',
        { name: /Pão francês/i },
        { timeout: 3000 },
      )
    )[0];
    fireEvent.click(breadOption);
    fireEvent.click(
      await within(dialog).findByRole('button', { name: /Adicionar Pão francês aos favoritos/i }),
    );

    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: /Favoritos \(1\)/i })).toBeInTheDocument();
    });

    // 3. Favorita um segundo alimento ("Arroz integral cozido")
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    const riceOption = (
      await within(initialListbox).findAllByRole(
        'option',
        { name: /Arroz integral cozido/i },
        { timeout: 3000 },
      )
    )[0];
    fireEvent.click(riceOption);
    fireEvent.click(
      await within(dialog).findByRole('button', {
        name: /Adicionar Arroz integral cozido aos favoritos/i,
      }),
    );

    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: /Favoritos \(2\)/i })).toBeInTheDocument();
    });

    // 4. Fecha e reabre o modal -> na aba Favoritos constam os 2 itens
    fireEvent.click(within(dialog).getByRole('button', { name: /Fechar seleção de alimentos/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(addButtons[0]);
    dialog = await screen.findByRole('dialog');

    const reopenedFavPill = await within(dialog).findByRole('button', {
      name: /Favoritos \(2\)/i,
    });
    fireEvent.click(reopenedFavPill);

    const listbox = within(dialog).getByRole('listbox', { name: /Resultados de alimentos/i });
    await waitFor(() => {
      const options = within(listbox).getAllByRole('option');
      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent(/Arroz integral cozido/i);
      expect(options[1]).toHaveTextContent(/Pão francês/i);
    });

    // 5. Filtra dentro da lista Favoritos pelo campo de busca
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'pao' },
    });
    await waitFor(() => {
      const filteredOptions = within(listbox).getAllByRole('option');
      expect(filteredOptions).toHaveLength(1);
      expect(filteredOptions[0]).toHaveTextContent(/Pão francês/i);
    });

    // 6. Seleciona o item e desfavorita pelo cabeçalho de detalhe, confirmando remoção imediata
    fireEvent.click(within(listbox).getAllByRole('option')[0]);
    fireEvent.click(
      await within(dialog).findByRole('button', { name: /Remover Pão francês dos favoritos/i }),
    );
    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: /Favoritos \(1\)/i })).toBeInTheDocument();
      expect(
        within(listbox).getByText(/Nenhum favorito encontrado para os filtros informados/i),
      ).toBeInTheDocument();
    });
  });

  it('exibe lista Recentes no AddFoodModal com última porção pré-preenchida automaticamente', async () => {
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );

    // Registra dois alimentos com porções distintas
    await trackerService.addFoodToMeal(userId, '2026-12-12', 'meal-breakfast', 'taco-53', 70, 'taco');
    await trackerService.addFoodToMeal(userId, '2026-12-14', 'meal-lunch', 'taco-410', 180, 'taco');

    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <AddFoodModal
          userId={userId}
          mealName="Almoço"
          trackerService={trackerService}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      </MemoryRouter>,
    );

    const dialog = await screen.findByRole('dialog');
    const recentPill = within(dialog).getByRole('button', { name: /^Recentes$/i });
    fireEvent.click(recentPill);

    const listbox = within(dialog).getByRole('listbox', { name: /Resultados de alimentos/i });
    await waitFor(() => {
      const options = within(listbox).getAllByRole('option');
      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent(/Última: 180 g/i);
      expect(options[1]).toHaveTextContent(/Última: 70 g/i);
    });

    // Primeiro recente selecionado já pré-preenche 180 g e entra na listinha
    const gramsInput = (await within(dialog).findByLabelText(
      /Quantidade consumida/i,
    )) as HTMLInputElement;
    expect(gramsInput.value).toBe('180');

    // Ao clicar no segundo recente (Pão francês — 70 g), pré-preenche 70 g antes de incluir na listinha
    const secondOption = within(listbox).getAllByRole('option')[1];
    fireEvent.click(secondOption);
    expect(gramsInput.value).toBe('70');

    // Inclui na listinha e confirma adição com os 70 g pré-preenchidos
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(
        'taco-53',
        70,
        'taco',
        expect.objectContaining({ id: 'taco-53' }),
        undefined,
      );
    });
  });

  it('suporta listinha em lote no AddFoodModal: adiciona múltiplos itens sem fechar, permite editar/remover, confirma descarte e grava em lote no final', async () => {
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onConfirmBatch = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <AddFoodModal
          userId={userId}
          mealName="Almoço"
          trackerService={trackerService}
          onConfirm={onConfirm}
          onConfirmBatch={onConfirmBatch}
          onClose={onClose}
        />
      </MemoryRouter>,
    );

    const dialog = await screen.findByRole('dialog');
    const searchInput = within(dialog).getByLabelText(/Pesquisar alimento/i);

    fireEvent.change(searchInput, { target: { value: 'arroz integral cozido' } });
    const riceOption = (
      await within(dialog).findAllByRole('option', { name: /Arroz integral cozido/i })
    )[0];
    fireEvent.click(riceOption);
    // Ainda não entra na listinha antes de informar o peso e confirmar Incluir na listinha
    expect(within(dialog).queryByRole('button', { name: /1 item ·/i })).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Quantidade consumida/i), {
      target: { value: '150' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));

    // Modal permanece aberta após primeiro item e exibe badge + barra fixa
    expect(onClose).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/Na listinha · 150 g/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /1 item ·/i })).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'feijao carioca cozido' } });
    const beanOption = (
      await within(dialog).findAllByRole('option', { name: /Feijão.*carioca.*cozido/i })
    )[0];
    fireEvent.click(beanOption);
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));

    // 2 itens acumulados na barra inferior
    expect(within(dialog).getByRole('button', { name: /2 itens ·/i })).toBeInTheDocument();

    // Tentar fechar com itens pendentes exibe confirmação de descarte
    fireEvent.click(within(dialog).getByRole('button', { name: /Fechar seleção de alimentos/i }));
    expect(
      within(dialog).getByRole('alertdialog', { name: /Confirmar descarte da listinha/i }),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /Continuar editando/i }));
    expect(onClose).not.toHaveBeenCalled();

    // Confirma gravação única em lote e fecha modal
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));
    await waitFor(() => {
      expect(onConfirmBatch).toHaveBeenCalledTimes(1);
    });
    expect(onConfirmBatch).toHaveBeenCalledWith(
      [
        expect.objectContaining({ grams: 150 }),
        expect.objectContaining({ grams: 100 }),
      ],
      undefined,
    );
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('oferece medidas caseiras calibradas com multiplicador 2x, guia visual, exclusão de suplementos e criação rápida inline no AddFoodModal', async () => {
    const trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <AddFoodModal
          userId={userId}
          mealName="Almoço"
          trackerService={trackerService}
          onConfirm={onConfirm}
          onClose={() => undefined}
        />
      </MemoryRouter>,
    );

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz branco' },
    });

    const riceOption = (
      await within(dialog).findAllByRole(
        'option',
        { name: /Arroz.*Cozido/i },
        { timeout: 3000 },
      )
    )[0];
    fireEvent.click(riceOption);

    // No Modo Padrão, Porção Caseira começa desligada e o input manual de g/ml fica visível
    expect(within(dialog).getByLabelText(/Quantidade consumida/i)).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('group', { name: /Medidas caseiras calibradas/i }),
    ).not.toBeInTheDocument();

    // Ativa Porção Caseira no painel de detalhe: oculta input manual de g/ml e exibe medidas + multiplicador + legenda Estimativa
    const householdBtn = within(dialog).getByRole('button', { name: /^Caseira$/i });
    fireEvent.click(householdBtn);
    expect(householdBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).queryByLabelText(/Quantidade consumida/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '100 g' })).not.toBeInTheDocument();

    const measureGroup = within(dialog).getByRole('group', { name: /Medidas caseiras calibradas/i });
    fireEvent.click(within(measureGroup).getByRole('button', { name: /1 colher de sopa cheia/i }));
    expect(within(dialog).getByText(/Estimativa: ~25 g/i)).toBeInTheDocument();

    // Multiplicador 2x dobra 25 g -> 50 g e controle livre permite escolher qualquer multiplicador (ex.: 5x -> 125 g)
    fireEvent.click(within(dialog).getByRole('button', { name: '2×' }));
    expect(within(dialog).getByText(/Estimativa: ~50 g/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Aumentar porções/i }));
    expect(within(dialog).getByText(/Estimativa: ~75 g/i)).toBeInTheDocument();

    const multInput = within(dialog).getByLabelText(/Quantidade de porções/i);
    fireEvent.change(multInput, { target: { value: '5' } });
    expect(within(dialog).getByText(/Estimativa: ~125 g/i)).toBeInTheDocument();

    // Guia abre e exibe Palma da mão / Punho fechado / Polegar
    fireEvent.click(within(dialog).getByRole('button', { name: /Guia de porções/i }));
    expect(within(dialog).getByText(/Palma da mão:/i)).toBeInTheDocument();

    // Para suplementos, mesmo com Porção Caseira ativa, medidas caseiras NÃO aparecem e input/scoop permanecem visíveis
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'whey' },
    });
    const wpcOption = await within(dialog).findByRole(
      'option',
      { name: /Whey Protein Concentrado \(WPC\)/i },
      { timeout: 3000 },
    );
    fireEvent.click(wpcOption);
    expect(
      within(dialog).queryByRole('group', { name: /Medidas caseiras calibradas/i }),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Quantidade consumida/i)).toBeInTheDocument();

    // Alternar para Manual traz o input de gramas de volta para alimentos comuns
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz branco' },
    });
    const reselectedRice = (
      await within(dialog).findAllByRole(
        'option',
        { name: /Arroz.*Cozido/i },
        { timeout: 3000 },
      )
    )[0];
    fireEvent.click(reselectedRice);
    fireEvent.click(within(dialog).getByRole('button', { name: /^Manual$/i }));

    // Criar Alimento inline salva e já seleciona para adicionar à refeição (sem PersistenceProvider abre formulário direto)
    fireEvent.click(within(dialog).getByRole('button', { name: /Criar Alimento/i }));
    fireEvent.change(within(dialog).getByLabelText(/Nome do alimento/i), {
      target: { value: 'Bolo fit de banana' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Próximo$/i }));
    fireEvent.change(within(dialog).getByLabelText(/Calorias/i), { target: { value: '210' } });
    fireEvent.change(within(dialog).getByLabelText(/Proteínas/i), { target: { value: '12' } });
    fireEvent.change(within(dialog).getByLabelText(/Carboidratos/i), { target: { value: '28' } });
    fireEvent.change(within(dialog).getByLabelText(/Gorduras/i), { target: { value: '5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Salvar e selecionar/i }));

    await waitFor(() => {
      expect(within(dialog).getByRole('heading', { name: /Bolo fit de banana/i })).toBeInTheDocument();
    });
  });

  it('mobile: popstate desfoca input focado primeiro e recua de Detalhes do Alimento para listagem preservando a listinha', async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('max-width: 768px') || query.includes('max-width: 820px'),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      const trackerService = new CalorieTrackerService(
        bundle.repositories.mealLogs,
        bundle.repositories.foodCatalog,
        bundle.repositories.customFoods,
        bundle.repositories.tbcaCatalog,
      );
      const onClose = vi.fn();

      render(
        <MemoryRouter>
          <AddFoodModal
            userId={userId}
            mealName="Almoço"
            trackerService={trackerService}
            onConfirm={vi.fn().mockResolvedValue(undefined)}
            onConfirmBatch={vi.fn().mockResolvedValue(undefined)}
            onClose={onClose}
          />
        </MemoryRouter>,
      );

      const dialog = await screen.findByRole('dialog');
      const searchInput = within(dialog).getByLabelText(/Pesquisar alimento/i) as HTMLInputElement;
      searchInput.focus();
      expect(document.activeElement).toBe(searchInput);

      // 1º popstate com teclado/input focado: faz blur primeiro sem fechar o modal
      fireEvent(window, new PopStateEvent('popstate'));
      expect(document.activeElement).not.toBe(searchInput);
      expect(onClose).not.toHaveBeenCalled();

      // Busca arroz e adiciona rapidamente à listinha; depois entra em Detalhes do Alimento
      fireEvent.change(searchInput, { target: { value: 'arroz branco' } });
      const riceOption = (
        await within(dialog).findAllByRole(
          'option',
          { name: /Arroz.*Cozido/i },
          { timeout: 3000 },
        )
      )[0];
      const quickAddBtn = within(dialog).getAllByRole('button', {
        name: /Incluir .* na listinha/i,
      })[0];
      fireEvent.click(quickAddBtn);
      expect(await within(dialog).findByText(/1 item ·/i)).toBeInTheDocument();

      fireEvent.click(riceOption);
      expect(await within(dialog).findByRole('button', { name: /Voltar aos resultados/i })).toBeInTheDocument();

      // popstate em Detalhes do Alimento -> volta apenas para a busca preservando a listinha
      fireEvent(window, new PopStateEvent('popstate'));
      await waitFor(() => {
        expect(within(dialog).getByLabelText(/Pesquisar alimento/i)).toBeInTheDocument();
      });
      expect(within(dialog).getByText(/1 item ·/i)).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();

      // popstate com listinha preenchida abre confirmação inline e novo popstate apenas fecha o banner
      fireEvent(window, new PopStateEvent('popstate'));
      expect(
        await within(dialog).findByRole('alertdialog', { name: /Confirmar descarte da listinha/i }),
      ).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();

      fireEvent(window, new PopStateEvent('popstate'));
      await waitFor(() => {
        expect(
          within(dialog).queryByRole('alertdialog', { name: /Confirmar descarte da listinha/i }),
        ).not.toBeInTheDocument();
      });
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('exibe botão de limpeza rápida apenas quando há texto na busca e mantém o foco no input ao limpar', async () => {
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
    const searchInput = within(dialog).getByLabelText(/Pesquisar alimento/i) as HTMLInputElement;

    expect(within(dialog).queryByRole('button', { name: /Limpar busca/i })).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'banana' } });
    const clearBtn = await within(dialog).findByRole('button', { name: /Limpar busca/i });
    fireEvent.click(clearBtn);

    expect(searchInput.value).toBe('');
    expect(document.activeElement).toBe(searchInput);
    expect(within(dialog).queryByRole('button', { name: /Limpar busca/i })).not.toBeInTheDocument();
  });
});
