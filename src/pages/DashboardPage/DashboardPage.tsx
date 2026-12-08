import { useEffect, useMemo, useState } from 'react';
import { Droplets, Footprints, Moon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { WeightTrackingService, type WeightOverview } from '@/application/WeightTrackingService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MacroRing } from '@/components/charts/MacroRing';
import { Badge, Button, Card, ProgressBar } from '@/components/ui';
import { GOAL_LABELS } from '@/domain/metabolic/recommendations';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyBalance, calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  DailyHabitRecord,
  DailyMealLog,
  NutritionPlan,
  PhysicalProfile,
} from '@/domain/types';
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
  const trackerService = useMemo(
    () =>
      new CalorieTrackerService(
        repositories.mealLogs,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
      ),
    [
      repositories.mealLogs,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
    ],
  );
  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.profilePlans, repositories.preferences],
  );
  const weightService = useMemo(
    () =>
      new WeightTrackingService(
        repositories.weightEntries,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.weightEntries, repositories.profilePlans, repositories.preferences],
  );

  const today = toLocalISODate();
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [todayLog, setTodayLog] = useState<DailyMealLog | null>(null);
  const [todayHabits, setTodayHabits] = useState<DailyHabitRecord | null>(null);
  const [weightOverview, setWeightOverview] = useState<WeightOverview | null>(null);
  const [waterSuggestionMl, setWaterSuggestionMl] = useState(2000);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function load() {
      try {
        const [savedProfile, savedPlan, mealLog, habits, waterSuggestion, weightData] =
          await Promise.all([
            nutritionService.getProfile(user!.id),
            nutritionService.getActivePlan(user!.id),
            trackerService.getDailyLog(user!.id, today),
            habitService.getByDate(user!.id, today),
            habitService.getWaterSuggestion(user!.id),
            weightService.getOverview(user!.id),
          ]);
        if (!mounted) return;
        setProfile(savedProfile);
        setActivePlan(savedPlan);
        setTodayLog(mealLog);
        setTodayHabits(habits);
        setWaterSuggestionMl(waterSuggestion.ml);
        setWeightOverview(weightData);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      mounted = false;
    };
  }, [habitService, nutritionService, today, trackerService, user, weightService]);

  async function handleQuickAddWater(deltaMl: number) {
    if (!user) return;
    const updated = await habitService.addWaterMl(user.id, today, deltaMl);
    setTodayHabits(updated);
  }

  const consumedToday = useMemo(
    () =>
      todayLog
        ? calculateDailyTotals(todayLog.meals)
        : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    [todayLog],
  );

  const balance = useMemo(
    () =>
      calculateDailyBalance(
        consumedToday,
        activePlan
          ? {
              targetCalories: activePlan.targetCalories,
              proteinG: activePlan.proteinG,
              carbsG: activePlan.carbsG,
              fatG: activePlan.fatG,
            }
          : null,
      ),
    [consumedToday, activePlan],
  );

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

        <section aria-label="Hábitos de hoje" className={styles.habitsStrip}>
          <Card compact className={styles.habitMiniCard}>
            <div className={styles.habitMiniTop}>
              <span>Água hoje</span>
              <Droplets size={16} aria-hidden="true" />
            </div>
            <strong className={styles.habitMiniValue}>{todayHabits?.waterMl ?? 0} ml</strong>
            <ProgressBar
              value={todayHabits?.waterMl ?? 0}
              max={waterSuggestionMl}
              tone="carbs"
              label="Água consumida hoje"
            />
            <span className={styles.habitMiniMeta}>
              Referência configurável: {waterSuggestionMl} ml
            </span>
            <div className={styles.quickActions}>
              <Button size="sm" onClick={() => handleQuickAddWater(250)}>
                +250 ml
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleQuickAddWater(500)}>
                +500 ml
              </Button>
            </div>
          </Card>

          <Card compact className={styles.habitMiniCard}>
            <div className={styles.habitMiniTop}>
              <span>Sono hoje</span>
              <Moon size={16} aria-hidden="true" />
            </div>
            <strong className={styles.habitMiniValue}>
              {todayHabits?.sleepHours !== null && todayHabits?.sleepHours !== undefined
                ? `${todayHabits.sleepHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`
                : '—'}
            </strong>
            <span className={styles.habitMiniMeta}>
              {todayHabits?.sleepHours !== null && todayHabits?.sleepHours !== undefined
                ? 'Registrado para hoje'
                : 'Nenhum registro ainda hoje'}
            </span>
            <div className={styles.quickActions}>
              <Link to="/habitos">
                <Button size="sm" variant="secondary">
                  Registrar sono
                </Button>
              </Link>
            </div>
          </Card>

          <Card compact className={styles.habitMiniCard}>
            <div className={styles.habitMiniTop}>
              <span>Passos hoje</span>
              <Footprints size={16} aria-hidden="true" />
            </div>
            <strong className={styles.habitMiniValue}>
              {(todayHabits?.steps ?? 0).toLocaleString('pt-BR')}
            </strong>
            <span className={styles.habitMiniMeta}>Passos registrados para hoje</span>
            <div className={styles.quickActions}>
              <Link to="/habitos">
                <Button size="sm" variant="secondary">
                  Atualizar passos
                </Button>
              </Link>
            </div>
          </Card>
        </section>

        <div className={styles.grid}>
          <Card>
            <h2 className={styles.cardTitle}>Consumo de hoje</h2>
            {loading ? (
              <p className={styles.cardText}>Carregando registros do dia...</p>
            ) : (
              <>
                <div className={styles.accountMeta}>
                  <span>
                    <strong>{formatNutrientValue(balance.consumed.kcal, 'kcal')}</strong>
                    {balance.target ? ` de ${balance.target.targetCalories} kcal` : ' consumidas'}
                  </span>
                  {balance.remaining && (
                    <span>
                      {balance.exceededCalories
                        ? `Excedente: ${formatNutrientValue(Math.abs(balance.remaining.kcal), 'kcal')}`
                        : `Restante: ${formatNutrientValue(balance.remaining.kcal, 'kcal')}`}
                    </span>
                  )}
                  <ProgressBar
                    value={balance.consumed.kcal}
                    max={balance.target?.targetCalories ?? Math.max(balance.consumed.kcal, 1)}
                    tone={balance.exceededCalories ? 'danger' : 'brand'}
                    label="Calorias consumidas hoje"
                  />
                  <span>
                    P: <strong>{formatNutrientValue(balance.consumed.proteinG, 'g')}</strong> · C:{' '}
                    <strong>{formatNutrientValue(balance.consumed.carbsG, 'g')}</strong> · G:{' '}
                    <strong>{formatNutrientValue(balance.consumed.fatG, 'g')}</strong>
                  </span>
                </div>
                <div className={styles.actions}>
                  <Link to="/rastreador">
                    <Button size="sm">Registrar refeições</Button>
                  </Link>
                  <Link to="/alimentos">
                    <Button variant="secondary" size="sm">
                      Consultar TACO
                    </Button>
                  </Link>
                </div>
              </>
            )}
          </Card>

          <Card>
            <h2 className={styles.cardTitle}>Meta nutricional ativa</h2>
            {loading ? (
              <p className={styles.cardText}>Carregando plano nutricional...</p>
            ) : activePlan ? (
              <>
                <div className={styles.accountMeta}>
                  <span>
                    <Badge variant="brand">
                      {activePlan.name} · {GOAL_LABELS[activePlan.goal].shortLabel}
                    </Badge>{' '}
                    {activePlan.isCustom && <Badge variant="warning">Personalizado</Badge>}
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
            <h2 className={styles.cardTitle}>Evolução de peso</h2>
            {loading ? (
              <p className={styles.cardText}>Carregando medições...</p>
            ) : weightOverview && weightOverview.summary.currentWeightKg !== null ? (
              <>
                <div className={styles.accountMeta}>
                  <span>
                    <strong>Peso atual:</strong>{' '}
                    {weightOverview.summary.currentWeightKg.toLocaleString('pt-BR', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}{' '}
                    kg
                  </span>
                  {weightOverview.summary.latestMovingAverage7d !== null && (
                    <span>
                      <strong>Média móvel (7d):</strong>{' '}
                      {weightOverview.summary.latestMovingAverage7d.toLocaleString('pt-BR', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      kg
                    </span>
                  )}
                  {weightOverview.summary.targetWeightKg !== null && (
                    <span>
                      <strong>Meta:</strong>{' '}
                      {weightOverview.summary.targetWeightKg.toLocaleString('pt-BR', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      kg
                      {weightOverview.summary.differenceToGoalKg !== null &&
                        ` (${
                          weightOverview.summary.differenceToGoalKg === 0
                            ? 'atingida'
                            : `${Math.abs(weightOverview.summary.differenceToGoalKg).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg ${
                                weightOverview.summary.differenceToGoalKg > 0 ? 'acima' : 'abaixo'
                              }`
                        })`}
                    </span>
                  )}
                </div>
                <div className={styles.actions}>
                  <Link to="/evolucao">
                    <Button variant="secondary" size="sm">
                      Ver evolução completa
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className={styles.cardText}>
                  Acompanhe seu peso ao longo do tempo com gráfico de tendência e média móvel de 7
                  dias.
                </p>
                <div className={styles.actions}>
                  <Link to="/evolucao">
                    <Button size="sm">Registrar peso</Button>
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
