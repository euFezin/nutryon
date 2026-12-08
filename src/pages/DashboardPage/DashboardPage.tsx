import { useEffect, useMemo, useState } from 'react';
import { Droplets, Footprints, Moon, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { WeightTrackingService, type WeightOverview } from '@/application/WeightTrackingService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MacroRing } from '@/components/charts/MacroRing';
import { Badge, Button, buttonClassName, Card, ProgressBar } from '@/components/ui';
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

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatPtBrDate(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(date);
}

function formatPlanBadge(plan: NutritionPlan): string {
  const goalShort = GOAL_LABELS[plan.goal].shortLabel;
  if (plan.name.trim().toLowerCase() === goalShort.trim().toLowerCase()) {
    return plan.name;
  }
  return `${plan.name} · ${goalShort}`;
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

        <section aria-label="Resumo nutricional de hoje" className={styles.primaryGrid}>
          <Card className={styles.primaryCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Consumo de hoje</h2>
              {balance.remaining && (
                <Badge variant={balance.exceededCalories ? 'warning' : 'brand'}>
                  {balance.exceededCalories
                    ? `Excedente: ${formatNutrientValue(Math.abs(balance.remaining.kcal), 'kcal')}`
                    : `Restante: ${formatNutrientValue(balance.remaining.kcal, 'kcal')}`}
                </Badge>
              )}
            </div>

            {loading ? (
              <p className={styles.cardText}>Carregando registros do dia...</p>
            ) : (
              <>
                <div className={styles.calorieSummary}>
                  <div className={styles.calorieHeadline}>
                    <strong className={styles.calorieValue}>
                      {formatNutrientValue(balance.consumed.kcal, 'kcal')}
                    </strong>
                    <span className={styles.calorieTarget}>
                      {balance.target
                        ? `de ${integerFormatter.format(balance.target.targetCalories)} kcal`
                        : 'consumidas hoje'}
                    </span>
                  </div>

                  <ProgressBar
                    value={balance.consumed.kcal}
                    max={balance.target?.targetCalories ?? Math.max(balance.consumed.kcal, 1)}
                    tone={balance.exceededCalories ? 'danger' : 'brand'}
                    label="Calorias consumidas hoje"
                  />
                </div>

                <div className={styles.macroProgressList}>
                  <div className={styles.macroProgressItem}>
                    <div className={styles.macroProgressTop}>
                      <span className={styles.macroName}>Proteínas</span>
                      <strong className={styles.macroValue}>
                        {formatNutrientValue(balance.consumed.proteinG, 'g')}
                        {balance.target ? ` / ${integerFormatter.format(balance.target.proteinG)}g` : ''}
                      </strong>
                    </div>
                    <ProgressBar
                      value={balance.consumed.proteinG}
                      max={balance.target?.proteinG ?? Math.max(balance.consumed.proteinG, 1)}
                      tone="protein"
                      label="Proteínas consumidas hoje"
                    />
                  </div>

                  <div className={styles.macroProgressItem}>
                    <div className={styles.macroProgressTop}>
                      <span className={styles.macroName}>Carboidratos</span>
                      <strong className={styles.macroValue}>
                        {formatNutrientValue(balance.consumed.carbsG, 'g')}
                        {balance.target ? ` / ${integerFormatter.format(balance.target.carbsG)}g` : ''}
                      </strong>
                    </div>
                    <ProgressBar
                      value={balance.consumed.carbsG}
                      max={balance.target?.carbsG ?? Math.max(balance.consumed.carbsG, 1)}
                      tone="carbs"
                      label="Carboidratos consumidos hoje"
                    />
                  </div>

                  <div className={styles.macroProgressItem}>
                    <div className={styles.macroProgressTop}>
                      <span className={styles.macroName}>Gorduras</span>
                      <strong className={styles.macroValue}>
                        {formatNutrientValue(balance.consumed.fatG, 'g')}
                        {balance.target ? ` / ${integerFormatter.format(balance.target.fatG)}g` : ''}
                      </strong>
                    </div>
                    <ProgressBar
                      value={balance.consumed.fatG}
                      max={balance.target?.fatG ?? Math.max(balance.consumed.fatG, 1)}
                      tone="fat"
                      label="Gorduras consumidas hoje"
                    />
                  </div>
                </div>

                <div className={styles.cardFooter}>
                  <Link to="/rastreador" className={buttonClassName({ size: 'sm' })}>
                    Registrar refeições
                  </Link>
                  <Link
                    to="/alimentos"
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    Catálogo de alimentos
                  </Link>
                </div>
              </>
            )}
          </Card>

          <Card className={styles.primaryCard}>
            <div className={styles.cardHeader}>
              <h2 className={styles.cardTitle}>Meta nutricional ativa</h2>
              {!loading && activePlan && (
                <div className={styles.planBadges}>
                  <Badge variant="brand">{formatPlanBadge(activePlan)}</Badge>
                  {activePlan.isCustom && <Badge variant="warning">Personalizado</Badge>}
                </div>
              )}
            </div>

            {loading ? (
              <p className={styles.cardText}>Carregando plano nutricional...</p>
            ) : activePlan ? (
              <>
                <p className={styles.metabolicMeta}>
                  TMB: <strong>{integerFormatter.format(activePlan.bmrKcal)} kcal</strong> · TDEE:{' '}
                  <strong>{integerFormatter.format(activePlan.tdeeKcal)} kcal</strong>
                </p>

                <div className={styles.ringWrap}>
                  <MacroRing
                    calories={activePlan.targetCalories}
                    proteinG={activePlan.proteinG}
                    carbsG={activePlan.carbsG}
                    fatG={activePlan.fatG}
                  />
                </div>

                <div className={styles.cardFooter}>
                  <Link
                    to="/calculadora"
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    Recalcular metas
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className={styles.cardText}>
                  Você ainda não ativou uma meta nutricional. Use a calculadora metabólica para
                  estimar sua TMB, TDEE e distribuição de macronutrientes.
                </p>
                <div className={styles.cardFooter}>
                  <Link to="/calculadora" className={buttonClassName({ size: 'sm' })}>
                    Abrir calculadora metabólica
                  </Link>
                </div>
              </>
            )}
          </Card>
        </section>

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
              Referência configurável: {integerFormatter.format(waterSuggestionMl)} ml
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
              <Link
                to="/habitos"
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                Registrar sono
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
              <Link
                to="/habitos"
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                Atualizar passos
              </Link>
            </div>
          </Card>
        </section>

        <Card className={styles.weightCard}>
          <div className={styles.weightHeader}>
            <div className={styles.weightTitleGroup}>
              <span className={styles.weightIcon} aria-hidden="true">
                <Scale size={18} />
              </span>
              <div>
                <h2 className={styles.cardTitle}>Evolução de peso</h2>
                <p className={styles.weightSubtitle}>
                  Acompanhamento corporal com média móvel de 7 dias e meta desejada.
                </p>
              </div>
            </div>

            {!loading && (
              <Link
                to="/evolucao"
                className={buttonClassName({
                  variant:
                    weightOverview && weightOverview.summary.currentWeightKg !== null
                      ? 'secondary'
                      : 'primary',
                  size: 'sm',
                })}
              >
                {weightOverview && weightOverview.summary.currentWeightKg !== null
                  ? 'Ver evolução completa'
                  : 'Registrar peso'}
              </Link>
            )}
          </div>

          {loading ? (
            <p className={styles.cardText}>Carregando medições...</p>
          ) : weightOverview && weightOverview.summary.currentWeightKg !== null ? (
            <div className={styles.weightStats}>
              <div className={styles.weightStatBox}>
                <span className={styles.weightStatLabel}>Peso atual</span>
                <strong className={styles.weightStatValue}>
                  {decimalFormatter.format(weightOverview.summary.currentWeightKg)} kg
                </strong>
              </div>

              {weightOverview.summary.latestMovingAverage7d !== null && (
                <div className={styles.weightStatBox}>
                  <span className={styles.weightStatLabel}>Média móvel (7d)</span>
                  <strong className={styles.weightStatValue}>
                    {decimalFormatter.format(weightOverview.summary.latestMovingAverage7d)} kg
                  </strong>
                </div>
              )}

              {weightOverview.summary.targetWeightKg !== null && (
                <div className={styles.weightStatBox}>
                  <span className={styles.weightStatLabel}>Meta desejada</span>
                  <strong className={styles.weightStatValue}>
                    {decimalFormatter.format(weightOverview.summary.targetWeightKg)} kg
                  </strong>
                  {weightOverview.summary.differenceToGoalKg !== null && (
                    <span className={styles.weightStatMeta}>
                      {weightOverview.summary.differenceToGoalKg === 0
                        ? 'Meta atingida'
                        : `${decimalFormatter.format(Math.abs(weightOverview.summary.differenceToGoalKg))} kg ${
                            weightOverview.summary.differenceToGoalKg > 0 ? 'acima' : 'abaixo'
                          }`}
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className={styles.weightEmpty}>
              Acompanhe seu peso ao longo do tempo com gráfico de tendência e média móvel de 7 dias.
            </p>
          )}
        </Card>

        <section aria-label="Sua conta local" className={styles.accountStrip}>
          <div className={styles.accountStripInfo}>
            <div className={styles.accountStripTop}>
              <strong className={styles.accountStripName}>{user?.name}</strong>
              <span className={styles.accountStripEmail}>{user?.email}</span>
              <Badge variant="neutral">
                {persistAcrossRestarts ? 'Sessão persistente ativa' : 'Sessão temporária da aba'}
              </Badge>
            </div>
            <p className={styles.accountStripMeta}>
              {profile
                ? `Perfil salvo: ${profile.weightKg} kg · ${profile.heightCm} cm · ${profile.ageYears} anos · `
                : ''}
              Dados isolados localmente neste navegador via IndexedDB.
            </p>
          </div>

          <Link
            to="/configuracoes"
            className={buttonClassName({ variant: 'secondary', size: 'sm' })}
          >
            Gerenciar conta
          </Link>
        </section>
      </div>
    </div>
  );
}
