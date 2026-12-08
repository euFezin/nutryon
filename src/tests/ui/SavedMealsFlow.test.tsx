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

describe('Fluxo Refeições Salvas (/rastreador)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_saved_meals_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    await auth.register({
      name: 'Carlos Souza',
      email: 'carlos@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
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
    fireEvent.click(within(addDialog).getByRole('tab', { name: /Tabela TACO/i }));
    fireEvent.change(within(addDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    const arrozOption = await within(addDialog).findByRole('option', {
      name: /Arroz, integral, cozido/i,
    });
    fireEvent.click(arrozOption);
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));

    expect(await screen.findByText(/Arroz, integral, cozido \(100 g\)/i)).toBeInTheDocument();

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
    const gramsInput = screen.getByLabelText(/Gramas de Arroz, integral, cozido no modelo/i);
    fireEvent.change(gramsInput, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar alterações do modelo/i }));

    expect(await screen.findByText(/Arroz, integral, cozido \(200 g\)/i)).toBeInTheDocument();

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

    expect(await screen.findByText(/Arroz, integral, cozido \(200 g\)/i)).toBeInTheDocument();
  });
});
