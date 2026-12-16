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
    fireEvent.click(screen.getAllByRole('link', { name: /^Painel$/i })[0]);
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect((await screen.findAllByText('500 ml')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('8 h').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('2.500').length).toBeGreaterThanOrEqual(1);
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

  it('permite configurar metas diárias de sono e passos em Hábitos e reflete no Painel', async () => {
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

    // Configura meta de sono para 8 h
    const goalToggles = screen.getAllByText(/Configurar meta diária/i);
    fireEvent.click(goalToggles[0]);
    fireEvent.change(screen.getByLabelText(/Meta diária de sono/i), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: /^Ajustar$/i }));
    expect(await screen.findByText(/Meta: 8 h/i)).toBeInTheDocument();

    // Configura meta de passos para 10000
    fireEvent.click(goalToggles[1]);
    fireEvent.change(screen.getByLabelText(/Meta diária de passos/i), {
      target: { value: '10000' },
    });
    const adjustButtons = screen.getAllByRole('button', { name: /^Ajustar$/i });
    fireEvent.click(adjustButtons[adjustButtons.length - 1]);
    expect(await screen.findByText(/Meta: 10\.000/i)).toBeInTheDocument();

    // Navega ao Painel e valida que as novas metas refletem nos cards de Sono e Passos
    fireEvent.click(screen.getAllByRole('link', { name: /^Painel$/i })[0]);
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(await screen.findByText(/Meta diária: 8 h/i)).toBeInTheDocument();
    expect(await screen.findByText(/Meta diária: 10\.000 passos/i)).toBeInTheDocument();
  });
});
