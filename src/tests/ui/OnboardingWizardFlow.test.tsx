import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function renderApp(bundle: LocalPersistenceBundle, initialEntries: string[]) {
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

describe('Fluxo Onboarding Multi-step e Redirecionamento (v1.23.0)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_onboarding_wizard_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('conduz conta nova pelos 5 passos, salva perfil, metas, birthDate, VIX Comum e leva para /dashboard', async () => {
    renderApp(bundle, ['/cadastro']);

    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Carlos Silva' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'carlos@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'SenhaForte123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'SenhaForte123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    // Passo 1: Boas-vindas e Nome
    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    expect(screen.getByText(/Passo 1 de 7/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Como você prefere ser chamado/i), {
      target: { value: 'Carlos Eduardo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // Passo 2: Seus dados (data de nascimento calcula idade)
    expect(
      await screen.findByRole('heading', { name: /Conte um pouco sobre você/i }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Data de nascimento/i), {
      target: { value: '1995-05-10' },
    });
    fireEvent.change(screen.getByLabelText(/Peso atual/i), {
      target: { value: '78' },
    });
    fireEvent.change(screen.getByLabelText(/Altura/i), {
      target: { value: '178' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // Passo 3: Seu objetivo (tela separada) + stepper grande de peso desejado
    expect(
      await screen.findByRole('heading', { name: /Qual é o seu objetivo/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Emagrecer/i }));
    fireEvent.click(screen.getByRole('button', { name: /Diminuir peso desejado/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // Passo 4: Sua rotina (cards diretos, sem meta semanal de treinos nem jargão)
    expect(
      await screen.findByRole('heading', { name: /Escolha o que mais representa sua rotina/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/TMB|TDEE|1\.55|Meta semanal/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // Passo 5: Escolha do VIX inicial (somente categoria Comum)
    expect(
      await screen.findByRole('heading', { name: /Escolha seu VIX inicial/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /VIX Branco e Verde/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // Passo 6: Sugestão diária expandida com explicação do porquê (exibida apenas ao final)
    expect(
      await screen.findByRole('heading', { name: /Sua sugestão diária/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Sugestão diária personalizada/i)).toBeInTheDocument();
    expect(screen.getByText(/Por que essa escolha\?/i)).toBeInTheDocument();
    expect(screen.getByText(/74,5 kg/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // Passo 7 (último): Escolha de experiência (Padrão vs Simplificado) + confirmação no botão final
    expect(
      await screen.findByRole('heading', { name: /Escolha como quer ver o app/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^Simplificado$/i }));
    expect(screen.getByText(/Visual limpo e direto para o celular/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ir para o Painel/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    await waitFor(async () => {
      const user = await bundle.repositories.users.findByEmail('carlos@nutryon.app');
      expect(user?.name).toBe('Carlos Eduardo');
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[user!.id]?.onboardingCompleted).toBe(true);
      expect(prefs.uiPreferencesByUser?.[user!.id]?.selectedVixAvatarId).toBe('vix_branco_verde');
      expect(prefs.uiPreferencesByUser?.[user!.id]?.birthDate).toBe('1995-05-10');
      expect(prefs.uiPreferencesByUser?.[user!.id]?.interfaceMode).toBe('simplified');
      expect(prefs.uiPreferencesByUser?.[user!.id]?.simplifiedHouseholdMeasuresEnabled).toBe(true);
      const profile = await bundle.repositories.profilePlans.getProfileByUserId(user!.id);
      expect(profile?.goal).toBe('cutting');
    });
  });

  it('redireciona conta legada sem flag onboardingCompleted mas com dados prévios direto para /dashboard', async () => {
    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const legacyUser = await auth.register({
      name: 'Conta Antiga',
      email: 'antiga@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    // Simula dados de versão anterior sem onboardingCompleted em UiPreferences
    const profileService = new ProfileNutritionService(bundle.repositories.profilePlans);
    await profileService.calculateAndSaveProfile(legacyUser.id, {
      sex: 'male',
      ageYears: 32,
      weightKg: 80,
      heightCm: 175,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });

    const habitService = new DailyHabitService(
      bundle.repositories.dailyHabits,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    await habitService.addWaterMl(legacyUser.id, toLocalISODate(), 250);

    // Mesmo tentando acessar /onboarding, conta legada vai direto para /dashboard
    renderApp(bundle, ['/onboarding']);
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Olá! Eu sou o VIX/i })).not.toBeInTheDocument();
  });

  it('permite que visitante inicie direto em /onboarding criando conta no Passo 1', async () => {
    renderApp(bundle, ['/onboarding']);

    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Como você prefere ser chamado/i), {
      target: { value: 'Júlia Mendes' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'julia@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'SenhaSegura123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    expect(
      await screen.findByRole('heading', { name: /Conte um pouco sobre você/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Idade/i), { target: { value: '27' } });
    fireEvent.change(screen.getByLabelText(/Peso atual/i), { target: { value: '62' } });
    fireEvent.change(screen.getByLabelText(/Altura/i), { target: { value: '165' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    expect(await screen.findByRole('heading', { name: /Qual é o seu objetivo/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Ir para o Painel/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    await waitFor(async () => {
      const created = await bundle.repositories.users.findByEmail('julia@nutryon.app');
      expect(created?.name).toBe('Júlia Mendes');
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[created!.id]?.onboardingCompleted).toBe(true);
    });
  });
});
