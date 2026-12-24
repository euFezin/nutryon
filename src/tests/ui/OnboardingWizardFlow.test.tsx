import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('Fluxo Onboarding Conversacional e Resultados (BitPal + Nutryon)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_onboarding_wizard_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('conduz conta nova pelas etapas individuais, personalização, orçamento calórico e meta de água até /dashboard', async () => {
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

    // 1. Conta e Nome
    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    expect(screen.getByAltText(/Mascote VIX/i)).toHaveAttribute('src', '/assets/vix/VIX_Perguntas.png');
    fireEvent.change(screen.getByLabelText(/Como você prefere ser chamado/i), {
      target: { value: 'Carlos Eduardo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 2. Objetivo principal
    expect(await screen.findByRole('heading', { name: /Qual é o seu objetivo principal/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Emagrecer/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 3. Sexo biológico (cards centralizados, sem data de nascimento)
    expect(await screen.findByRole('heading', { name: /Qual é o seu sexo biológico/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Data de nascimento/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 4. Tela individual de Idade (wheel picker)
    expect(await screen.findByRole('heading', { name: /Qual é a sua idade/i })).toBeInTheDocument();
    const ageListbox = screen.getByRole('listbox', { name: /^Idade$/i });
    fireEvent.click(within(ageListbox).getByRole('option', { name: '31' }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 5. Tela individual de Altura (wheel picker)
    expect(await screen.findByRole('heading', { name: /Qual é a sua altura/i })).toBeInTheDocument();
    const heightListbox = screen.getByRole('listbox', { name: /^Altura$/i });
    fireEvent.click(within(heightListbox).getByRole('option', { name: '178' }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 6. Tela individual de Peso atual (duas roletas: inteiro + decimal) + feedback IMC adaptativo
    expect(await screen.findByRole('heading', { name: /Qual é o seu peso atual/i })).toBeInTheDocument();
    const wholeListbox = screen.getByRole('listbox', { name: /Peso atual \(quilos\)/i });
    const decimalListbox = screen.getByRole('listbox', { name: /Peso atual \(decimal\)/i });
    fireEvent.click(within(wholeListbox).getByRole('option', { name: '78' }));
    fireEvent.click(within(decimalListbox).getByRole('option', { name: '6' }));
    expect(screen.getByText(/IMC atual/i)).toBeInTheDocument();
    expect(screen.getByText(/Esse dado ajuda a calibrar seu gasto calórico/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 7. Tela individual de Peso desejado (somente inteiros exatos) + feedback percentual
    expect(await screen.findByRole('heading', { name: /Qual é o seu peso desejado/i })).toBeInTheDocument();
    const targetListbox = screen.getByRole('listbox', { name: /Peso desejado/i });
    fireEvent.click(within(targetListbox).getByRole('option', { name: '72' }));
    expect(screen.getByText(/Meta de variação/i)).toBeInTheDocument();
    expect(screen.getByText(/-6,6 kg/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 8. Nível de atividade
    expect(await screen.findByRole('heading', { name: /Como é a sua rotina diária/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 9. Ritmo semanal (slider customizado + badge Recomendado + ETA)
    expect(await screen.findByRole('heading', { name: /Em qual ritmo quer alcançar sua meta/i })).toBeInTheDocument();
    expect(screen.getByText(/Recomendado/i)).toBeInTheDocument();
    expect(screen.getByText(/Alcance sua meta/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 10. Experiência (Padrão vs Simplificado)
    expect(await screen.findByRole('heading', { name: /Como prefere visualizar o Nutryon/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^Simplificado$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 11. Personalizando seu plano + pergunta de fim de semana (sem VIX)
    expect(await screen.findByRole('heading', { name: /Personalizando/i })).toBeInTheDocument();
    expect(screen.getByText(/Analisando seu perfil/i)).toBeInTheDocument();
    expect(screen.getByText(/Calculando seu metabolismo/i)).toBeInTheDocument();
    expect(screen.queryByAltText(/Mascote VIX/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Sim$/i }));

    // 12. Resultado — Orçamento Calórico Diário (sem VIX, refletindo Sáb e Dom flexíveis)
    expect(
      await screen.findByRole('heading', { name: /Carlos, aqui está sua meta diária de calorias/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/kcal \(Seg–Sex\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Fins de semana flexíveis/i)).toBeInTheDocument();
    expect(screen.getByText(/Sáb e Dom:/i)).toBeInTheDocument();
    expect(screen.getByText(/Carboidratos/i)).toBeInTheDocument();
    expect(screen.getByText(/Gorduras/i)).toBeInTheDocument();
    expect(screen.getByText(/Proteínas/i)).toBeInTheDocument();
    expect(screen.queryByAltText(/Mascote VIX/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    // 13. Resultado — Meta Diária de Água (sem VIX)
    expect(
      await screen.findByRole('heading', { name: /copos por dia para manter a energia e o foco/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2\.750/i)).toBeInTheDocument();
    expect(screen.queryByAltText(/Mascote VIX/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ir para o Painel/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    await waitFor(async () => {
      const user = await bundle.repositories.users.findByEmail('carlos@nutryon.app');
      expect(user?.name).toBe('Carlos Eduardo');
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[user!.id]?.onboardingCompleted).toBe(true);
      expect(prefs.uiPreferencesByUser?.[user!.id]?.interfaceMode).toBe('simplified');
      expect(prefs.uiPreferencesByUser?.[user!.id]?.simplifiedHouseholdMeasuresEnabled).toBe(true);
      expect(prefs.uiPreferencesByUser?.[user!.id]?.weeklyFlexDays).toEqual([0, 6]);
      expect(prefs.uiPreferencesByUser?.[user!.id]?.weeklyFlexBonusKcal).toBe(200);
      const profile = await bundle.repositories.profilePlans.getProfileByUserId(user!.id);
      expect(profile?.goal).toBe('cutting');
      expect(profile?.heightCm).toBe(178);
      expect(profile?.weightKg).toBe(78.6);
      expect(profile?.targetWeightKg).toBe(72);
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

    renderApp(bundle, ['/onboarding']);
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Olá! Eu sou o VIX/i })).not.toBeInTheDocument();
  });

  it('permite que visitante inicie direto em /onboarding criando conta na Etapa 1', async () => {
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

    expect(await screen.findByRole('heading', { name: /Qual é o seu objetivo principal/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/i }));

    expect(await screen.findByRole('heading', { name: /Personalizando/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Não$/i }));

    await screen.findByRole('button', { name: /Continuar/i });
    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));

    await screen.findByRole('button', { name: /Ir para o Painel/i });
    fireEvent.click(screen.getByRole('button', { name: /Ir para o Painel/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    await waitFor(async () => {
      const created = await bundle.repositories.users.findByEmail('julia@nutryon.app');
      expect(created?.name).toBe('Júlia Mendes');
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[created!.id]?.onboardingCompleted).toBe(true);
      expect(prefs.uiPreferencesByUser?.[created!.id]?.weeklyFlexDays).toEqual([]);
    });
  });
});
