import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Pin, PinOff } from 'lucide-react';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService } from '@/application/ExerciseService';
import { HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MedalBadgeArtwork } from '@/components/medals/MedalBadgeArtwork';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Modal, useToast } from '@/components/ui';
import { DEFAULT_HABIT_GOALS } from '@/domain/habits/habitMetricsCalculator';
import {
  evaluateUserMedals,
  type EvaluatedMedal,
  type MedalCategory,
} from '@/domain/medals/medalsCatalog';
import { NUTRYCOIN_IMAGE_PATH } from '@/domain/shop/streakShop';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { MAX_PINNED_MEDALS } from '@/domain/types';
import { useSafeBack } from '@/hooks/useSafeBack';
import { triggerHaptic } from '@/shared/haptics';
import type {
  BiologicalSex,
  CustomFood,
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  NutritionPlan,
  SavedMeal,
  WeightEntry,
} from '@/domain/types';
import styles from './MedalsPage.module.css';

type FilterTab = 'all' | MedalCategory;

const FILTER_TABS: ReadonlyArray<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'nutrition', label: 'Nutrição' },
  { id: 'exercises', label: 'Exercícios' },
  { id: 'habits', label: 'Hábitos & Jejum' },
  { id: 'consistency', label: 'Consistência' },
];

export function MedalsPage() {
  const { user } = useAuth();
  const handleExit = useSafeBack('/perfil');
  const repositories = useRepositories();
  const uiPreferences = useUiPreferences();
  const { showToast } = useToast();
  const today = toLocalISODate();
  const [savingPin, setSavingPin] = useState(false);

  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.preferences, repositories.profilePlans],
  );
  const habitMetricsService = useMemo(
    () =>
      new HabitMetricsService({
        dailyHabits: repositories.dailyHabits,
        mealLogs: repositories.mealLogs,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [repositories],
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
    weightEntries: WeightEntry[];
    activePlan: NutritionPlan | null;
    userSex?: BiologicalSex;
    waterGoalMl: number;
    sleepGoalHours: number;
    stepsGoal: number;
    weeklyDaysGoal: number;
    streakSummary: DailyStreakSummary | null;
  }>({
    mealLogs: [],
    dailyHabits: [],
    exerciseEntries: [],
    customFoods: [],
    savedMeals: [],
    weightEntries: [],
    activePlan: null,
    userSex: undefined,
    waterGoalMl: 2000,
    sleepGoalHours: DEFAULT_HABIT_GOALS.sleepHours,
    stepsGoal: DEFAULT_HABIT_GOALS.steps,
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
          weightEntries,
          profile,
          activePlan,
          waterInfo,
          habitRefGoals,
          exGoal,
          streakSummary,
        ] = await Promise.all([
          repositories.mealLogs.listByUser(user.id),
          repositories.dailyHabits.listByUser(user.id),
          exerciseService.listAllByUser(user.id),
          repositories.customFoods.listByUser(user.id),
          repositories.savedMeals.listByUser(user.id),
          repositories.weightEntries.listByUser(user.id),
          nutritionService.getProfile(user.id),
          nutritionService.getActivePlan(user.id),
          habitService.getWaterSuggestion(user.id),
          habitMetricsService.getReferenceGoals(user.id),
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
          weightEntries,
          activePlan,
          userSex: profile?.sex,
          waterGoalMl: waterInfo.ml,
          sleepGoalHours: habitRefGoals.sleep.hours,
          stepsGoal: habitRefGoals.steps.steps,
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
  }, [
    exerciseService,
    habitMetricsService,
    habitService,
    nutritionService,
    repositories,
    streakService,
    today,
    user,
  ]);

  const summary = useMemo(
    () =>
      evaluateUserMedals({
        ...data,
        weeklyExerciseRoutine: uiPreferences.weeklyExerciseRoutine,
        weeklyFlexDays: uiPreferences.weeklyFlexDays,
        weeklyFlexBonusKcal: uiPreferences.weeklyFlexBonusKcal,
        uiPreferences,
      }),
    [data, uiPreferences],
  );

  const visibleMedals = useMemo(() => {
    const filtered =
      activeTab === 'all'
        ? summary.medals
        : summary.medals.filter((item) => item.category === activeTab);
    return [...filtered].sort((a, b) => {
      if (b.achievedTiersCount !== a.achievedTiersCount) {
        return b.achievedTiersCount - a.achievedTiersCount;
      }
      return b.progressToNextPct - a.progressToNextPct;
    });
  }, [activeTab, summary.medals]);

  const tiersPct =
    summary.totalTiersCount > 0
      ? Math.round((summary.achievedTiersCount / summary.totalTiersCount) * 100)
      : 0;

  const unlockedMedalIds = useMemo(
    () => new Set(summary.medals.filter((m) => m.unlocked).map((m) => m.id)),
    [summary.medals],
  );

  const pinnedIds = useMemo(
    () => uiPreferences.pinnedMedalIds.filter((id) => unlockedMedalIds.has(id)),
    [uiPreferences.pinnedMedalIds, unlockedMedalIds],
  );

  const pinnedMedals = useMemo(
    () =>
      pinnedIds
        .map((id) => summary.medals.find((m) => m.id === id))
        .filter((m): m is EvaluatedMedal => Boolean(m)),
    [pinnedIds, summary.medals],
  );

  async function handleTogglePin(medal: EvaluatedMedal) {
    if (!medal.unlocked || savingPin) return;
    const isAlreadyPinned = pinnedIds.includes(medal.id);
    if (!isAlreadyPinned && pinnedIds.length >= MAX_PINNED_MEDALS) {
      showToast({
        message: `Você já fixou ${MAX_PINNED_MEDALS} medalhas. Remova uma para fixar esta.`,
        tone: 'info',
      });
      return;
    }

    const nextPinned = isAlreadyPinned
      ? pinnedIds.filter((id) => id !== medal.id)
      : [...pinnedIds, medal.id];

    setSavingPin(true);
    try {
      await uiPreferences.updateUiPreferences({ pinnedMedalIds: nextPinned });
      triggerHaptic('success');
      showToast({
        message: isAlreadyPinned
          ? `"${medal.title}" removida do destaque do perfil.`
          : `"${medal.title}" fixada no perfil e no cartão de amigos!`,
        tone: 'success',
      });
    } finally {
      setSavingPin(false);
    }
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Medalhas"
          hideStatusPill
          onExit={handleExit}
          exitLabel="Fechar medalhas"
        />

        <section className={styles.summaryCard} aria-label="Progresso de medalhas">
          <div className={styles.summaryTop}>
            <div className={styles.summaryHeadingGroup}>
              <strong className={styles.summaryTitle}>
                {summary.unlockedCount} de {summary.totalCount} desbloqueadas
              </strong>
              <span className={styles.summarySubMeta}>
                {summary.achievedTiersCount} / {summary.totalTiersCount} graus conquistados
              </span>
            </div>
            <span className={styles.summaryPct}>{tiersPct}%</span>
          </div>

          <div className={styles.summaryTrack} aria-hidden="true">
            <div className={styles.summaryFill} style={{ width: `${tiersPct}%` }} />
          </div>

          <div className={styles.summaryRewardRow}>
            <img
              src={NUTRYCOIN_IMAGE_PATH}
              alt=""
              aria-hidden="true"
              className={styles.summaryCoinImg}
            />
            <span>
              Bônus acumulado em medalhas:{' '}
              <strong>+{summary.totalMedalCoins.toLocaleString('pt-BR')} NutryCoins</strong>
            </span>
          </div>

          <div className={styles.pinnedStrip} aria-label="Medalhas fixadas no perfil">
            <div className={styles.pinnedStripInfo}>
              <Pin size={14} className={styles.pinnedIcon} aria-hidden="true" />
              <span>
                Destaque no perfil:{' '}
                <strong>
                  {pinnedMedals.length}/{MAX_PINNED_MEDALS}
                </strong>
              </span>
            </div>
            {pinnedMedals.length > 0 ? (
              <div className={styles.pinnedBadgesRow}>
                {pinnedMedals.map((medal) => (
                  <button
                    key={medal.id}
                    type="button"
                    className={styles.pinnedMiniBtn}
                    onClick={() => setSelectedMedal(medal)}
                    title={`${medal.title} (${medal.currentTierLabel})`}
                    aria-label={`Medalha fixada: ${medal.title}`}
                  >
                    <MedalBadgeArtwork
                      emblemKey={medal.emblemKey}
                      tier={medal.currentTier}
                      size={26}
                    />
                  </button>
                ))}
              </div>
            ) : (
              <span className={styles.pinnedEmptyHint}>
                Toque em uma medalha desbloqueada para fixar
              </span>
            )}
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
            {visibleMedals.map((medal) => {
              const isPinned = pinnedIds.includes(medal.id);
              return (
                <button
                  key={medal.id}
                  type="button"
                  className={`${styles.medalCard} ${
                    medal.unlocked ? styles.medalCardUnlocked : styles.medalCardLocked
                  } ${medal.currentTier === 'diamond' ? styles.medalCardDiamond : ''} ${
                    isPinned ? styles.medalCardPinned : ''
                  }`}
                  onClick={() => setSelectedMedal(medal)}
                >
                  {isPinned && (
                    <span
                      className={styles.cardPinBadge}
                      title="Fixada no perfil"
                      aria-label="Fixada no perfil"
                    >
                      <Pin size={12} aria-hidden="true" />
                    </span>
                  )}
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
                      className={`${styles.medalProgressFill} ${
                        medal.currentTier === 'diamond' ? styles.medalProgressFillDiamond : ''
                      }`}
                      style={{ width: `${medal.progressToNextPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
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
                size={80}
              />
              <div className={styles.detailStatus}>
                <span
                  className={`${styles.tierPill} ${styles[`tierPill_${selectedMedal.currentTier}`]}`}
                >
                  Grau: {selectedMedal.currentTierLabel}
                </span>
                <strong className={styles.detailCount}>
                  {selectedMedal.currentValue.toLocaleString('pt-BR')} {selectedMedal.unitLabel}
                </strong>
                <span className={styles.detailNextHint}>
                  {selectedMedal.currentTier === 'diamond'
                    ? 'Grau máximo (Diamante) atingido!'
                    : `Próximo grau (${selectedMedal.nextTierLabel}): ${selectedMedal.nextTierTarget.toLocaleString('pt-BR')} ${selectedMedal.unitLabel} · +${selectedMedal.nextTierRewardCoins} NutryCoins`}
                </span>
              </div>
            </div>

            <p className={styles.detailDesc}>{selectedMedal.description}</p>

            {selectedMedal.unlocked && (
              <button
                type="button"
                disabled={savingPin}
                className={`${styles.pinActionBtn} ${
                  pinnedIds.includes(selectedMedal.id) ? styles.pinActionBtnActive : ''
                }`}
                onClick={() => void handleTogglePin(selectedMedal)}
              >
                {pinnedIds.includes(selectedMedal.id) ? (
                  <>
                    <PinOff size={15} aria-hidden="true" />
                    <span>Remover do perfil ({pinnedIds.length}/{MAX_PINNED_MEDALS})</span>
                  </>
                ) : (
                  <>
                    <Pin size={15} aria-hidden="true" />
                    <span>
                      Fixar no perfil ({pinnedIds.length}/{MAX_PINNED_MEDALS})
                    </span>
                  </>
                )}
              </button>
            )}

            <div className={styles.tiersLadder} aria-label="Níveis da medalha">
              {selectedMedal.tiers.map((step) => (
                <div
                  key={step.tier}
                  className={`${styles.tierRow} ${step.achieved ? styles.tierRowDone : ''}`}
                >
                  <div className={styles.tierRowLeft}>
                    <span className={`${styles.tierDot} ${styles[`tierDot_${step.tier}`]}`} />
                    <strong>{step.label}</strong>
                    <span className={styles.tierCoinPill}>
                      <img src={NUTRYCOIN_IMAGE_PATH} alt="" aria-hidden="true" />
                      +{step.rewardCoins}
                    </span>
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
