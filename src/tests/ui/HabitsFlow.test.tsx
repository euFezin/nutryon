import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Hábitos Diários -> Painel', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_habits_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Juliana Dias',
      email: 'juliana@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = user.id;
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('registra água, sono e passos, navega entre datas e reflete no Painel', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /Hábitos Diários/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+500 ml' }));
    expect(await screen.findByText('500 ml')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Horas dormidas/i), { target: { value: '8' } });
    const saveButtons = screen.getAllByRole('button', { name: /^Salvar$/i });
    // Ordem dos botões Salvar: [0] Água manual, [1] Sono, [2] Passos manual
    fireEvent.click(saveButtons[1]);
    expect(await screen.findByText('8 h')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+2.500' }));
    expect(await screen.findByText(/2\.500 passos/i)).toBeInTheDocument();

    // Vai para o dia anterior -> registros devem iniciar zerados
    fireEvent.click(screen.getByRole('button', { name: /Dia anterior/i }));
    expect(await screen.findByText('0 ml')).toBeInTheDocument();

    // Volta para Hoje -> dados permanecem salvos
    fireEvent.click(screen.getByRole('button', { name: /^Hoje$/i }));
    expect(await screen.findByText('500 ml')).toBeInTheDocument();

    // Vai ao Painel e verifica os valores de hoje integrados
    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));
    expect(await screen.findByRole('heading', { name: /Olá, Juliana/i })).toBeInTheDocument();
    expect(await screen.findByText('500 ml')).toBeInTheDocument();
    expect(screen.getByText('8 h')).toBeInTheDocument();
    expect(screen.getByText('2.500')).toBeInTheDocument();
  });

  it('salva imediatamente nos atalhos de sono (6h/7h/8h), preserva edição manual livre e permite desfazer ao zerar água', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /Hábitos Diários/i })).toBeInTheDocument();

    const sleepInput = screen.getByLabelText(/Horas dormidas/i) as HTMLInputElement;
    const preset7h = screen.getByRole('button', { name: /Registrar 7 horas de sono/i });
    fireEvent.click(preset7h);

    // Salva imediatamente ao clicar no atalho, sincroniza o input e marca aria-pressed
    expect(await screen.findByText('7 h')).toBeInTheDocument();
    expect(sleepInput.value).toBe('7');
    expect(preset7h).toHaveAttribute('aria-pressed', 'true');

    // Continua permitindo editar manualmente para qualquer duração válida
    fireEvent.change(sleepInput, { target: { value: '7.5' } });
    const saveButtons = screen.getAllByRole('button', { name: /^Salvar$/i });
    fireEvent.click(saveButtons[1]);

    expect(await screen.findByText('7,5 h')).toBeInTheDocument();

    // Zerar água exibe Toast com Desfazer que restaura o valor anterior
    fireEvent.click(screen.getByRole('button', { name: '+500 ml' }));
    expect(await screen.findByText('500 ml')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Zerar água do dia/i }));
    expect(await screen.findByText('0 ml')).toBeInTheDocument();

    const undoButton = await screen.findByRole('button', { name: /^Desfazer$/i });
    fireEvent.click(undoButton);
    expect(await screen.findByText('500 ml')).toBeInTheDocument();
  });

  it('exibe de forma clara a origem da sugestão de água (padrão vs. calculada pelo peso)', async () => {
    const firstRender = render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByText(/Referência inicial padrão \(2\.000 ml\)/i),
    ).toBeInTheDocument();
    firstRender.unmount();

    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    await nutrition.calculateAndSaveProfile(userId, {
      sex: 'female',
      ageYears: 27,
      weightKg: 60,
      heightCm: 164,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByText(/Calculada pelo seu peso \(35 ml\/kg\)/i)).toBeInTheDocument();
  });
});
