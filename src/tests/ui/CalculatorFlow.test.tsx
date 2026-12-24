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

describe('Fluxo Calculadora Metabólica -> Ativar Plano -> Painel', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_calc_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Rafael Mendes',
      email: 'rafael@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = user.id;

    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    await nutrition.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 30,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('calcula TMB/TDEE, alterna entre abas Plano e Rotina, ativa cutting e exibe o plano no Painel', async () => {
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/calculadora']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /^Metas$/i }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Ver detalhes do cálculo/i })).toBeInTheDocument();

    // Campos corporais redundantes não aparecem mais em /calculadora
    expect(screen.queryByLabelText(/^Idade$/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Peso atual/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Atualizar dados corporais/i })).toHaveAttribute(
      'href',
      '/perfil/editar',
    );

    fireEvent.click(screen.getByRole('radio', { name: /Emagrecer/i }));
    fireEvent.click(screen.getByRole('tab', { name: /^Rotina$/i }));
    expect(screen.getByRole('heading', { name: /Nível de atividade/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /^Plano$/i }));

    fireEvent.click(screen.getByRole('button', { name: /Atualizar metas/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Emagrecimento gradual/i);
    expect(screen.getByRole('heading', { name: /Emagrecimento gradual/i })).toBeInTheDocument();

    // Detalhes técnicos permanecem recolhidos por padrão e acessíveis sob demanda
    expect(screen.queryByText('1780 kcal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver detalhes do cálculo/i }));
    expect(await screen.findByText('1780 kcal')).toBeInTheDocument();
    expect(screen.getByText('2759 kcal')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^Painel$/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    const gauge = await screen.findByRole('progressbar', { name: /Calorias consumidas/i });
    expect(Number(gauge.getAttribute('aria-valuemax'))).toBeGreaterThan(0);
    expect(screen.queryByText(/Sem meta calórica ativa/i)).not.toBeInTheDocument();
  });
});
