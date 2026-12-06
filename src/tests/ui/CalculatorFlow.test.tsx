import { fireEvent, render, screen } from '@testing-library/react';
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

describe('Fluxo Calculadora Metabólica -> Ativar Plano -> Painel', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_calc_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    await auth.register({
      name: 'Rafael Mendes',
      email: 'rafael@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('calcula TMB/TDEE, ativa plano de cutting e exibe o plano no Painel', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/calculadora']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Calculadora Metabólica e Recomendações/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Idade$/i), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/Peso atual/i), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText(/Altura/i), { target: { value: '180' } });
    fireEvent.change(screen.getByLabelText(/Objetivo principal/i), {
      target: { value: 'cutting' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Calcular metas nutricionais/i }));

    expect(await screen.findByText('1780 kcal')).toBeInTheDocument();
    expect(screen.getByText('2759 kcal')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Cutting Controlado/i })).toBeInTheDocument();

    const activateButtons = screen.getAllByRole('button', { name: /Ativar este plano/i });
    fireEvent.click(activateButtons[0]);

    expect(await screen.findByRole('status')).toHaveTextContent(/Cutting Controlado/i);

    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));

    expect(await screen.findByRole('heading', { name: /Olá, Rafael/i })).toBeInTheDocument();
    expect(await screen.findByText(/Cutting Controlado/i)).toBeInTheDocument();
    expect(screen.getByText(/Recalcular metas/i)).toBeInTheDocument();
  });
});
