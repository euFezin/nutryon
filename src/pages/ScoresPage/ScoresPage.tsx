import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Award, Dumbbell, Flame, Salad, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService } from '@/application/ExerciseService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { resolveCatalogFoodFromSources } from '@/application/resolveCatalogFood';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { calculateFoodHealthScore } from '@/domain/food/foodHealthScore';
import { buildWeeklyScoresSummary } from '@/domain/scores/weeklyScores';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import { useSafeBack } from '@/hooks/useSafeBack';
import type {
  BiologicalSex,
  CustomFood,
  DailyHabitRecord,
  DailyMealLog,
  ExerciseEntry,
  FoodSource,
  NutritionPlan,
  ScorePillarSummary,
  ScoreTierKey,
} from '@/domain/types';
import styles from './ScoresPage.module.css';

const TIER_VISUALS: Readonly<
  Record<ScoreTierKey, { accent: string; glowRgb: string }>
> = {
  excellent: { accent: '#22c55e', glowRgb: '34, 197, 94' },
  very_good: { accent: '#34d399', glowRgb: '52, 211, 153' },
  regular: { accent: '#f59e0b', glowRgb: '245, 158, 11' },
  attention: { accent: '#f97316', glowRgb: '249, 115, 22' },
  empty: { accent: '#64748b', glowRgb: '100, 116, 139' },
};

const SIMPLIFIED_TIER_VISUALS: Readonly<
  Record<ScoreTierKey, { accent: string; glowRgb: string }>
> = {
  excellent: { accent: '#f97316', glowRgb: '249, 115, 22' },
  very_good: { accent: '#fb923c', glowRgb: '251, 146, 60' },
  regular: { accent: '#f59e0b', glowRgb: '245, 158, 11' },
  attention: { accent: '#ea580c', glowRgb: '234, 88, 12' },
  empty: { accent: '#64748b', glowRgb: '100, 116, 139' },
};

function ScoreHeroRing({
  score,
  tier,
  tierLabel,
  title,
  subtitle,
  simplified = false,
}: {
  score: number | null;
  tier: ScoreTierKey;
  tierLabel: string;
  title: string;
  subtitle: string;
  simplified?: boolean;
}) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const pct = score !== null ? Math.max(0, Math.min(100, score)) / 100 : 0;
  const visual = (simplified ? SIMPLIFIED_TIER_VISUALS : TIER_VISUALS)[tier];

  return (
    <div
      className={styles.scoreHero}
      style={
        {
          '--score-accent': visual.accent,
          '--score-glow-rgb': visual.glowRgb,
        } as CSSProperties
      }
    >
      <div className={styles.scoreHeroHeader}>
        <span className={styles.scoreHeroEyebrow}>{title}</span>
        <span className={styles.scoreHeroSub}>{subtitle}</span>
      </div>

      <div className={styles.ringWrap} aria-label={`${title}: ${score ?? 'sem dados'}`}>
        <svg className={styles.ringSvg} viewBox="0 0 116 116" aria-hidden="true">
          <circle cx={58} cy={58} r={radius} className={styles.ringTrack} />
          {score !== null && (
            <circle
              cx={58}
              cy={58}
              r={radius}
              className={styles.ringProgress}
              stroke={visual.accent}
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - pct)}
              transform="rotate(-90 58 58)"
            />
          )}
        </svg>
        <div className={styles.ringCenter}>
          <strong className={styles.ringValue}>{score !== null ? score : '—'}</strong>
          <span className={styles.ringUnit}>/ 100</span>
        </div>
      </div>

      <strong className={styles.tierTitle}>{tierLabel}</strong>
    </div>
  );
}

function PillarRow({ pillar }: { pillar: ScorePillarSummary }) {
  return (
    <div className={styles.pillarRow}>
      <div className={styles.pillarHeader}>
        <span className={styles.pillarLabel}>
          {pillar.label} <span className={styles.pillarWeight}>({pillar.weightPct}%)</span>
        </span>
        <strong className={styles.pillarScore}>{pillar.score}/100</strong>
      </div>
      <div className={styles.pillarTrack} aria-hidden="true">
        <div className={styles.pillarFill} style={{ width: `${pillar.score}%` }} />
      </div>
    </div>
  );
}

export function ScoresPage() {
  const { user } = useAuth();
  const handleExit = useSafeBack('/perfil');
  const repositories = useRepositories();
  const { weeklyFlexDays, weeklyFlexBonusKcal, weeklyExerciseRoutine, isSimplifiedActive } =
    useUiPreferences();
  const today = toLocalISODate();

  const trackerService = useMemo(
    () =>
      new CalorieTrackerService(
        repositories.mealLogs,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
        repositories.aiCatalog,
        repositories.tnibCatalog,
      ),
    [repositories],
  );
  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );
  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.preferences, repositories.profilePlans],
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
    [repositories],
  );

  const [loading, setLoading] = useState(true);
  const [mealLogs, setMealLogs] = useState<DailyMealLog[]>([]);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [userSex, setUserSex] = useState<BiologicalSex | undefined>(undefined);
  const [dailyHabits, setDailyHabits] = useState<DailyHabitRecord[]>([]);
  const [waterGoalMl, setWaterGoalMl] = useState<number>(2000);
  const [exerciseEntries, setExerciseEntries] = useState<ExerciseEntry[]>([]);
  const [weeklyDaysGoal, setWeeklyDaysGoal] = useState<number>(4);
  const [foodScoresByKey, setFoodScoresByKey] = useState<Map<string, number | null>>(
    () => new Map(),
  );

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) return;
      setLoading(true);
      try {
        const windowDates: string[] = [];
        for (let offset = -6; offset <= 0; offset += 1) {
          windowDates.push(shiftISODate(today, offset));
        }

        const [logs, plan, profile, habits, waterInfo, exercises, exGoal, customFoodsList] =
          await Promise.all([
            Promise.all(windowDates.map((d) => trackerService.getDailyLog(user.id, d))),
            nutritionService.getActivePlan(user.id),
            nutritionService.getProfile(user.id),
            habitService.listHistory(user.id, 14),
            habitService.getWaterSuggestion(user.id),
            exerciseService.listAllByUser(user.id),
            exerciseService.getWeeklyDaysGoal(user.id),
            repositories.customFoods.listByUser(user.id),
          ]);

        const customById = new Map<string, CustomFood>(
          customFoodsList.map((food) => [food.id, food]),
        );

        const uniqueFoods = new Map<string, { foodId: string; foodSource?: FoodSource }>();
        for (const log of logs) {
          for (const meal of log.meals) {
            for (const item of meal.items) {
              const key = `${item.foodSource ?? 'taco'}:${item.foodId}`;
              if (!uniqueFoods.has(key)) {
                uniqueFoods.set(key, { foodId: item.foodId, foodSource: item.foodSource });
              }
            }
          }
        }

        const scoreEntries = await Promise.all(
          Array.from(uniqueFoods.entries()).map(async ([key, ref]) => {
            const resolved = await resolveCatalogFoodFromSources({
              userId: user.id,
              foodId: ref.foodId,
              foodSource: ref.foodSource,
              foodCatalog: repositories.foodCatalog,
              tbcaCatalog: repositories.tbcaCatalog,
              aiCatalog: repositories.aiCatalog,
              tnibCatalog: repositories.tnibCatalog,
              customFoods: repositories.customFoods,
              customById,
            });
            const score = resolved ? calculateFoodHealthScore(resolved).score : null;
            return [key, score] as const;
          }),
        );

        if (!active) return;
        setMealLogs(logs);
        setActivePlan(plan);
        setUserSex(profile?.sex);
        setDailyHabits(habits);
        setWaterGoalMl(waterInfo.ml);
        setExerciseEntries(exercises);
        setWeeklyDaysGoal(exGoal.days);
        setFoodScoresByKey(new Map(scoreEntries));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [exerciseService, habitService, nutritionService, repositories, today, trackerService, user]);

  const summary = useMemo(
    () =>
      buildWeeklyScoresSummary({
        todayIso: today,
        mealLogs,
        activePlan,
        userSex,
        dailyHabits,
        waterGoalMl,
        exerciseEntries,
        weeklyDaysGoal,
        weeklyExerciseRoutine,
        weeklyFlexDays,
        weeklyFlexBonusKcal,
        foodScoresByKey,
      }),
    [
      activePlan,
      dailyHabits,
      exerciseEntries,
      foodScoresByKey,
      mealLogs,
      today,
      userSex,
      waterGoalMl,
      weeklyDaysGoal,
      weeklyExerciseRoutine,
      weeklyFlexBonusKcal,
      weeklyFlexDays,
    ],
  );

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Scores da semana"
          hideStatusPill
          onExit={handleExit}
          exitLabel="Fechar scores"
        />

        {loading ? (
          <div className={styles.loadingState} role="status" aria-live="polite">
            Calculando seus scores semanais...
          </div>
        ) : (
          <div className={styles.cardsGrid}>
            {/* Card 1 — Score de Nutrição */}
            <section className={styles.scoreCard} aria-labelledby="nutrition-score-heading">
              <h2 id="nutrition-score-heading" className={styles.srHeading}>
                Score de Nutrição
              </h2>

              <ScoreHeroRing
                score={summary.nutrition.score}
                tier={summary.nutrition.tier}
                tierLabel={summary.nutrition.tierLabel}
                title="Score de Nutrição"
                subtitle={`${summary.nutrition.loggedDaysCount} de ${summary.nutrition.windowDays} dias registrados`}
                simplified={isSimplifiedActive}
              />

              <div className={styles.cardBody}>
                <div className={styles.statsRow}>
                  <div className={styles.statChip}>
                    <Salad size={14} aria-hidden="true" />
                    <span>
                      Média:{' '}
                      <strong>
                        {summary.nutrition.meanCalories !== null
                          ? `${summary.nutrition.meanCalories.toLocaleString('pt-BR')} kcal`
                          : '—'}
                      </strong>
                    </span>
                  </div>
                  <div className={styles.statChip}>
                    <Sparkles size={14} aria-hidden="true" />
                    <span>
                      Qualidade:{' '}
                      <strong>
                        {summary.nutrition.meanQualityScore !== null
                          ? `${summary.nutrition.meanQualityScore}/100`
                          : '—'}
                      </strong>
                    </span>
                  </div>
                </div>

                {summary.nutrition.score === null ? (
                  <div className={styles.emptyBox}>
                    <p>
                      Registre pelo menos uma refeição nos últimos 7 dias para gerar seu Score de
                      Nutrição.
                    </p>
                    <Link to="/rastreador" className={styles.emptyActionLink}>
                      Ir para Refeições
                    </Link>
                  </div>
                ) : (
                  <div className={styles.pillarsList}>
                    {summary.nutrition.pillars.map((pillar) => (
                      <PillarRow key={pillar.id} pillar={pillar} />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Card 2 — Score de Exercícios */}
            <section className={styles.scoreCard} aria-labelledby="exercise-score-heading">
              <h2 id="exercise-score-heading" className={styles.srHeading}>
                Score de Exercícios
              </h2>

              <ScoreHeroRing
                score={summary.exercises.score}
                tier={summary.exercises.tier}
                tierLabel={summary.exercises.tierLabel}
                title="Score de Exercícios"
                subtitle={`${summary.exercises.activeDaysCount} de ${summary.exercises.weeklyGoalDays} dias na meta`}
                simplified={isSimplifiedActive}
              />

              <div className={styles.cardBody}>
                <div className={styles.statsRow}>
                  <div className={styles.statChip}>
                    <Dumbbell size={14} aria-hidden="true" />
                    <span>
                      Sessões: <strong>{summary.exercises.sessionsCount}</strong>
                    </span>
                  </div>
                  <div className={styles.statChip}>
                    <Flame size={14} aria-hidden="true" />
                    <span>
                      Tempo: <strong>{summary.exercises.totalMinutes} min</strong>
                    </span>
                  </div>
                  {summary.exercises.totalEstimatedKcal > 0 && (
                    <div className={styles.statChip}>
                      <Award size={14} aria-hidden="true" />
                      <span>
                        Gasto: <strong>{summary.exercises.totalEstimatedKcal.toLocaleString('pt-BR')} kcal</strong>
                      </span>
                    </div>
                  )}
                </div>

                {summary.exercises.score === null ? (
                  <div className={styles.emptyBox}>
                    <p>
                      Registre pelo menos um treino nos últimos 7 dias para gerar seu Score de
                      Exercícios.
                    </p>
                    <Link to="/exercicios" className={styles.emptyActionLink}>
                      Ir para Exercícios
                    </Link>
                  </div>
                ) : (
                  <div className={styles.pillarsList}>
                    {summary.exercises.pillars.map((pillar) => (
                      <PillarRow key={pillar.id} pillar={pillar} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
