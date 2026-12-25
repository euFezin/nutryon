import { useEffect, useMemo, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService } from '@/application/ExerciseService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MedalBadgeArtwork } from '@/components/medals/MedalBadgeArtwork';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Modal } from '@/components/ui';
import {
  evaluateUserMedals,
  type EvaluatedMedal,
  type MedalCategory,
} from '@/domain/medals/medalsCatalog';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type {
  CustomFood,
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  NutritionPlan,
  SavedMeal,
} from '@/domain/types';
import styles from './MedalsPage.module.css';

type FilterTab = 'all' | MedalCategory;

const FILTER_TABS: ReadonlyArray<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'nutrition', label: 'Nutrição' },
  { id: 'exercises', label: 'Exercícios' },
  { id: 'consistency', label: 'Consistência' },
];

export function MedalsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const repositories = useRepositories();
  const uiPreferences = useUiPreferences();
  const today = toLocalISODate();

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
  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );
  const streakService = useMemo(
    () =>
      new StreakService(
        repositories.mealLogs,
        repositories.dailyHabits,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.mealLogs, repositories.preferences],
  );

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedMedal, setSelectedMedal] = useState<EvaluatedMedal | null>(null);
  const [data, setData] = useState<{
    mealLogs: DailyMealLog[];
    dailyHabits: DailyHabitRecord[];
    exerciseEntries: ExerciseEntry[];
    customFoods: CustomFood[];
    savedMeals: SavedMeal[];
    activePlan: NutritionPlan | null;
    waterGoalMl: number;
    weeklyDaysGoal: number;
    streakSummary: DailyStreakSummary | null;
  }>({
    mealLogs: [],
    dailyHabits: [],
    exerciseEntries: [],
    customFoods: [],
    savedMeals: [],
    activePlan: null,
    waterGoalMl: 2000,
    weeklyDaysGoal: 4,
    streakSummary: null,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) return;
      setLoading(true);
      try {
        const [
          mealLogs,
          dailyHabits,
          exerciseEntries,
          customFoods,
          savedMeals,
          activePlan,
          waterInfo,
          exGoal,
          streakSummary,
        ] = await Promise.all([
          repositories.mealLogs.listByUser(user.id),
          repositories.dailyHabits.listByUser(user.id),
          exerciseService.listAllByUser(user.id),
          repositories.customFoods.listByUser(user.id),
          repositories.savedMeals.listByUser(user.id),
          nutritionService.getActivePlan(user.id),
          habitService.getWaterSuggestion(user.id),
          exerciseService.getWeeklyDaysGoal(user.id),
          streakService.getSummary(user.id, today),
        ]);
        if (!active) return;
        setData({
          mealLogs,
          dailyHabits,
          exerciseEntries,
          customFoods,
          savedMeals,
          activePlan,
          waterGoalMl: waterInfo.ml,
          weeklyDaysGoal: exGoal.days,
          streakSummary,
        });
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [exerciseService, habitService, nutritionService, repositories, streakService, today, user]);

  const summary = useMemo(
    () =>
      evaluateUserMedals({
        ...data,
        weeklyExerciseRoutine: uiPreferences.weeklyExerciseRoutine,
        uiPreferences,
      }),
    [data, uiPreferences],
  );

  const visibleMedals = useMemo(() => {
    const filtered =
      activeTab === 'all'
        ? summary.medals
        : summary.medals.filter((item) => item.category === activeTab);
    return [...filtered].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [activeTab, summary.medals]);

  const unlockedPct =
    summary.totalCount > 0 ? Math.round((summary.unlockedCount / summary.totalCount) * 100) : 0;

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Medalhas"
          hideStatusPill
          onExit={() => navigate('/perfil')}
          exitLabel="Fechar medalhas"
        />

        <section className={styles.summaryCard} aria-label="Progresso de medalhas">
          <div className={styles.summaryTop}>
            <strong className={styles.summaryTitle}>
              {summary.unlockedCount} de {summary.totalCount} desbloqueadas
            </strong>
            <span className={styles.summaryPct}>{unlockedPct}%</span>
          </div>
          <div className={styles.summaryTrack} aria-hidden="true">
            <div className={styles.summaryFill} style={{ width: `${unlockedPct}%` }} />
          </div>
        </section>

        <div className={styles.tabsRow} role="tablist" aria-label="Filtrar medalhas por categoria">
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`${styles.tabBtn} ${active ? styles.tabBtnActive : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className={styles.loadingState} role="status" aria-live="polite">
            Carregando suas medalhas...
          </div>
        ) : (
          <div className={styles.medalsGrid}>
            {visibleMedals.map((medal) => (
              <button
                key={medal.id}
                type="button"
                className={`${styles.medalCard} ${
                  medal.unlocked ? styles.medalCardUnlocked : styles.medalCardLocked
                }`}
                onClick={() => setSelectedMedal(medal)}
              >
                <div className={styles.medalEmblemCenter}>
                  <MedalBadgeArtwork
                    emblemKey={medal.emblemKey}
                    tier={medal.currentTier}
                    size={58}
                  />
                </div>

                <div className={styles.medalText}>
                  <strong className={styles.medalTitle}>{medal.title}</strong>
                  <span className={styles.medalCategory}>{medal.categoryLabel}</span>
                </div>

                <div className={styles.medalProgressTrack} aria-hidden="true">
                  <div
                    className={styles.medalProgressFill}
                    style={{ width: `${medal.progressToNextPct}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedMedal && (
        <Modal
          title={selectedMedal.title}
          subtitle={selectedMedal.categoryLabel}
          titleId="medal-detail-modal-title"
          closeLabel="Fechar detalhes da medalha"
          size="sm"
          mobileMode="sheet"
          onClose={() => setSelectedMedal(null)}
        >
          <div className={styles.detailBody}>
            <div className={styles.detailEmblemRow}>
              <MedalBadgeArtwork
                emblemKey={selectedMedal.emblemKey}
                tier={selectedMedal.currentTier}
                size={76}
              />
              <div className={styles.detailStatus}>
                <span className={`${styles.tierPill} ${styles[`tierPill_${selectedMedal.currentTier}`]}`}>
                  Grau: {selectedMedal.currentTierLabel}
                </span>
                <strong className={styles.detailCount}>
                  {selectedMedal.currentValue.toLocaleString('pt-BR')} {selectedMedal.unitLabel}
                </strong>
                <span className={styles.detailNextHint}>
                  {selectedMedal.currentTier === 'platinum'
                    ? 'Grau máximo atingido!'
                    : `Próximo grau (${selectedMedal.nextTierLabel}): ${selectedMedal.nextTierTarget.toLocaleString('pt-BR')} ${selectedMedal.unitLabel}`}
                </span>
              </div>
            </div>

            <p className={styles.detailDesc}>{selectedMedal.description}</p>

            <div className={styles.tiersLadder} aria-label="Níveis da medalha">
              {selectedMedal.tiers.map((step) => (
                <div
                  key={step.tier}
                  className={`${styles.tierRow} ${step.achieved ? styles.tierRowDone : ''}`}
                >
                  <div className={styles.tierRowLeft}>
                    <span className={`${styles.tierDot} ${styles[`tierDot_${step.tier}`]}`} />
                    <strong>{step.label}</strong>
                  </div>
                  <div className={styles.tierRowRight}>
                    <span>
                      {step.target.toLocaleString('pt-BR')} {selectedMedal.unitLabel}
                    </span>
                    {step.achieved ? (
                      <Check size={14} className={styles.tierCheckIcon} aria-hidden="true" />
                    ) : (
                      <Lock size={13} className={styles.tierLockIcon} aria-hidden="true" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
