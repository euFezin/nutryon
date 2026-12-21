import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('Fluxo Evolução de Peso (/evolucao -> /dashboard)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_evolution_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Thiago Alves',
      email: 'thiago@nutryon.app',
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

  it('registra 3 pesagens, exibe média móvel de 7 dias, configura meta e reflete no Painel', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/evolucao']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Evolução$/i })).toBeInTheDocument();

    const dateInput = screen.getByLabelText(/Data da medição/i);
    const weightInput = screen.getByLabelText(/^Peso$/i);
    const saveBtn = screen.getByRole('button', { name: /Salvar medição/i });

    const records = [
      { date: '2026-12-05', weight: '80.0' },
      { date: '2026-12-06', weight: '79.4' },
      { date: '2026-12-07', weight: '79.1' },
    ];

    for (const r of records) {
      fireEvent.change(dateInput, { target: { value: r.date } });
      fireEvent.change(weightInput, { target: { value: r.weight } });
      fireEvent.click(saveBtn);
      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent(/salva/i);
      });
    }

    // Média de 80.0, 79.4, 79.1 = 79.5 kg
    expect(screen.getAllByText(/79,5 kg/i).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('img', { name: /Gráfico de evolução do peso corporal com 3 registros/i }),
    ).toBeInTheDocument();

    // Configura peso desejado de 75.0 kg -> diferença 4,1 kg acima da meta e previsão
    fireEvent.change(screen.getByLabelText(/Peso desejado/i), { target: { value: '75.0' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar metas de peso/i }));

    expect((await screen.findAllByText(/4,1 kg acima da meta/i)).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/A previsão é de:/i)).toBeInTheDocument();
    expect(screen.getByText(/semana/i)).toBeInTheDocument();

    // Navega ao Painel e verifica integração do card Evolução de peso com gráfico
    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: /Evolução de peso/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: /79,1 kg · 07\/12/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Gráfico de evolução do peso corporal com 3 registros/i }),
    ).toBeInTheDocument();
  });

  it('oferece atalho com o peso do perfil quando ainda não há medições e oculta o card vazio após registrar', async () => {
    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    await nutrition.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 31,
      weightKg: 76,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/evolucao']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Comece seu acompanhamento de peso/i }),
    ).toBeInTheDocument();

    const useProfileBtn = screen.getByRole('button', {
      name: /Registrar 76,0 kg \(do seu perfil\) hoje/i,
    });
    fireEvent.click(useProfileBtn);

    expect(await screen.findByRole('status')).toHaveTextContent(/Medição de 76,0 kg salva/i);
    expect(
      screen.queryByRole('heading', { name: /Comece seu acompanhamento de peso/i }),
    ).not.toBeInTheDocument();
  });

  it('exibe inicialmente os 5 registros mais recentes no histórico e expande ao clicar em Ver histórico completo', async () => {
    const entries = [
      { date: '2026-12-01', weightKg: 81.2 },
      { date: '2026-12-02', weightKg: 81.0 },
      { date: '2026-12-03', weightKg: 80.8 },
      { date: '2026-12-04', weightKg: 80.5 },
      { date: '2026-12-05', weightKg: 80.3 },
      { date: '2026-12-06', weightKg: 80.0 },
      { date: '2026-12-07', weightKg: 79.8 },
    ];
    for (const item of entries) {
      await bundle.repositories.weightEntries.save({
        id: `${userId}:${item.date}`,
        userId,
        date: item.date,
        weightKg: item.weightKg,
        notes: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/evolucao']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const toggleBtn = await screen.findByRole('button', {
      name: /Ver histórico completo \(7 medições\)/i,
    });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('button', { name: /Editar peso de/i })).toHaveLength(5);

    fireEvent.click(toggleBtn);
    expect(screen.getAllByRole('button', { name: /Editar peso de/i })).toHaveLength(7);
    expect(
      screen.getByRole('button', { name: /Mostrar apenas os 5 mais recentes/i }),
    ).toHaveAttribute('aria-expanded', 'true');
  });
});
