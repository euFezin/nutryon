import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MacroRing } from '@/components/charts/MacroRing';
import { Badge, Button, Card } from '@/components/ui';
import { GOAL_LABELS } from '@/domain/metabolic/recommendations';
import type { NutritionPlan, PhysicalProfile } from '@/domain/types';
import styles from './DashboardPage.module.css';

function formatPtBrDate(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(date);
}

export function DashboardPage() {
  const { user, persistAcrossRestarts } = useAuth();
  const repositories = useRepositories();
  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function load() {
      try {
        const [savedProfile, savedPlan] = await Promise.all([
          nutritionService.getProfile(user!.id),
          nutritionService.getActivePlan(user!.id),
        ]);
        if (!mounted) return;
        setProfile(savedProfile);
        setActivePlan(savedPlan);
      } finally {
        if (mounted) {
          setLoadingPlan(false);
        }
      }
    }

    void load();
    return () => {
      mounted = false;
    };
  }, [nutritionService, user]);

  const firstName = user?.name.split(' ')[0] ?? 'Usuário';
  const todayFormatted = formatPtBrDate(new Date());

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Painel Nutryon</p>
            <h1 className={styles.title}>Olá, {firstName}</h1>
          </div>
          <div className={styles.datePill}>{todayFormatted}</div>
        </header>

        <div className={styles.grid}>
          <Card>
            <h2 className={styles.cardTitle}>Meta nutricional ativa</h2>
            {loadingPlan ? (
              <p className={styles.cardText}>Carregando plano nutricional...</p>
            ) : activePlan ? (
              <>
                <div className={styles.accountMeta}>
                  <span>
                    <Badge variant="brand">
                      {activePlan.name} · {GOAL_LABELS[activePlan.goal].shortLabel}
                    </Badge>
                  </span>
                  <span>
                    TMB: <strong>{activePlan.bmrKcal} kcal</strong> · TDEE:{' '}
                    <strong>{activePlan.tdeeKcal} kcal</strong>
                  </span>
                </div>

                <MacroRing
                  calories={activePlan.targetCalories}
                  proteinG={activePlan.proteinG}
                  carbsG={activePlan.carbsG}
                  fatG={activePlan.fatG}
                />

                <div className={styles.actions} style={{ marginTop: 'var(--space-5)' }}>
                  <Link to="/calculadora">
                    <Button variant="secondary" size="sm">
                      Recalcular metas
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className={styles.cardText}>
                  Você ainda não ativou uma meta nutricional. Use a calculadora metabólica para
                  estimar sua TMB, TDEE e distribuição de macronutrientes.
                </p>
                <div className={styles.actions}>
                  <Link to="/calculadora">
                    <Button size="sm">Abrir calculadora metabólica</Button>
                  </Link>
                </div>
              </>
            )}
          </Card>

          <Card>
            <h2 className={styles.cardTitle}>Sua conta local</h2>
            <p className={styles.cardText}>
              Seus dados ficam isolados sob sua conta neste navegador via IndexedDB.
            </p>
            <div className={styles.accountMeta}>
              <span>
                <strong>Nome:</strong> {user?.name}
              </span>
              <span>
                <strong>E-mail:</strong> {user?.email}
              </span>
              {profile && (
                <span>
                  <strong>Perfil salvo:</strong> {profile.weightKg} kg · {profile.heightCm} cm ·{' '}
                  {profile.ageYears} anos
                </span>
              )}
              <span>
                <Badge variant="neutral">
                  {persistAcrossRestarts ? 'Sessão persistente ativa' : 'Sessão temporária da aba'}
                </Badge>
              </span>
            </div>
            <div className={styles.actions}>
              <Link to="/configuracoes">
                <Button variant="secondary" size="sm">
                  Gerenciar conta
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
