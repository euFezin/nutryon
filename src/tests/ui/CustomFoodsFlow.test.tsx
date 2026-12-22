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

describe('Fluxo Alimentos Personalizados (/alimentos -> /rastreador)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_custom_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    await auth.register({
      name: 'Beatriz Lima',
      email: 'beatriz@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('cadastra alimento por porção e utiliza o alimento personalizado no Rastreador de Calorias', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/alimentos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    fireEvent.click(await screen.findByRole('tab', { name: /Meus alimentos/i }));

    fireEvent.click(screen.getByRole('button', { name: /Informar por porção/i }));
    fireEvent.change(screen.getByLabelText(/Nome do alimento/i), {
      target: { value: 'Whey Concentrado Baunilha' },
    });
    fireEvent.change(screen.getByLabelText(/Descrição da porção/i), {
      target: { value: '1 scoop' },
    });
    fireEvent.change(screen.getByLabelText(/Peso da porção/i), {
      target: { value: '30' },
    });
    fireEvent.change(screen.getByLabelText(/Calorias \(por porção\)/i), {
      target: { value: '120' },
    });
    fireEvent.change(screen.getByLabelText(/Proteínas \(por porção\)/i), {
      target: { value: '24' },
    });
    fireEvent.change(screen.getByLabelText(/Carboidratos \(por porção\)/i), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/Gorduras \(por porção\)/i), {
      target: { value: '1.5' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Salvar alimento personalizado/i }));

    expect(await screen.findByText('Whey Concentrado Baunilha')).toBeInTheDocument();
    expect(screen.getByText(/400 kcal/i)).toBeInTheDocument();

    // Duplicar alimento customizado: preenche formulário com sufixo " (cópia)" e cria segundo item
    fireEvent.click(
      screen.getByRole('button', { name: /Duplicar Whey Concentrado Baunilha/i }),
    );
    expect(screen.getByLabelText(/Nome do alimento/i)).toHaveValue(
      'Whey Concentrado Baunilha (cópia)',
    );
    fireEvent.click(screen.getByRole('button', { name: /Salvar alimento/i }));
    expect(await screen.findByText('Whey Concentrado Baunilha (cópia)')).toBeInTheDocument();
    expect(screen.getByText('Whey Concentrado Baunilha')).toBeInTheDocument();

    // Vai a Refeições e adiciona o alimento personalizado usando a porção cadastrada (30 g)
    fireEvent.click(screen.getByRole('link', { name: /^Refeições$/i }));
    const addButtons = await screen.findAllByRole('button', { name: /Adicionar alimento/i });
    fireEvent.click(addButtons[0]);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Lista$/i), {
      target: { value: 'custom' },
    });

    const option = (
      await within(dialog).findAllByRole('option', {
        name: /Whey Concentrado Baunilha/i,
      })
    )[0];
    fireEvent.click(option);
    fireEvent.click(within(dialog).getByRole('button', { name: /1 scoop \(30 g\)/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByText(/Whey Concentrado Baunilha \(30 g\)/i)).toBeInTheDocument();
    expect(screen.queryByText('Personalizado')).not.toBeInTheDocument();
    expect(screen.getAllByText(/120 kcal/i).length).toBeGreaterThanOrEqual(1);
  });
});
