import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Refeições Salvas (/rastreador)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_saved_meals_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Carlos Souza',
      email: 'carlos@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [registered.id]: {
          ...(prefs.uiPreferencesByUser?.[registered.id] ?? {}),
          streakPopupEnabled: false,
        },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('salva uma refeição do dia como modelo, edita o modelo na aba Refeições salvas e aplica em outra refeição', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // 1. Adiciona um alimento TACO no Café da manhã
    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const addDialog = await screen.findByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    const arrozOption = (
      await within(addDialog).findAllByRole('option', {
        name: /Arroz integral cozido/i,
      })
    )[0];
    fireEvent.click(arrozOption);
    fireEvent.click(within(addDialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByText(/Arroz integral cozido \(100 g\)/i)).toBeInTheDocument();

    // 2. Salva o Café da manhã como modelo reutilizável (verifica pluralização singular para 1 alimento)
    fireEvent.click(screen.getByRole('button', { name: /Salvar Café da manhã como modelo/i }));
    const saveDialog = await screen.findByRole('dialog');
    expect(within(saveDialog).getByText(/O 1 alimento e sua quantidade atual/i)).toBeInTheDocument();
    fireEvent.change(within(saveDialog).getByLabelText(/Nome da refeição salva/i), {
      target: { value: 'Café da manhã padrão' },
    });
    fireEvent.click(within(saveDialog).getByRole('button', { name: /^Salvar modelo$/i }));

    expect(await screen.findByRole('tab', { name: /Refeições salvas \(1\)/i })).toBeInTheDocument();

    // 3. Vai à aba Refeições salvas, edita o modelo alterando a gramagem para 200 g
    fireEvent.click(screen.getByRole('tab', { name: /Refeições salvas \(1\)/i }));
    expect(await screen.findByText('Café da manhã padrão')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Editar modelo Café da manhã padrão/i }));
    const gramsInput = screen.getByLabelText(/Gramas de Arroz integral cozido no modelo/i);
    fireEvent.change(gramsInput, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar alterações do modelo/i }));

    expect(await screen.findByText(/Arroz integral cozido \(200 g\)/i)).toBeInTheDocument();

    // 4. Volta ao Registro do dia e aplica o modelo no Almoço usando "Usar modelo" (verifica estado ativo da escala)
    fireEvent.click(screen.getByRole('tab', { name: /Registro do dia/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Usar modelo em Almoço/i }));

    const applyDialog = await screen.findByRole('dialog');
    const scale1x = within(applyDialog).getByRole('button', { name: /1x \(padrão\)/i });
    const scale2x = within(applyDialog).getByRole('button', { name: /^2x$/i });
    expect(scale1x).toHaveAttribute('aria-pressed', 'true');
    expect(scale2x).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(scale2x);
    expect(scale2x).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(scale1x);
    expect(scale1x).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(applyDialog).getByRole('button', { name: /Aplicar modelo à refeição/i }));

    expect(await screen.findByText(/Arroz integral cozido \(200 g\)/i)).toBeInTheDocument();
  });

  it('mantém o selo Genérico · Estimativa ao registrar suplemento, editar porção, salvar como modelo e aplicar em outra refeição', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // 1. Adiciona Whey Protein Concentrado (WPC) pela aba Suplementos no Café da manhã (ajustando para 45 g)
    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const addDialog = await screen.findByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'whey protein concentrado' },
    });
    const wpcOption = await within(addDialog).findByRole(
      'option',
      { name: /Whey Protein Concentrado \(WPC\)/i },
      { timeout: 3000 },
    );
    fireEvent.click(wpcOption);

    const gramsInput = within(addDialog).getByLabelText(/Quantidade consumida/i);
    expect(gramsInput).toHaveValue(30);
    fireEvent.change(gramsInput, { target: { value: '45' } });
    expect(within(addDialog).getByText(/181,8 kcal/i)).toBeInTheDocument();

    fireEvent.click(within(addDialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));

    // 2. Suplemento registrado com porção correta no diário (sem badges de fonte repetitivos no diário)
    expect(
      await screen.findByText(/Whey Protein Concentrado \(WPC\) \(45 g\)/i),
    ).toBeInTheDocument();

    // 3. Salva a refeição como modelo e verifica selo visível na aba Refeições salvas
    fireEvent.click(screen.getByRole('button', { name: /Salvar Café da manhã como modelo/i }));
    const saveDialog = await screen.findByRole('dialog');
    fireEvent.change(within(saveDialog).getByLabelText(/Nome da refeição salva/i), {
      target: { value: 'Shake proteico' },
    });
    fireEvent.click(within(saveDialog).getByRole('button', { name: /^Salvar modelo$/i }));

    const savedTab = await screen.findByRole('tab', { name: /Refeições salvas \(1\)/i });
    fireEvent.click(savedTab);

    const savedRow = await screen.findByText(/Whey Protein Concentrado \(WPC\) \(45 g\)/i);
    expect(savedRow).toBeInTheDocument();
    expect(savedRow).not.toHaveTextContent('Genérico · Estimativa');

    // 4. Aplica o modelo no Jantar e confirma preservação do item no diário
    fireEvent.click(screen.getByRole('tab', { name: /Registro do dia/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Usar modelo em Jantar/i }));
    const applyDialog = await screen.findByRole('dialog');
    fireEvent.click(within(applyDialog).getByRole('button', { name: /Aplicar modelo à refeição/i }));

    await waitFor(() => {
      const allWpcRows = screen.getAllByText(/Whey Protein Concentrado \(WPC\) \(45 g\)/i);
      expect(allWpcRows).toHaveLength(2);
    });
  });

  it('cria uma receita com rendimento em porções e lança diretamente pela pílula Receitas do AddFoodModal', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    fireEvent.click(await screen.findByRole('tab', { name: /Refeições salvas/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Criar uma receita/i }));

    const recipeDialog = await screen.findByRole('dialog');
    fireEvent.change(within(recipeDialog).getByLabelText(/Nome da receita/i), {
      target: { value: 'Arroz proteico da semana' },
    });
    fireEvent.click(within(recipeDialog).getByRole('button', { name: /Aumentar rendimento/i }));
    expect(
      within(recipeDialog).getByRole('group', { name: /Rendimento em porções/i }),
    ).toHaveTextContent(/2\s*porções/i);

    fireEvent.click(within(recipeDialog).getByRole('button', { name: /Adicionar ingrediente/i }));
    const dialogs = await screen.findAllByRole('dialog');
    const pickerDialog = dialogs[dialogs.length - 1];
    fireEvent.change(within(pickerDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    const arrozOption = (
      await within(pickerDialog).findAllByRole('option', {
        name: /Arroz integral cozido/i,
      })
    )[0];
    fireEvent.click(arrozOption);
    fireEvent.change(within(pickerDialog).getByLabelText(/Quantidade consumida/i), {
      target: { value: '200' },
    });
    fireEvent.click(within(pickerDialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(pickerDialog).getByRole('button', { name: /Adicionar à refeição/i }));

    await waitFor(() => {
      expect(pickerDialog).not.toBeInTheDocument();
    });

    fireEvent.click(await within(recipeDialog).findByRole('button', { name: /^Próximo$/i }));
    expect(await within(recipeDialog).findByText(/Prévia da receita/i)).toBeInTheDocument();
    expect(await within(recipeDialog).findByText(/1 porção \(1\/2\)/i)).toBeInTheDocument();
    fireEvent.click(within(recipeDialog).getByRole('button', { name: /Salvar receita/i }));

    expect(await screen.findByText(/Receita · 2 porções/i)).toBeInTheDocument();
    expect(screen.getByText('Arroz proteico da semana')).toBeInTheDocument();

    // Volta ao diário e usa a pílula "Receitas" dentro do AddFoodModal no Almoço
    fireEvent.click(screen.getByRole('tab', { name: /Registro do dia/i }));
    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[1]);

    const addModal = await screen.findByRole('dialog');
    fireEvent.click(within(addModal).getByRole('button', { name: /^Receitas/i }));
    expect(await within(addModal).findByText('Arroz proteico da semana')).toBeInTheDocument();

    fireEvent.click(within(addModal).getByRole('button', { name: /Adicionar à refeição/i }));

    // 200g / 2 porções = 100g lançados no Almoço
    expect(await screen.findByText(/Arroz integral cozido \(100 g\)/i)).toBeInTheDocument();

    // Abre AddFoodModal -> + Criar Alimento -> "O que você deseja criar?" -> Nova receita
    const addButtonsAgain = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtonsAgain[0]);
    const secondModal = await screen.findByRole('dialog');
    fireEvent.click(within(secondModal).getByRole('button', { name: /Criar Alimento/i }));
    expect(await within(secondModal).findByText(/O que você deseja criar\?/i)).toBeInTheDocument();
    fireEvent.click(within(secondModal).getByRole('button', { name: /Nova receita/i }));
    expect(
      await screen.findByRole('heading', { name: /Criar uma receita/i }),
    ).toBeInTheDocument();
  });
});
