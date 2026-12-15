import { useEffect, useMemo, useState } from 'react';
import { Droplets, Dumbbell, Footprints, Moon, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService, type DailyExerciseSummary } from '@/application/ExerciseService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { WeightTrackingService, type WeightOverview } from '@/application/WeightTrackingService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MacroRing } from '@/components/charts/MacroRing';
import { OnboardingGuide } from '@/components/OnboardingGuide/OnboardingGuide';
import { StreakIndicator } from '@/components/StreakIndicator/StreakIndicator';
import { Badge, Button, buttonClassName, Card, ProgressBar, useToast } from '@/components/ui';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import { GOAL_LABELS } from '@/domain/metabolic/recommendations';
import {
  calculateDailyBalance,
  calculateDailyTotals,
  calculateMealTotals,
} from '@/domain/tracker/mealAggregator';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  DailyHabitRecord,
  DailyMealLog,
  HistoricalStreakBaseline,
  NutritionPlan,
  PhysicalProfile,
  WeightEntry,
} from '@/domain/types';
import { useLocalDate } from '@/hooks/useLocalDate';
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

function parseIsoDateUtcMs(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function formatPreviousWeightDelta(entries: WeightEntry[]): string | null {
  if (entries.length === 0) return null;
  if (entries.length === 1) return '1ª medição registrada';

  const latest = entries[0];
  const previous = entries[1];
  const delta = Math.round((latest.weightKg - previous.weightKg) * 10) / 10;
  const diffDays = Math.round(
    (parseIsoDateUtcMs(latest.date) - parseIsoDateUtcMs(previous.date)) / 86_400_000,
  );
  const [, prevMonth, prevDay] = previous.date.split('-');
  const reference = diffDays === 1 ? 'vs dia anterior' : `vs ${prevDay}/${prevMonth}`;

  if (delta === 0) {
    return `Estável (${reference})`;
  }
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${decimalFormatter.format(Math.abs(delta))} kg ${reference}`;
}

export function DashboardPage() {
  const { user, persistAcrossRestarts } = useAuth();
  const repositories = useRepositories();
  const { showToast } = useToast();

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
  const streakService = useMemo(
    () => new StreakService(repositories.mealLogs, repositories.dailyHabits),
    [repositories.mealLogs, repositories.dailyHabits],
  );
  const exerciseService = useMemo(
    () =>
      new ExerciseService({
        exerciseEntries: repositories.exerciseEntries,
        customExercises: repositories.customExercises,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.exerciseEntries,
      repositories.customExercises,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );

  const today = useLocalDate();
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [todayLog, setTodayLog] = useState<DailyMealLog | null>(null);
  const [todayHabits, setTodayHabits] = useState<DailyHabitRecord | null>(null);
  const [todayExercises, setTodayExercises] = useState<DailyExerciseSummary | null>(null);
  const [weightOverview, setWeightOverview] = useState<WeightOverview | null>(null);
  const [streakBaseline, setStreakBaseline] = useState<HistoricalStreakBaseline | null>(null);
  const [waterSuggestionMl, setWaterSuggestionMl] = useState(2000);
  const [savedMealsCount, setSavedMealsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function load() {
      try {
        const [
          savedProfile,
          savedPlan,
          mealLog,
          habits,
          waterSuggestion,
          weightData,
          savedMealsList,
          streakData,
          exerciseDay,
        ] = await Promise.all([
          nutritionService.getProfile(user!.id),
          nutritionService.getActivePlan(user!.id),
          trackerService.getDailyLog(user!.id, today),
          habitService.getByDate(user!.id, today),
          habitService.getWaterSuggestion(user!.id),
          weightService.getOverview(user!.id),
          repositories.savedMeals.listByUser(user!.id),
          streakService.getSummaryWithBaseline(user!.id, today),
          exerciseService.listByDate(user!.id, today),
        ]);
        if (!mounted) return;
        setProfile(savedProfile);
        setActivePlan(savedPlan);
        setTodayLog(mealLog);
        setTodayHabits(habits);
        setWaterSuggestionMl(waterSuggestion.ml);
        setWeightOverview(weightData);
        setSavedMealsCount(savedMealsList.length);
        setStreakBaseline(streakData.baseline);
        setTodayExercises(exerciseDay);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void load();

    const handleDataRestored = () => {
      void load();
    };
    window.addEventListener(DATA_RESTORED_EVENT, handleDataRestored);

    return () => {
      mounted = false;
      window.removeEventListener(DATA_RESTORED_EVENT, handleDataRestored);
    };
  }, [
    exerciseService,
    habitService,
    nutritionService,
    repositories.savedMeals,
    streakService,
    today,
    trackerService,
    user,
    weightService,
  ]);

  async function handleQuickAddWater(deltaMl: number) {
    if (!user) return;
    const previousWater = todayHabits?.waterMl ?? 0;
    const updated = await habitService.addWaterMl(user.id, today, deltaMl);
    setTodayHabits(updated);
    showToast({
      message: `+${deltaMl} ml adicionados (${updated.waterMl} ml hoje).`,
      tone: 'success',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setWaterMl(user.id, today, previousWater);
          setTodayHabits(restored);
          showToast({
            message: `Água restaurada para ${previousWater} ml.`,
            tone: 'info',
          });
        },
      },
    });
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

  const streakSummary = useMemo(() => {
    if (!streakBaseline) return null;
    return streakService.recomposeForToday(streakBaseline, todayLog, todayHabits);
  }, [streakBaseline, streakService, todayHabits, todayLog]);

  const firstName = user?.name.split(' ')[0] ?? 'Usuário';
  const todayFormatted = useMemo(() => {
    const [year, month, day] = today.split('-').map(Number);
    return formatPtBrDate(new Date(year, month - 1, day));
  }, [today]);
  const hasProfile = profile !== null;
  const hasActivePlan = activePlan !== null;
  const showFirstMealSuggestion =
    !loading && hasProfile && hasActivePlan && consumedToday.kcal === 0;

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Painel Nutryon</p>
            <h1 className={styles.title}>Olá, {firstName}</h1>
          </div>
          <div className={styles.headerMeta}>
            {streakSummary && (
              <StreakIndicator
                currentStreak={streakSummary.currentStreak}
                bestStreak={streakSummary.bestStreak}
              />
            )}
            <div className={styles.datePill}>{todayFormatted}</div>
          </div>
        </header>

        {!loading && <OnboardingGuide profile={profile} activePlan={activePlan} />}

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
                        : 'consumidas hoje · sem meta ativa'}
                    </span>
                  </div>

                  <ProgressBar
                    value={balance.consumed.kcal}
                    max={balance.target?.targetCalories ?? 100}
                    inactive={!balance.target}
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
                      max={balance.target?.proteinG ?? 100}
                      inactive={!balance.target}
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
                      max={balance.target?.carbsG ?? 100}
                      inactive={!balance.target}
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
                      max={balance.target?.fatG ?? 100}
                      inactive={!balance.target}
                      tone="fat"
                      label="Gorduras consumidas hoje"
                    />
                  </div>
                </div>

                {todayLog && todayLog.meals.length > 0 && (
                  <div className={styles.mealsBreakdown} aria-label="Resumo das refeições de hoje">
                    <div className={styles.mealsBreakdownHeader}>
                      <span className={styles.mealsBreakdownTitle}>Refeições de hoje</span>
                      <span className={styles.mealsBreakdownCount}>
                        {(() => {
                          const loggedMealsCount = todayLog.meals.filter(
                            (meal) => meal.items.length > 0,
                          ).length;
                          const totalItemsCount = todayLog.meals.reduce(
                            (acc, meal) => acc + meal.items.length,
                            0,
                          );
                          if (totalItemsCount === 0) return 'Nenhum alimento registrado';
                          return `${loggedMealsCount} ${
                            loggedMealsCount === 1 ? 'refeição' : 'refeições'
                          } · ${totalItemsCount} ${totalItemsCount === 1 ? 'item' : 'itens'}`;
                        })()}
                      </span>
                    </div>
                    <div className={styles.mealsBreakdownGrid}>
                      {todayLog.meals
                        .filter((meal) => meal.slot !== 'custom' || meal.items.length > 0)
                        .map((meal) => {
                          const mealTotals = calculateMealTotals(meal);
                          const hasItems = meal.items.length > 0;
                          return (
                            <Link
                              key={meal.id}
                              to="/rastreador"
                              className={`${styles.mealChip} ${hasItems ? styles.mealChipLogged : ''}`}
                            >
                              <span className={styles.mealChipName}>{meal.name}</span>
                              <span className={styles.mealChipKcal}>
                                {hasItems ? formatNutrientValue(mealTotals.kcal, 'kcal') : '—'}
                              </span>
                            </Link>
                          );
                        })}
                    </div>
                  </div>
                )}

                {!balance.target && (
                  <p className={styles.noTargetHint}>
                    Sem meta ativa: as barras de progresso serão liberadas assim que você ativar
                    seu plano nutricional.
                  </p>
                )}

                {showFirstMealSuggestion && (
                  <p className={styles.nextStepHint}>
                    Meta ativa! Próximo passo sugerido: registre sua primeira refeição de hoje no
                    Rastreador.
                  </p>
                )}

                <div className={styles.cardFooter}>
                  <Link
                    to="/rastreador"
                    className={buttonClassName({
                      variant: hasActivePlan ? 'primary' : 'secondary',
                      size: 'sm',
                    })}
                  >
                    Registrar refeições
                  </Link>
                  {showFirstMealSuggestion && savedMealsCount > 0 && (
                    <Link
                      to="/rastreador?tab=templates"
                      className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                    >
                      Usar refeição salva
                    </Link>
                  )}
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
              {!loading && activePlan ? (
                <div className={styles.planBadges}>
                  <Badge variant="brand">{formatPlanBadge(activePlan)}</Badge>
                  {activePlan.isCustom && <Badge variant="warning">Personalizado</Badge>}
                </div>
              ) : !loading && hasProfile ? (
                <Badge variant="warning">Falta ativar plano</Badge>
              ) : null}
            </div>

            {loading ? (
              <p className={styles.cardText}>Carregando plano nutricional...</p>
            ) : activePlan ? (
              <>
                <p className={styles.metabolicMeta}>
                  Gasto em repouso:{' '}
                  <strong>{integerFormatter.format(activePlan.bmrKcal)} kcal</strong> · Gasto
                  diário: <strong>{integerFormatter.format(activePlan.tdeeKcal)} kcal</strong>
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
            ) : hasProfile ? (
              <>
                <p className={styles.cardText}>
                  Seu perfil físico já está salvo ({profile.weightKg} kg · {profile.heightCm} cm ·{' '}
                  {profile.ageYears} anos), mas você ainda não ativou uma meta nutricional. Escolha
                  a recomendação ideal para começar a acompanhar seu saldo diário.
                </p>
                <div className={styles.cardFooter}>
                  <Link
                    to="/calculadora#recomendacoes"
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    Escolher e ativar plano
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className={styles.cardText}>
                  Você ainda não ativou uma meta nutricional. Acesse Perfil e Metas para estimar seu
                  gasto diário e definir suas metas de calorias e macronutrientes.
                </p>
                <div className={styles.cardFooter}>
                  <Link
                    to="/calculadora"
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    Abrir Perfil e Metas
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
                to="/habitos#sono"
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
                to="/habitos#passos"
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                Atualizar passos
              </Link>
            </div>
          </Card>

          <Card compact className={styles.habitMiniCard}>
            <div className={styles.habitMiniTop}>
              <span>Exercícios hoje</span>
              <Dumbbell size={16} aria-hidden="true" />
            </div>
            <strong className={styles.habitMiniValue}>
              {todayExercises && todayExercises.sessionsCount > 0
                ? formatExerciseDuration(todayExercises.totalDurationMinutes)
                : '—'}
            </strong>
            <span className={styles.habitMiniMeta}>
              {todayExercises && todayExercises.sessionsCount > 0
                ? `${todayExercises.sessionsCount} ${
                    todayExercises.sessionsCount === 1 ? 'sessão' : 'sessões'
                  }${
                    todayExercises.sessionsWithEstimate > 0
                      ? ` · ~${integerFormatter.format(todayExercises.totalEstimatedKcal)} kcal est.`
                      : ''
                  }`
                : 'Nenhum exercício hoje'}
            </span>
            <div className={styles.quickActions}>
              <Link
                to="/exercicios"
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                Registrar exercício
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
                    !hasActivePlan ||
                    (weightOverview && weightOverview.summary.currentWeightKg !== null)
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
                {(() => {
                  const deltaLabel = formatPreviousWeightDelta(weightOverview.entries);
                  return deltaLabel ? (
                    <span className={styles.weightStatMeta}>{deltaLabel}</span>
                  ) : null;
                })()}
              </div>

              {weightOverview.summary.latestMovingAverage7d !== null && (
                <div className={styles.weightStatBox}>
                  <span className={styles.weightStatLabel}>Média móvel (7d)</span>
                  <strong className={styles.weightStatValue}>
                    {decimalFormatter.format(weightOverview.summary.latestMovingAverage7d)} kg
                  </strong>
                  <span className={styles.weightStatMeta}>Tendência dos últimos 7 dias</span>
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
              Dados salvos apenas neste navegador e separados por conta.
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
