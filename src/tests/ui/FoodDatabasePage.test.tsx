import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('FoodDatabasePage (Tabela TACO)', () => {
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

  it('pesquisa alimentos sem acento e recalcula nutrientes ao alterar a porção em gramas', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/alimentos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Tabela Nutricional TACO/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });

    const option = await screen.findByRole('option', { name: /Arroz integral cozido/i });
    fireEvent.click(option);

    expect(screen.getByRole('heading', { name: 'Arroz integral cozido' })).toBeInTheDocument();
    expect(screen.getByText(/Registro original na fonte: Arroz, integral, cozido/i)).toBeInTheDocument();

    // Porção padrão de 100 g -> altera para 200 g pelo botão rápido
    fireEvent.click(screen.getByRole('button', { name: '200 g' }));

    expect(screen.getByText('247,1 kcal')).toBeInTheDocument();
    expect(screen.getByText('51,6 g')).toBeInTheDocument();
    // Colesterol NA na TACO aparece como "—"
    expect(screen.getByText('—')).toBeInTheDocument();

    // Etapa 3 (1.8.0): adiciona o alimento consultado diretamente ao Almoço de hoje via CalorieTrackerService
    fireEvent.change(screen.getByLabelText(/Adicionar ao diário de hoje em/i), {
      target: { value: 'meal-lunch' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar ao diário de hoje/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /Arroz integral cozido \(200 g\) adicionado em Almoço de hoje/i,
    );
    fireEvent.click(screen.getByRole('link', { name: /Ver no Rastreador/i }));
    expect(await screen.findByText('Arroz, integral, cozido (200 g)')).toBeInTheDocument();
  });

  it('no modo compacto/mobile (<= 960px), abre o detalhe nutricional em modal ao tocar em um alimento', async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: /max-width:\s*960px/.test(query),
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
      render(
        <PersistenceProvider repositories={bundle.repositories}>
          <AuthProvider pbkdf2Iterations={1_000}>
            <MemoryRouter initialEntries={['/alimentos']}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </PersistenceProvider>,
      );

      expect(
        await screen.findByRole('heading', { name: /Tabela Nutricional TACO/i }),
      ).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Pesquisar alimento/i), {
        target: { value: 'arroz integral cozido' },
      });

      const option = await screen.findByRole('option', { name: /Arroz integral cozido/i });
      fireEvent.click(option);

      const dialog = await screen.findByRole('dialog');
      expect(
        within(dialog).getByRole('heading', { name: 'Arroz integral cozido' }),
      ).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: '200 g' }));
      expect(within(dialog).getByText('247,1 kcal')).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });
});
