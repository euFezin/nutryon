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
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento TACO/i), {
      target: { value: 'arroz integral cozido' },
    });

    const option = await within(dialog).findByRole('option', {
      name: /Arroz, integral, cozido/i,
    });
    fireEvent.click(option);
    fireEvent.click(within(dialog).getByRole('button', { name: '200 g' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByText('Arroz, integral, cozido (200 g)')).toBeInTheDocument();
    expect(screen.getAllByText(/247,1 kcal/i).length).toBeGreaterThanOrEqual(1);

    // Edita gramas inline para 100 g
    fireEvent.click(screen.getByRole('button', { name: /Editar gramas de Arroz, integral, cozido/i }));
    fireEvent.change(
      screen.getByLabelText(/Nova gramagem para Arroz, integral, cozido/i),
      { target: { value: '100' } },
    );
    fireEvent.click(screen.getByRole('button', { name: /^Salvar$/i }));

    expect(await screen.findByText('Arroz, integral, cozido (100 g)')).toBeInTheDocument();

    // Adiciona refeição personalizada "Ceia"
    fireEvent.change(screen.getByLabelText(/Adicionar refeição personalizada/i), {
      target: { value: 'Ceia' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Nova refeição/i }));

    expect(await screen.findByRole('heading', { name: 'Ceia' })).toBeInTheDocument();

    // Remove alimento adicionado
    fireEvent.click(screen.getByRole('button', { name: /Remover Arroz, integral, cozido/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Arroz, integral, cozido \(100 g\)/i)).not.toBeInTheDocument();
    });
  });
});
