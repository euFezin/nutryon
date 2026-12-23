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

describe('Fluxo Alimentos Personalizados (criação inline no AddFoodModal -> /rastreador)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_custom_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Beatriz Lima',
      email: 'beatriz@nutryon.app',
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
        [registered.id]: { onboardingCompleted: true, streakPopupEnabled: false },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('redireciona /alimentos, cadastra alimento por porção inline no AddFoodModal e registra no Rastreador', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/alimentos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // /alimentos redireciona diretamente para Refeições (/rastreador)
    expect(
      await screen.findByRole('heading', { name: /^Refeições$/i }, { timeout: 3000 }),
    ).toBeInTheDocument();

    const addButtons = await screen.findAllByRole(
      'button',
      { name: /Adicionar alimento/i },
      { timeout: 3000 },
    );
    fireEvent.click(addButtons[0]);

    const dialog = await screen.findByRole('dialog', undefined, { timeout: 3000 });
    fireEvent.click(within(dialog).getByRole('button', { name: /Criar Alimento/i }));

    // Abre o menu seletor "O que você deseja criar?" com apenas 2 opções
    expect(await within(dialog).findByText(/O que você deseja criar\?/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Nova receita/i })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /Alimento individual/i }));

    expect(
      await within(dialog).findByRole(
        'heading',
        { name: /Novo alimento/i },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Nome do alimento/i), {
      target: { value: 'Whey Concentrado Baunilha' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Próximo$/i }));

    expect(
      await within(dialog).findByRole('heading', { name: /Valores nutricionais/i }),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Por porção$/i }));
    fireEvent.change(within(dialog).getByLabelText(/Peso da porção/i), {
      target: { value: '30' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Descrição da porção/i), {
      target: { value: '1 scoop' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Calorias/i), { target: { value: '120' } });
    fireEvent.change(within(dialog).getByLabelText(/Proteínas/i), { target: { value: '24' } });
    fireEvent.change(within(dialog).getByLabelText(/Carboidratos/i), { target: { value: '3' } });
    fireEvent.change(within(dialog).getByLabelText(/Gorduras/i), { target: { value: '1.5' } });

    fireEvent.click(within(dialog).getByRole('button', { name: /Salvar e selecionar/i }));

    // Alimento criado fica selecionado já com a porção cadastrada (1 scoop = 30 g)
    const gramsInput = (await within(dialog).findByLabelText(
      /Quantidade consumida/i,
      undefined,
      { timeout: 3000 },
    )) as HTMLInputElement;
    expect(gramsInput.value).toBe('30');
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    await waitFor(
      () => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    expect(
      await screen.findByText(/Whey Concentrado Baunilha \(30 g\)/i, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Personalizado')).not.toBeInTheDocument();
    expect(screen.getAllByText(/120 kcal/i).length).toBeGreaterThanOrEqual(1);
  });
});
