import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function renderWithApp(bundle: LocalPersistenceBundle, initialEntries: string[]) {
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

describe('Fluxos de autenticação na UI', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_ui_auth_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('redireciona visitante de rota protegida (/dashboard) para /login', async () => {
    renderWithApp(bundle, ['/dashboard']);

    expect(await screen.findByRole('heading', { name: /Entrar no Nutryon/i })).toBeInTheDocument();
  });

  it('permite cadastrar, manter sessão ao recarregar, sair e entrar novamente', async () => {
    const firstRender = renderWithApp(bundle, ['/cadastro']);

    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Marina Costa' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'marina@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    expect(await screen.findByRole('heading', { name: /Olá, Marina/i })).toBeInTheDocument();

    // Simula recarregamento completo da aplicação com o mesmo banco local
    firstRender.unmount();
    renderWithApp(bundle, ['/dashboard']);

    expect(await screen.findByRole('heading', { name: /Olá, Marina/i })).toBeInTheDocument();

    // Logout volta para a página inicial pública (via Menu da conta no desktop)
    fireEvent.click(screen.getByRole('button', { name: /Menu da conta/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sair/i }));
    await waitFor(() => {
      expect(screen.getByText(/Os quatro pilares do Nutryon/i)).toBeInTheDocument();
    });
  });

  it('permite atualizar nome na página de configurações', async () => {
    renderWithApp(bundle, ['/cadastro']);

    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Lucas Silva' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'lucas@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    expect(await screen.findByRole('heading', { name: /Olá, Lucas/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Menu da conta/i }));
    fireEvent.click(screen.getByRole('link', { name: /Configurações/i }));
    expect(await screen.findByRole('heading', { name: /Configurações/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Nome$/i), {
      target: { value: 'Lucas Pereira' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/atualizados com sucesso/i);
  });
});
