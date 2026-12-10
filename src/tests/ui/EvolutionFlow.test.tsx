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

    expect(await screen.findByRole('heading', { name: /Acompanhamento de Peso/i })).toBeInTheDocument();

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

    // Configura peso desejado de 75.0 kg -> diferença 4,1 kg acima da meta
    fireEvent.change(screen.getByLabelText(/Peso desejado/i), { target: { value: '75.0' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar metas de peso/i }));

    expect(await screen.findByText(/4,1 kg acima da meta/i)).toBeInTheDocument();

    // Navega ao Painel e verifica integração do card Evolução de peso
    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));
    expect(await screen.findByRole('heading', { name: /Olá, Thiago/i })).toBeInTheDocument();
    expect(await screen.findByText(/Ver evolução completa/i)).toBeInTheDocument();
    expect(screen.getByText(/79,1 kg/i)).toBeInTheDocument();
    expect(screen.getByText(/-0,3 kg vs dia anterior/i)).toBeInTheDocument();
    expect(screen.getByText(/79,5 kg/i)).toBeInTheDocument();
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
});
