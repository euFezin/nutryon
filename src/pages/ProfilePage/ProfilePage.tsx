import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService } from '@/application/ExerciseService';
import { HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import {
  EvolutionNavIcon,
  FriendsDuotoneIcon,
  MedalDuotoneIcon,
  ProfileNavIcon,
  ShopStoreDuotoneIcon,
  VixHangerDuotoneIcon,
} from '@/components/icons/NutryonIcons';
import { TactileIcon } from '@/components/icons/TactileIcon';
import { MedalBadgeArtwork } from '@/components/medals/MedalBadgeArtwork';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { DailyWeeklySummaryModal } from '@/components/SummaryModal/DailyWeeklySummaryModal';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { resolveCurrentFastingCycle } from '@/domain/habits/intermittentFasting';
import { evaluateUserMedals, type EvaluatedMedal } from '@/domain/medals/medalsCatalog';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyBalance, calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import {
  evaluateVixCatalog,
  findClosestLockedVix,
  getVixAvatarById,
} from '@/domain/vix/vixCatalog';
import {
  buildVixSpeechEntries,
  pickNextVixSpeech,
  type VixSpeechContext,
} from '@/domain/vix/vixSpeech';
import { triggerHaptic } from '@/shared/haptics';
import styles from './ProfilePage.module.css';

function formatFastingRemainingMs(remainingMs: number): string | null {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return null;
  const totalMin = Math.max(1, Math.ceil(remainingMs / 60000));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours <= 0) return `${mins}min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}min`;
}

export function ProfilePage() {
  const { user, logout } = useAuth();
  const uiPreferences = useUiPreferences();
  const {
    selectedVixAvatarId,
    selectedAvatarFrameId,
    pinnedMedalIds,
    isSimplifiedActive,
    fastingState,
    weeklyFlexDays,
    weeklyFlexBonusKcal,
    weeklyExerciseRoutine,
  } = uiPreferences;
  const repositories = useRepositories();
  const navigate = useNavigate();

  const [speechContext, setSpeechContext] = useState<VixSpeechContext>({
    userName: user?.name ?? null,
    avatarId: selectedVixAvatarId,
  });
  const [speechIndex, setSpeechIndex] = useState(0);
  const [evaluatedMedals, setEvaluatedMedals] = useState<EvaluatedMedal[]>([]);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const activeAvatar = getVixAvatarById(selectedVixAvatarId);
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'Atleta';

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    const today = toLocalISODate();

    const trackerService = new CalorieTrackerService(
      repositories.mealLogs,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
      repositories.aiCatalog,
      repositories.tnibCatalog,
    );
    const habitService = new DailyHabitService(
      repositories.dailyHabits,
      repositories.profilePlans,
      repositories.preferences,
    );
    const habitMetricsService = new HabitMetricsService({
      dailyHabits: repositories.dailyHabits,
      mealLogs: repositories.mealLogs,
      weightEntries: repositories.weightEntries,
      profilePlans: repositories.profilePlans,
      preferences: repositories.preferences,
    });
    const exerciseService = new ExerciseService({
      exerciseEntries: repositories.exerciseEntries,
      customExercises: repositories.customExercises,
      weightEntries: repositories.weightEntries,
      profilePlans: repositories.profilePlans,
      preferences: repositories.preferences,
    });
    const nutritionService = new ProfileNutritionService(repositories.profilePlans);
    const streakService = new StreakService(
      repositories.mealLogs,
      repositories.dailyHabits,
      repositories.preferences,
    );

    async function loadProfileContext() {
      const [
        log,
        habit,
        waterInfo,
        refGoals,
        plan,
        profile,
        streak,
        allMealLogs,
        allHabits,
        allExercises,
        customFoods,
        savedMeals,
        weightEntries,
        exGoal,
      ] = await Promise.all([
        trackerService.getDailyLog(user!.id, today),
        habitService.getByDate(user!.id, today),
        habitService.getWaterSuggestion(user!.id),
        habitMetricsService.getReferenceGoals(user!.id),
        nutritionService.getActivePlan(user!.id),
        nutritionService.getProfile(user!.id),
        streakService.getSummary(user!.id, today),
        repositories.mealLogs.listByUser(user!.id),
        repositories.dailyHabits.listByUser(user!.id),
        exerciseService.listAllByUser(user!.id),
        repositories.customFoods.listByUser(user!.id),
        repositories.savedMeals.listByUser(user!.id),
        repositories.weightEntries.listByUser(user!.id),
        exerciseService.getWeeklyDaysGoal(user!.id),
      ]);

      if (!mounted) return;

      const consumed = calculateDailyTotals(log.meals);
      const balance = calculateDailyBalance(consumed, plan);
      const workoutsTodayCount = allExercises.filter((entry) => entry.date === today).length;

      const vixEval = evaluateVixCatalog({
        mealLogs: allMealLogs,
        dailyHabits: allHabits,
        exerciseEntries: allExercises,
        streakSummary: streak,
        waterGoalMl: waterInfo.ml,
        habitGoals: {
          sleepTargetHours: refGoals.sleep.hours,
          stepsTarget: refGoals.steps.steps,
        },
        activePlan: plan,
        userSex: profile?.sex,
        weeklyFlexDays,
        weeklyFlexBonusKcal,
      });
      const closestHint = findClosestLockedVix(vixEval.items);

      const currentFastCycle = resolveCurrentFastingCycle(fastingState);
      const fastingLabel =
        currentFastCycle && currentFastCycle.phase === 'active'
          ? formatFastingRemainingMs(currentFastCycle.remainingMs)
          : null;

      setSpeechContext({
        userName: user!.name,
        avatarId: selectedVixAvatarId,
        streakDays: streak.currentStreak,
        isTodayStreakCompleted: streak.isTodayCompleted,
        waterMl: habit?.waterMl ?? 0,
        waterGoalMl: waterInfo.ml,
        kcalRemaining: balance.remaining?.kcal ?? null,
        hasLoggedToday:
          consumed.kcal > 0 ||
          (habit?.waterMl ?? 0) > 0 ||
          (habit?.steps ?? 0) > 0 ||
          workoutsTodayCount > 0,
        workoutsTodayCount,
        stepsToday: habit?.steps ?? 0,
        stepsGoal: refGoals.steps.steps,
        sleepHours: habit?.sleepHours ?? null,
        sleepGoalHours: refGoals.sleep.hours,
        isFastingActive: Boolean(fastingLabel),
        fastingRemainingLabel: fastingLabel,
        closestUnlockHint: closestHint
          ? { name: closestHint.name, progressLabel: closestHint.progressLabel }
          : null,
      });

      if (pinnedMedalIds.length > 0) {
        const medalsRes = evaluateUserMedals({
          mealLogs: allMealLogs,
          dailyHabits: allHabits,
          exerciseEntries: allExercises,
          customFoods,
          savedMeals,
          weightEntries,
          activePlan: plan,
          userSex: profile?.sex,
          waterGoalMl: waterInfo.ml,
          sleepGoalHours: refGoals.sleep.hours,
          stepsGoal: refGoals.steps.steps,
          weeklyDaysGoal: exGoal.days,
          streakSummary: streak,
          weeklyExerciseRoutine,
          weeklyFlexDays,
          weeklyFlexBonusKcal,
          uiPreferences,
        });
        setEvaluatedMedals(medalsRes.medals);
      } else {
        setEvaluatedMedals([]);
      }
    }

    void loadProfileContext();
    return () => {
      mounted = false;
    };
  }, [
    fastingState,
    pinnedMedalIds.length,
    repositories,
    selectedVixAvatarId,
    uiPreferences,
    user,
    weeklyExerciseRoutine,
    weeklyFlexBonusKcal,
    weeklyFlexDays,
  ]);

  const speechEntries = useMemo(
    () =>
      buildVixSpeechEntries({
        avatarId: activeAvatar.id,
        hourOfDay: new Date().getHours(),
        ...speechContext,
      }),
    [activeAvatar.id, speechContext],
  );

  const currentSpeech = useMemo(
    () => pickNextVixSpeech(speechEntries, speechIndex).entry,
    [speechEntries, speechIndex],
  );

  const pinnedMedals = useMemo(
    () =>
      pinnedMedalIds
        .map((id) => evaluatedMedals.find((m) => m.id === id && m.unlocked))
        .filter((m): m is EvaluatedMedal => Boolean(m)),
    [evaluatedMedals, pinnedMedalIds],
  );

  function handleCycleSpeech() {
    triggerHaptic('light');
    setSpeechIndex((prev) => (speechEntries.length > 0 ? (prev + 1) % speechEntries.length : 0));
  }

  async function handleLogout() {
    await logout(() => navigate('/', { replace: true }));
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Perfil" streakRefreshKey={speechContext.streakDays ?? 0} />

        <div className={styles.profileBody}>
          <section className={styles.heroCard} aria-label="Seu perfil e mascote VIX">
            <div className={styles.heroMainRow}>
              <div className={styles.heroAvatarCol}>
                <VixInteractiveAvatar
                  avatar={activeAvatar}
                  frameId={selectedAvatarFrameId}
                  size="sm"
                  showHalo={false}
                  hideBubble
                  speechContext={speechContext}
                  onTapAvatar={handleCycleSpeech}
                />
              </div>

              <div className={styles.heroInfoCol}>
                <div className={styles.heroTopLine}>
                  <h2 className={styles.userName}>{firstName}</h2>

                  <div className={styles.heroActionsRow}>
                    <Link
                      to="/meu-vix"
                      className={styles.heroActionBtn}
                      aria-label="Personalizar VIX"
                      title="Personalizar VIX"
                    >
                      <VixHangerDuotoneIcon size={18} />
                    </Link>

                    <Link
                      to="/perfil/editar"
                      className={styles.heroActionBtn}
                      aria-label="Editar Perfil"
                      title="Editar Perfil"
                    >
                      <ProfileNavIcon size={18} />
                    </Link>
                  </div>
                </div>

                {pinnedMedals.length > 0 && (
                  <Link
                    to="/medalhas"
                    className={styles.pinnedMedalsShowcase}
                    aria-label={`${pinnedMedals.length} medalhas fixadas no perfil`}
                    title="Ver medalhas fixadas"
                  >
                    {pinnedMedals.map((medal) => (
                      <span
                        key={medal.id}
                        className={styles.pinnedMedalEmblem}
                        title={`${medal.title} (${medal.currentTierLabel})`}
                      >
                        <MedalBadgeArtwork
                          emblemKey={medal.emblemKey}
                          tier={medal.currentTier}
                          size={36}
                        />
                      </span>
                    ))}
                  </Link>
                )}
              </div>
            </div>

            <div className={styles.speechStrip} role="status" aria-live="polite">
              <button
                type="button"
                className={styles.speechStripBtn}
                onClick={handleCycleSpeech}
                aria-label="Próxima mensagem do VIX"
              >
                <span key={currentSpeech.text} className={styles.speechStripText}>
                  {currentSpeech.text}
                </span>
              </button>

              {currentSpeech.actionLabel && currentSpeech.actionTo && (
                <Link to={currentSpeech.actionTo} className={styles.speechStripCta}>
                  <span>{currentSpeech.actionLabel}</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
          </section>

          <div className={styles.contentCol}>
            <nav className={styles.quickActionsGrid} aria-label="Atalhos do perfil">
              <Link to="/amigos" className={styles.quickCard}>
                <span className={styles.quickIconCircle} aria-hidden="true">
                  <FriendsDuotoneIcon size={20} />
                </span>
                <strong className={styles.quickTitle}>Amigos</strong>
                <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
              </Link>

              <Link to="/medalhas" className={styles.quickCard}>
                <span className={styles.quickIconCircle} aria-hidden="true">
                  <MedalDuotoneIcon size={20} />
                </span>
                <strong className={styles.quickTitle}>Medalhas</strong>
                <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
              </Link>

              <Link to="/loja" className={styles.quickCard}>
                <span className={styles.quickIconCircle} aria-hidden="true">
                  <ShopStoreDuotoneIcon size={20} />
                </span>
                <strong className={styles.quickTitle}>Lojinha</strong>
                <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
              </Link>

              <Link to="/evolucao" className={styles.quickCard}>
                <span className={styles.quickIconCircle} aria-hidden="true">
                  <EvolutionNavIcon size={20} />
                </span>
                <strong className={styles.quickTitle}>Evolução</strong>
                <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
              </Link>
            </nav>

            <section className={styles.hubSection} aria-labelledby="profile-more-options">
              <h2 id="profile-more-options" className={styles.hubHeading}>
                Mais opções
              </h2>
              <div className={styles.moreListCard}>
                <button
                  type="button"
                  className={styles.moreRow}
                  onClick={() => setSummaryModalOpen(true)}
                >
                  <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                    <TactileIcon name="daily-summary" size={24} />
                  </span>
                  <strong className={styles.moreTitle}>Resumo diário</strong>
                  <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                </button>

                {!isSimplifiedActive && (
                  <>
                    <Link to="/scores" className={styles.moreRow}>
                      <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                        <TactileIcon name="scores" size={24} />
                      </span>
                      <strong className={styles.moreTitle}>Scores</strong>
                      <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                    </Link>

                    <Link to="/calculadora" className={styles.moreRow}>
                      <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                        <TactileIcon name="nutrition-goals" size={24} />
                      </span>
                      <strong className={styles.moreTitle}>Metas Nutricionais</strong>
                      <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                    </Link>
                  </>
                )}

                <Link to="/configuracoes" className={styles.moreRow}>
                  <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                    <TactileIcon name="settings" size={24} />
                  </span>
                  <strong className={styles.moreTitle}>Configurações</strong>
                  <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                </Link>

                {isSimplifiedActive && (
                  <>
                    <button
                      type="button"
                      className={styles.moreRow}
                      aria-expanded={advancedOpen}
                      onClick={() => setAdvancedOpen((prev) => !prev)}
                    >
                      <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                        <TactileIcon name="advanced-options" size={24} />
                      </span>
                      <strong className={styles.moreTitle}>Opções avançadas</strong>
                      <ChevronDown
                        size={16}
                        className={`${styles.navChevron} ${advancedOpen ? styles.navChevronRotated : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {advancedOpen && (
                      <div className={styles.advancedSubRows}>
                        <Link to="/scores" className={styles.moreRow}>
                          <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                            <TactileIcon name="scores" size={24} />
                          </span>
                          <strong className={styles.moreTitle}>Scores</strong>
                          <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                        </Link>

                        <Link to="/calculadora" className={styles.moreRow}>
                          <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                            <TactileIcon name="nutrition-goals" size={24} />
                          </span>
                          <strong className={styles.moreTitle}>Metas Nutricionais</strong>
                          <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>

            <div className={styles.logoutCard}>
              <button
                type="button"
                className={`${styles.moreRow} ${styles.moreRowLogout}`}
                onClick={() => void handleLogout()}
              >
                <span className={`${styles.moreIcon} ${styles.moreIconDanger}`} aria-hidden="true">
                  <TactileIcon name="logout" size={24} />
                </span>
                <strong className={styles.moreTitleDanger}>Sair</strong>
                <ChevronRight size={16} className={styles.navChevronDanger} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {summaryModalOpen && (
        <DailyWeeklySummaryModal onClose={() => setSummaryModalOpen(false)} />
      )}
    </div>
  );
}
