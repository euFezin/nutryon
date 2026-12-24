import { fireEvent, render, screen, within } from '@testing-library/react';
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

describe('Catálogo de Alimentos integrado ao Rastreador (v1.25.2 — ocultação de /alimentos)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_taco_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    await auth.register({
      name: 'Camila Rocha',
      email: 'camila@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('redireciona /alimentos para /rastreador, oculta atalho externo e permite buscar, favoritar e registrar TACO no AddFoodModal', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/alimentos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Refeições$/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Catálogo de alimentos/i })).not.toBeInTheDocument();

    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[1]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });

    const option = (
      await within(dialog).findAllByRole('option', { name: /Arroz integral cozido/i })
    )[0];
    fireEvent.click(option);

    const favBtn = within(dialog).getAllByRole('button', {
      name: /Adicionar Arroz integral cozido aos favoritos/i,
    })[0];
    fireEvent.click(favBtn);
    expect(
      (
        await within(dialog).findAllByRole('button', {
          name: /Remover Arroz integral cozido dos favoritos/i,
        })
      ).length,
    ).toBeGreaterThanOrEqual(1);

    fireEvent.change(within(dialog).getByLabelText(/Quantidade consumida/i), {
      target: { value: '200' },
    });
    expect(within(dialog).getByText(/247,1 kcal/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByText('Arroz integral cozido (200 g)')).toBeInTheDocument();
  });

  it('mantém suplementos genéricos acessíveis dentro do AddFoodModal com selo Genérico · Estimativa e sem selo repetitivo no diário', async () => {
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
    fireEvent.click(addButtons[2]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'whey protein concentrado' },
    });

    const wpcOption = await within(dialog).findByRole(
      'option',
      { name: /Whey Protein Concentrado \(WPC\)/i },
      { timeout: 3000 },
    );
    fireEvent.click(wpcOption);
    expect(within(dialog).getByAltText('Estimado por IA')).toBeInTheDocument();
    expect(within(dialog).queryByText('Genérico · Estimativa')).not.toBeInTheDocument();
    expect(within(dialog).getByText(/121,2 kcal/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    const loggedItem = await screen.findByText(/Whey Protein Concentrado \(WPC\) \(30 g\)/i);
    expect(loggedItem).toBeInTheDocument();
    expect(loggedItem).not.toHaveTextContent('Genérico · Estimativa');
    expect(loggedItem).not.toHaveTextContent('Estimativa IA');
  });
});
