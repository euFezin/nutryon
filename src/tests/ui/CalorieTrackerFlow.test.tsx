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

describe('Fluxo Rastreador de Calorias + Tabela TACO', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_tracker_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    await auth.register({
      name: 'Pedro Alves',
      email: 'pedro@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('adiciona alimento TACO em uma refeição, edita gramas, cria refeição personalizada e remove item', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/rastreador']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /Rastreador de Calorias/i })).toBeInTheDocument();

    // Abre modal de adição no Café da manhã (primeiro botão "Adicionar alimento")
    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('tab', { name: /Tabela TACO/i }));
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });

    const option = await within(dialog).findByRole(
      'option',
      { name: /Arroz integral cozido/i },
      { timeout: 3000 },
    );
    fireEvent.click(option);
    fireEvent.click(within(dialog).getByRole('button', { name: '200 g' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByText('Arroz integral cozido (200 g)')).toBeInTheDocument();
    expect(screen.getAllByText(/247,1 kcal/i).length).toBeGreaterThanOrEqual(1);

    // Garante que o registro original da fonte permanece intocado no IndexedDB
    const persistedLogs = await bundle.repositories.mealLogs.listByUser(
      (await bundle.repositories.users.findByEmail('pedro@nutryon.app'))!.id,
    );
    expect(persistedLogs[0]?.meals[0]?.items[0]?.foodName).toBe('Arroz, integral, cozido');

    // Edita gramas inline para 100 g
    fireEvent.click(screen.getByRole('button', { name: /Editar gramas de Arroz integral cozido/i }));
    fireEvent.change(
      screen.getByLabelText(/Nova gramagem para Arroz integral cozido/i),
      { target: { value: '100' } },
    );
    fireEvent.click(screen.getByRole('button', { name: /^Salvar$/i }));

    expect(await screen.findByText('Arroz integral cozido (100 g)')).toBeInTheDocument();

    // Adiciona refeição personalizada "Ceia"
    fireEvent.change(screen.getByLabelText(/Adicionar refeição personalizada/i), {
      target: { value: 'Ceia' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Nova refeição/i }));

    expect(await screen.findByRole('heading', { name: 'Ceia' })).toBeInTheDocument();

    // Remove alimento adicionado e valida possibilidade de Desfazer via Toast
    fireEvent.click(screen.getByRole('button', { name: /Remover Arroz integral cozido/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Arroz integral cozido \(100 g\)/i)).not.toBeInTheDocument();
    });

    const undoBtn = await screen.findByRole('button', { name: /^Desfazer$/i });
    fireEvent.click(undoBtn);
    expect(await screen.findByText('Arroz integral cozido (100 g)')).toBeInTheDocument();

    // Remover refeição personalizada "Ceia" exige confirmação inline (Cancelar preserva; Confirmar remove)
    fireEvent.click(screen.getByRole('button', { name: /Remover refeição Ceia/i }));
    expect(screen.getByText(/Remover refeição\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Cancelar$/i }));
    expect(screen.getByRole('heading', { name: 'Ceia' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Remover refeição Ceia/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Confirmar$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Ceia' })).not.toBeInTheDocument();
    });
  });

  it('cria nova refeição dentro do modal de adição preservando busca, fonte TBCA, alimento e gramagem', async () => {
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

    // Alterna para TBCA/USP, busca leite integral e define 250 g
    fireEvent.click(within(dialog).getByRole('tab', { name: /TBCA\/USP/i }));
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'leite vaca integral uht' },
    });

    const milkOption = await within(dialog).findByRole(
      'option',
      { name: /Leite integral UHT/i },
      { timeout: 3000 },
    );
    fireEvent.click(milkOption);

    const gramsInput = within(dialog).getByLabelText(/Quantidade consumida/i) as HTMLInputElement;
    fireEvent.change(gramsInput, { target: { value: '250' } });

    // Cria nova refeição "Pré-treino" sem sair do modal
    fireEvent.click(within(dialog).getByRole('button', { name: /Nova refeição/i }));
    fireEvent.change(within(dialog).getByLabelText(/Nome da nova refeição/i), {
      target: { value: 'Pré-treino' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Criar refeição$/i }));

    // Confirma que a refeição foi criada e selecionada E TODO o contexto anterior foi preservado
    expect(await within(dialog).findByText(/Refeição "Pré-treino" criada/i)).toBeInTheDocument();
    expect(
      (within(dialog).getByLabelText(/Pesquisar alimento/i) as HTMLInputElement).value,
    ).toBe('leite vaca integral uht');
    expect(within(dialog).getByRole('tab', { name: /TBCA\/USP/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      (within(dialog).getByLabelText(/Quantidade consumida/i) as HTMLInputElement).value,
    ).toBe('250');

    // Confirma adição diretamente à refeição "Pré-treino"
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByRole('heading', { name: 'Pré-treino' })).toBeInTheDocument();
    expect(
      await screen.findByText(/Leite integral UHT \(250 g\)/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText('TBCA/USP').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/162,5 kcal/i).length).toBeGreaterThanOrEqual(1);
  });
});
