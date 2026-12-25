import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Hábitos Diários -> Painel (v1.19.0)', () => {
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
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: toLocalISODate(),
        },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('registra água, passos (com desfazer incremental e gasto estimado), sono (horas e minutos), navega sem botão Hoje extra e reflete no Painel', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect(screen.getByText(/^Hoje$/)).toBeInTheDocument();

    // Água: + Copo (250 ml), + Garrafa (500 ml) -> 750 ml -> Desfazer reverte apenas 500 ml -> 250 ml
    fireEvent.click(screen.getByRole('button', { name: /\+ Copo \(250 ml\)/i }));
    expect(await screen.findByText('250 ml')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ Garrafa \(500 ml\)/i }));
    expect(await screen.findByText('750 ml')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desfazer último incremento de água/i }));
    expect(await screen.findByText('250 ml')).toBeInTheDocument();

    // Passos: + 1.000 passos -> exibe gasto estimado (~40 kcal no fallback 0,04 kcal/passo)
    fireEvent.click(screen.getByRole('button', { name: /\+ 1\.000 passos/i }));
    expect(await screen.findByText(/^1\.000 passos$/i)).toBeInTheDocument();
    expect(await screen.findByText(/~40 kcal gastas/i)).toBeInTheDocument();

    // Sono: atalho 7h30 salva imediatamente e exibe 7h 30min + Meta atingida
    const preset730 = screen.getByRole('button', { name: /Registrar 7h30 de sono/i });
    fireEvent.click(preset730);
    expect(await screen.findByText('7h 30min')).toBeInTheDocument();
    expect(preset730).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Meta atingida/i)).toBeInTheDocument();

    // Liberdade para escolher horas e minutos customizados (7h 15min)
    fireEvent.click(screen.getByRole('button', { name: /Horas, minutos e meta/i }));
    fireEvent.change(screen.getByLabelText(/^Horas$/i), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText(/^Minutos$/i), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar duração/i }));
    expect(await screen.findByText('7h 15min')).toBeInTheDocument();

    // Vai para o dia anterior -> registros zerados e NÃO existe botão/atalho extra "Hoje"
    fireEvent.click(screen.getByRole('button', { name: /Dia anterior/i }));
    expect(await screen.findByText('0 ml')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hoje$/i })).not.toBeInTheDocument();

    // Volta para hoje pela seta Próximo dia -> dados permanecem salvos
    fireEvent.click(screen.getByRole('button', { name: /Próximo dia/i }));
    expect(await screen.findByText('250 ml')).toBeInTheDocument();

    // Peso corporal inline pelo card compacto
    fireEvent.click(screen.getByRole('button', { name: /Registrar peso/i }));
    const weightDialog = await screen.findByRole('dialog');
    fireEvent.change(within(weightDialog).getByLabelText(/^Peso$/i), {
      target: { value: '80' },
    });
    fireEvent.click(within(weightDialog).getByRole('button', { name: /Salvar medição/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('80,0 kg')).toBeInTheDocument();

    // Vai ao Painel e verifica integração de água, passos e gasto por passos no campo Gastas
    fireEvent.click(screen.getAllByRole('link', { name: /^Painel$/i })[0]);
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect((await screen.findAllByText('250 ml')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('1.000').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('link', { name: /Calorias gastas \(informativo\): 40 kcal/i }),
    ).toBeInTheDocument();
  });

  it('exibe origem da meta de água em Ajustes avançados e permite configurar metas de sono e passos refletindo no Painel', async () => {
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

    expect(await screen.findByRole('heading', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect(screen.getByText(/^Hoje$/)).toBeInTheDocument();

    // Abre Ajustes avançados de Água (primeiro botão) e valida origem 35 ml/kg
    const advancedToggles = screen.getAllByRole('button', { name: /Ajustes avançados/i });
    fireEvent.click(advancedToggles[0]);
    expect(
      await screen.findByText(/Referência calculada pelo seu peso \(35 ml\/kg\)/i),
    ).toBeInTheDocument();

    // Configura meta de passos em Ajustes avançados de Passos (segundo botão)
    fireEvent.click(advancedToggles[1]);
    fireEvent.change(screen.getByLabelText(/Meta diária de passos/i), {
      target: { value: '10000' },
    });
    const adjustButtons = screen.getAllByRole('button', { name: /^Ajustar$/i });
    fireEvent.click(adjustButtons[adjustButtons.length - 1]);
    expect(await screen.findByText(/Meta: 10\.000/i)).toBeInTheDocument();

    // Configura meta de sono para 8 h em Horas, minutos e meta
    fireEvent.click(screen.getByRole('button', { name: /Horas, minutos e meta/i }));
    fireEvent.change(screen.getByLabelText(/Meta diária de sono/i), { target: { value: '8' } });
    const allAdjust = screen.getAllByRole('button', { name: /^Ajustar$/i });
    fireEvent.click(allAdjust[allAdjust.length - 1]);
    expect(await screen.findByText(/Meta: 8h/i)).toBeInTheDocument();

    // Vai ao Painel e valida que as novas metas refletem nos cards de Sono e Passos
    fireEvent.click(screen.getAllByRole('link', { name: /^Painel$/i })[0]);
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(await screen.findByText(/Meta diária: 8 h/i)).toBeInTheDocument();
    expect(await screen.findByText(/Meta diária: 10\.000 passos/i)).toBeInTheDocument();
  });

  it('compartilha histórico de Desfazer via sessionStorage entre Dashboard e /habitos para água, passos e sono', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const habitsRegion = await screen.findByRole('region', { name: /Hábitos e corpo/i });

    // Adiciona água, passos e sono pelos atalhos rápidos da Dashboard
    fireEvent.click(within(habitsRegion).getByRole('button', { name: '+250 ml' }));
    expect(await within(habitsRegion).findByText('250 ml')).toBeInTheDocument();

    fireEvent.click(within(habitsRegion).getByRole('button', { name: /Atualizar passos/i }));
    const stepsDialog = await screen.findByRole('dialog');
    fireEvent.click(within(stepsDialog).getByRole('button', { name: '+1.000' }));
    expect(await within(stepsDialog).findByText('1.000 passos')).toBeInTheDocument();
    fireEvent.click(within(stepsDialog).getByRole('button', { name: /Fechar atualização de passos/i }));

    fireEvent.click(within(habitsRegion).getByRole('button', { name: /Registrar sono/i }));
    const sleepDialog = await screen.findByRole('dialog');
    fireEvent.click(within(sleepDialog).getByRole('button', { name: '7h' }));
    expect(await within(habitsRegion).findByText('7 h')).toBeInTheDocument();

    // Navega para /habitos e desfaz os 3 incrementos feitos na Dashboard
    fireEvent.click(screen.getAllByRole('link', { name: /^Hábitos$/i })[0]);
    expect(await screen.findByRole('heading', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect((await screen.findAllByText('250 ml')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/^1\.000 passos$/i)).toBeInTheDocument();
    expect(screen.getAllByText('7h').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Desfazer último incremento de água/i }));
    expect((await screen.findAllByText('0 ml')).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Desfazer último incremento de passos/i }));
    expect(await screen.findByText(/^0 passos$/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Desfazer última alteração de sono/i }));
    expect(await screen.findByText(/Sem registro/i)).toBeInTheDocument();

    // Também valida o Desfazer direto pelo toast de passos disparado na Dashboard
    fireEvent.click(screen.getAllByRole('link', { name: /^Painel$/i })[0]);
    const habitsRegion2 = await screen.findByRole('region', { name: /Hábitos e corpo/i });
    fireEvent.click(within(habitsRegion2).getByRole('button', { name: /Atualizar passos/i }));
    const stepsDialog2 = await screen.findByRole('dialog');
    fireEvent.click(within(stepsDialog2).getByRole('button', { name: '+1.000' }));
    expect(await within(stepsDialog2).findByText('1.000 passos')).toBeInTheDocument();
    fireEvent.click(within(stepsDialog2).getByRole('button', { name: /Fechar atualização de passos/i }));

    const undoToastBtn = await screen.findByRole('button', { name: /^Desfazer$/i });
    fireEvent.click(undoToastBtn);
    await waitFor(() => {
      expect(within(habitsRegion2).queryByText('1.000')).not.toBeInTheDocument();
      expect(
        within(habitsRegion2).getByText(/Meta diária: 8\.000 passos · Sem registro hoje/i),
      ).toBeInTheDocument();
    });
  });

  it('limita o histórico desktop em /habitos aos 5 mais recentes e alterna Ver mais / Mostrar menos', async () => {
    const today = toLocalISODate();
    for (let offset = 0; offset < 7; offset += 1) {
      const date = shiftISODate(today, -offset);
      await bundle.repositories.dailyHabits.save({
        id: `${userId}:${date}`,
        userId,
        date,
        waterMl: 500 + offset * 100,
        sleepHours: 7,
        steps: 3000 + offset * 100,
        updatedAt: new Date().toISOString(),
      });
    }

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const historySection = await screen.findByRole('region', {
      name: /Histórico recente por data/i,
    });

    await waitFor(() => {
      expect(within(historySection).getAllByRole('button', { name: /Água:/i })).toHaveLength(5);
    });

    const toggleBtn = within(historySection).getByRole('button', { name: /^Ver mais$/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggleBtn);
    expect(within(historySection).getAllByRole('button', { name: /Água:/i })).toHaveLength(7);
    expect(
      within(historySection).getByRole('button', { name: /^Mostrar menos$/i }),
    ).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(within(historySection).getByRole('button', { name: /^Mostrar menos$/i }));
    expect(within(historySection).getAllByRole('button', { name: /Água:/i })).toHaveLength(5);
  });

  it('v1.34.0: card limpo com botão único abre onboarding em tela cheia (6 etapas), respeita horário futuro e exibe Editar jejum ao ativar', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const fastingCard = await screen.findByRole('region', { name: /Jejum Intermitente/i });
    expect(within(fastingCard).queryByText('16:8')).not.toBeInTheDocument();
    expect(within(fastingCard).queryByRole('button', { name: /Editar jejum/i })).not.toBeInTheDocument();

    fireEvent.click(
      within(fastingCard).getByRole('button', {
        name: /Descobrir meu protocolo ideal em 3 perguntas/i,
      }),
    );

    // Tela introdutória de benefícios com cards deslizantes antes das perguntas
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: /Benefícios do jejum no seu dia/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Controle natural do apetite/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Começar perguntas/i }));

    // Etapa 1 das perguntas
    expect(
      await screen.findByRole('heading', { name: /Como são seus horários hoje\?/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Continuar$/i }));
    expect(
      await screen.findByRole('heading', { name: /Quanto tempo você fica tranquilo sem comer\?/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Até 4 horas/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /9 a 12 horas/i }));

    fireEvent.click(screen.getByRole('button', { name: /^Continuar$/i }));
    expect(
      await screen.findByRole('heading', { name: /Qual sua experiência com jejum\?/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Já pratiquei algumas vezes/i }));

    // Tela 4: Recomendação + Escolha livre
    fireEvent.click(screen.getByRole('button', { name: /Ver recomendação/i }));
    expect(
      await screen.findByRole('heading', { name: /Escolha seu protocolo de jejum/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Recomendado para você/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /14:10/i }));

    // Tela 5: Escolha do horário (respeitando horário futuro escolhido)
    fireEvent.click(screen.getByRole('button', { name: /^Continuar$/i }));
    expect(
      await screen.findByRole('heading', { name: /Que horas você quer iniciar o jejum\?/i }),
    ).toBeInTheDocument();

    const futureDate = new Date(Date.now() + 3 * 3_600_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const futureInput = `${futureDate.getFullYear()}-${pad(futureDate.getMonth() + 1)}-${pad(futureDate.getDate())}T${pad(futureDate.getHours())}:${pad(futureDate.getMinutes())}`;
    fireEvent.change(screen.getByLabelText(/Data e horário de início/i), {
      target: { value: futureInput },
    });
    expect(screen.getByText(/Agendado:/i)).toBeInTheDocument();

    // Tela 6: Confirmação final com resultado + janela alimentar
    fireEvent.click(screen.getByRole('button', { name: /^Continuar$/i }));
    expect(
      await screen.findByRole('heading', { name: /Deseja prosseguir com essa escolha\?/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Janela alimentar$/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirmar e ativar jejum/i }));

    // De volta em /habitos: cronômetro aguardando horário agendado + botão Editar jejum
    const updatedCard = await screen.findByRole('region', { name: /Jejum Intermitente/i });
    expect(within(updatedCard).getByText(/14:10 \(14h\) · Intermediário/i)).toBeInTheDocument();
    expect(within(updatedCard).getByText(/Começa em/i)).toBeInTheDocument();
    expect(within(updatedCard).getByRole('button', { name: /Editar jejum/i })).toBeInTheDocument();
  });
});
