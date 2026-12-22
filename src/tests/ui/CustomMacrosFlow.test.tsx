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

describe('Fluxo Personalização de Macronutrientes (/calculadora -> /dashboard)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_custom_macros_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    await auth.register({
      name: 'Diego Martins',
      email: 'diego@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('valida inconsistências, ativa meta personalizada em gramas e reflete no Painel', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/calculadora']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // 1. Preenche dados físicos reais e atualiza metas iniciais
    fireEvent.change(await screen.findByLabelText(/^Idade$/i), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText(/Peso atual/i), { target: { value: '75' } });
    fireEvent.change(screen.getByLabelText(/Altura/i), { target: { value: '175' } });
    fireEvent.click(screen.getByRole('button', { name: /Atualizar metas/i }));
    const customTab = await screen.findByRole('tab', { name: /Personalizar metas/i });
    fireEvent.click(customTab);

    // 2. No modo porcentagens, soma != 100% bloqueia ativação
    fireEvent.change(screen.getByLabelText(/Proteínas \(%\)/i), { target: { value: '50' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/somar exatamente 100%/i);
    expect(screen.getByRole('button', { name: /Ativar meta personalizada/i })).toBeDisabled();

    // 3. Alterna para modo gramas livre, define 180P / 220C / 60G (= 2140 kcal) e ativa
    fireEvent.click(screen.getByRole('button', { name: /Em gramas \(livre\)/i }));
    fireEvent.change(screen.getByLabelText(/Nome da meta personalizada/i), {
      target: { value: 'Meta Treino Intenso' },
    });
    fireEvent.change(screen.getByLabelText(/Proteínas \(g\)/i), { target: { value: '180' } });
    fireEvent.change(screen.getByLabelText(/Carboidratos \(g\)/i), { target: { value: '220' } });
    fireEvent.change(screen.getByLabelText(/Gorduras \(g\)/i), { target: { value: '60' } });

    expect(screen.getByText('2140 kcal')).toBeInTheDocument();

    const activateBtn = screen.getByRole('button', { name: /Ativar meta personalizada/i });
    expect(activateBtn).not.toBeDisabled();
    fireEvent.click(activateBtn);

    expect(
      await screen.findByText(/Meta personalizada "Meta Treino Intenso" ativada/i),
    ).toBeInTheDocument();

    // 4. Confirma no Painel (/dashboard)
    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect((await screen.findAllByText('2.140')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('/ 180 g')).toBeInTheDocument();
    expect(screen.getByText('/ 220 g')).toBeInTheDocument();
    expect(screen.getByText('/ 60 g')).toBeInTheDocument();
  });
});
