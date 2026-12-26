import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService } from '@/application/ExerciseService';
import { HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { VixAvatarBadge } from '@/components/Vix/VixAvatarBadge';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { Badge, useToast } from '@/components/ui';
import { evaluateUserMedals } from '@/domain/medals/medalsCatalog';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  AVATAR_FRAME_CATEGORY_LABELS,
  evaluateAvatarFrames,
  getAvatarFrameById,
  type AvatarFrameCategory,
  type AvatarFrameWithStatus,
} from '@/domain/vix/avatarFrameCatalog';
import {
  VIX_CATEGORY_LABELS,
  evaluateShopVixSkins,
  evaluateVixCatalog,
  getVixAvatarById,
  type VixAvatarWithStatus,
  type VixCategory,
} from '@/domain/vix/vixCatalog';
import { useSafeBack } from '@/hooks/useSafeBack';
import { triggerHaptic } from '@/shared/haptics';
import styles from './MeuVixPage.module.css';

type MainTab = 'avatars' | 'frames';
type AvatarFilterTab = 'all' | VixCategory;

const CATEGORY_ORDER: readonly VixCategory[] = ['common', 'habits', 'legendary', 'shop'];
const FRAME_CATEGORY_ORDER: readonly AvatarFrameCategory[] = ['default', 'level', 'shop'];

const AVATAR_FILTER_TABS: ReadonlyArray<{ id: AvatarFilterTab; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'common', label: 'Comum' },
  { id: 'habits', label: 'Hábitos' },
  { id: 'legendary', label: 'Lendários' },
  { id: 'shop', label: 'Lojinha' },
];

export function MeuVixPage() {
  const handleExit = useSafeBack('/perfil');
  const navigate = useNavigate();
  const { user } = useAuth();
  const uiPreferences = useUiPreferences();
  const {
    selectedVixAvatarId,
    selectedAvatarFrameId,
    purchasedShopItems,
    weeklyFlexDays,
    weeklyFlexBonusKcal,
    weeklyExerciseRoutine,
    updateUiPreferences,
  } = uiPreferences;
  const repositories = useRepositories();
  const { showToast } = useToast();

  const [mainTab, setMainTab] = useState<MainTab>('avatars');
  const [avatarFilter, setAvatarFilter] = useState<AvatarFilterTab>('all');

  const [items, setItems] = useState<VixAvatarWithStatus[]>(() => [
    ...evaluateVixCatalog({
      mealLogs: [],
      dailyHabits: [],
      exerciseEntries: [],
      streakSummary: {
        currentStreak: 0,
        bestStreak: 0,
        isTodayCompleted: false,
        todayCriteria: { meal: false, secondaryCategories: [], secondaryMet: false, isValidDay: false },
        lastCompletedDate: null,
        evaluatedDate: toLocalISODate(),
      },
    }).items,
    ...evaluateShopVixSkins(purchasedShopItems),
  ]);
  const [frames, setFrames] = useState<AvatarFrameWithStatus[]>(() =>
    evaluateAvatarFrames({
      achievedTiersCount: 0,
      hasDiamondMedal: false,
      bestStreak: 0,
      purchasedShopItems,
    }),
  );
  const [streakDays, setStreakDays] = useState(0);

  const selectedAvatar = getVixAvatarById(selectedVixAvatarId);
  const selectedFrame = getAvatarFrameById(selectedAvatarFrameId);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    const today = toLocalISODate();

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

    async function loadVixData() {
      const [
        mealLogs,
        dailyHabits,
        exerciseEntries,
        customFoods,
        savedMeals,
        weightEntries,
        profile,
        streakSummary,
        waterInfo,
        refGoals,
        activePlan,
        exGoal,
      ] = await Promise.all([
        repositories.mealLogs.listByUser(user!.id),
        repositories.dailyHabits.listByUser(user!.id),
        exerciseService.listAllByUser(user!.id),
        repositories.customFoods.listByUser(user!.id),
        repositories.savedMeals.listByUser(user!.id),
        repositories.weightEntries.listByUser(user!.id),
        nutritionService.getProfile(user!.id),
        streakService.getSummary(user!.id, today),
        habitService.getWaterSuggestion(user!.id),
        habitMetricsService.getReferenceGoals(user!.id),
        nutritionService.getActivePlan(user!.id),
        exerciseService.getWeeklyDaysGoal(user!.id),
      ]);

      if (!mounted) return;

      setStreakDays(streakSummary.currentStreak);
      const evaluated = evaluateVixCatalog({
        mealLogs,
        dailyHabits,
        exerciseEntries,
        streakSummary,
        waterGoalMl: waterInfo.ml,
        habitGoals: {
          sleepTargetHours: refGoals.sleep.hours,
          stepsTarget: refGoals.steps.steps,
        },
        activePlan,
        userSex: profile?.sex,
        weeklyFlexDays,
        weeklyFlexBonusKcal,
      });
      setItems([...evaluated.items, ...evaluateShopVixSkins(purchasedShopItems)]);

      const medalsSummary = evaluateUserMedals({
        mealLogs,
        dailyHabits,
        exerciseEntries,
        customFoods,
        savedMeals,
        weightEntries,
        activePlan,
        userSex: profile?.sex,
        waterGoalMl: waterInfo.ml,
        sleepGoalHours: refGoals.sleep.hours,
        stepsGoal: refGoals.steps.steps,
        weeklyDaysGoal: exGoal.days,
        streakSummary,
        weeklyExerciseRoutine,
        weeklyFlexDays,
        weeklyFlexBonusKcal,
        uiPreferences,
      });

      const hasDiamondMedal = medalsSummary.medals.some((m) => m.currentTier === 'diamond');
      setFrames(
        evaluateAvatarFrames({
          achievedTiersCount: medalsSummary.achievedTiersCount,
          hasDiamondMedal,
          bestStreak: streakSummary.bestStreak,
          purchasedShopItems,
        }),
      );
    }

    void loadVixData();
    return () => {
      mounted = false;
    };
  }, [
    purchasedShopItems,
    repositories,
    uiPreferences,
    user,
    weeklyExerciseRoutine,
    weeklyFlexBonusKcal,
    weeklyFlexDays,
  ]);

  const unlockedAvatarsCount = useMemo(() => items.filter((i) => i.unlocked).length, [items]);
  const unlockedFramesCount = useMemo(() => frames.filter((f) => f.unlocked).length, [frames]);

  const visibleAvatarCategories = useMemo(
    () => (avatarFilter === 'all' ? CATEGORY_ORDER : [avatarFilter]),
    [avatarFilter],
  );

  async function handleSelectAvatar(item: VixAvatarWithStatus) {
    if (!item.unlocked) {
      if (item.category === 'shop' && item.shopItemId) {
        navigate(`/loja/${item.shopItemId}`);
        return;
      }
      showToast({
        message: `${item.name}: ${item.requirementText.toLowerCase()}.`,
        tone: 'info',
      });
      return;
    }

    if (item.id === selectedAvatar.id) return;
    triggerHaptic('success');
    await updateUiPreferences({ selectedVixAvatarId: item.id });
    showToast({
      message: `${item.name} equipado!`,
      tone: 'success',
    });
  }

  async function handleSelectFrame(frame: AvatarFrameWithStatus) {
    if (!frame.unlocked) {
      if (frame.category === 'shop' && frame.shopItemId) {
        navigate(`/loja/${frame.shopItemId}`);
        return;
      }
      showToast({
        message: `${frame.name}: ${frame.requirementText.toLowerCase()}.`,
        tone: 'info',
      });
      return;
    }

    if (frame.id === selectedFrame.id) return;
    triggerHaptic('success');
    await updateUiPreferences({ selectedAvatarFrameId: frame.id });
    showToast({
      message:
        frame.id === 'frame_none'
          ? 'Borda do avatar removida.'
          : `Borda "${frame.name}" equipada!`,
      tone: 'success',
    });
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Meu VIX"
          streakRefreshKey={streakDays}
          hideStatusPill
          onExit={handleExit}
          exitLabel="Fechar Meu VIX"
        />

        <section className={styles.showcase} aria-label="VIX selecionado">
          <div className={styles.showcaseAvatarSlot}>
            <VixInteractiveAvatar
              avatar={selectedAvatar}
              frameId={selectedAvatarFrameId}
              size="lg"
              speechContext={{ userName: user?.name ?? null, streakDays }}
            />
          </div>
          <div className={styles.showcaseMeta}>
            <strong className={styles.showcaseName}>{selectedAvatar.name}</strong>
            <Badge variant="brand">{VIX_CATEGORY_LABELS[selectedAvatar.category]}</Badge>
            {selectedFrame.id !== 'frame_none' && (
              <Badge variant="neutral">{selectedFrame.name}</Badge>
            )}
          </div>
          <span className={styles.collectionCounter}>
            {mainTab === 'avatars'
              ? `${unlockedAvatarsCount} de ${items.length} avatares desbloqueados`
              : `${unlockedFramesCount} de ${frames.length} bordas desbloqueadas`}
          </span>
        </section>

        <div className={styles.mainSwitch} role="tablist" aria-label="Customização do VIX">
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'avatars'}
            className={`${styles.mainSwitchBtn} ${mainTab === 'avatars' ? styles.mainSwitchBtnActive : ''}`}
            onClick={() => setMainTab('avatars')}
          >
            Avatares ({unlockedAvatarsCount}/{items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'frames'}
            className={`${styles.mainSwitchBtn} ${mainTab === 'frames' ? styles.mainSwitchBtnActive : ''}`}
            onClick={() => setMainTab('frames')}
          >
            Bordas ({unlockedFramesCount}/{frames.length})
          </button>
        </div>

        {mainTab === 'avatars' ? (
          <>
            <div className={styles.filterTabs} role="tablist" aria-label="Filtrar categorias do VIX">
              {AVATAR_FILTER_TABS.map((tab) => {
                const active = avatarFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`${styles.filterPill} ${active ? styles.filterPillActive : ''}`}
                    onClick={() => setAvatarFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {visibleAvatarCategories.map((category) => {
              const groupItems = items.filter((i) => i.category === category);
              const unlockedCount = groupItems.filter((i) => i.unlocked).length;
              return (
                <section
                  key={category}
                  className={styles.categorySection}
                  aria-labelledby={`vix-cat-${category}`}
                >
                  <div className={styles.categoryHeader}>
                    <h2 id={`vix-cat-${category}`} className={styles.categoryTitle}>
                      {VIX_CATEGORY_LABELS[category]}
                    </h2>
                    <span className={styles.categoryCount}>
                      {unlockedCount}/{groupItems.length}
                    </span>
                  </div>

                  <div className={styles.grid}>
                    {groupItems.map((item) => {
                      const isEquipped = item.id === selectedAvatar.id;
                      const isLockedShop = !item.unlocked && item.category === 'shop' && Boolean(item.shopItemId);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`${styles.vixCard} ${
                            isEquipped ? styles.vixCardActive : ''
                          } ${!item.unlocked ? styles.vixCardLocked : ''} ${
                            isLockedShop ? styles.vixCardShopLink : ''
                          }`}
                          aria-pressed={isEquipped}
                          aria-disabled={!item.unlocked && !isLockedShop}
                          aria-label={
                            item.unlocked
                              ? `${item.name}${isEquipped ? ' (equipado)' : ''}`
                              : `${item.name} — bloqueado: ${item.requirementText}`
                          }
                          onClick={() => void handleSelectAvatar(item)}
                        >
                          <div className={styles.thumbWrap}>
                            <img
                              src={item.imagePath}
                              alt={item.name}
                              className={styles.thumbImg}
                              loading="lazy"
                              decoding="async"
                            />
                            {!item.unlocked && (
                              <div className={styles.lockOverlay} aria-hidden="true">
                                <span className={styles.lockBadge}>
                                  {isLockedShop ? <ShoppingBag size={14} /> : <Lock size={14} />}
                                </span>
                              </div>
                            )}
                            {isEquipped && item.unlocked && (
                              <span className={styles.equippedCheck} aria-hidden="true">
                                <Check size={14} />
                              </span>
                            )}
                          </div>

                          <div className={styles.cardFooter}>
                            <strong className={styles.cardName}>{item.name}</strong>
                            {!item.unlocked ? (
                              <>
                                <span className={styles.requirementText}>
                                  {item.requirementText}
                                  {item.progressLabel ? ` (${item.progressLabel})` : ''}
                                </span>
                                {item.category !== 'shop' ? (
                                  <div className={styles.cardProgressTrack} aria-hidden="true">
                                    <div
                                      className={styles.cardProgressFill}
                                      style={{ width: `${item.progressPct}%` }}
                                    />
                                  </div>
                                ) : (
                                  <span className={styles.shopCtaLabel}>Ver na Lojinha →</span>
                                )}
                              </>
                            ) : isEquipped ? (
                              <span className={styles.equippedLabel}>Equipado</span>
                            ) : (
                              <span className={styles.unlockedLabel}>Disponível</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </>
        ) : (
          FRAME_CATEGORY_ORDER.map((category) => {
            const groupFrames = frames.filter((f) => f.category === category);
            const unlockedCount = groupFrames.filter((f) => f.unlocked).length;
            return (
              <section
                key={category}
                className={styles.categorySection}
                aria-labelledby={`frame-cat-${category}`}
              >
                <div className={styles.categoryHeader}>
                  <h2 id={`frame-cat-${category}`} className={styles.categoryTitle}>
                    {AVATAR_FRAME_CATEGORY_LABELS[category]}
                  </h2>
                  <span className={styles.categoryCount}>
                    {unlockedCount}/{groupFrames.length}
                  </span>
                </div>

                <div className={styles.grid}>
                  {groupFrames.map((frame) => {
                    const isEquipped = frame.id === selectedFrame.id;
                    const isLockedShop =
                      !frame.unlocked && frame.category === 'shop' && Boolean(frame.shopItemId);

                    return (
                      <button
                        key={frame.id}
                        type="button"
                        className={`${styles.vixCard} ${
                          isEquipped ? styles.vixCardActive : ''
                        } ${!frame.unlocked ? styles.vixCardLocked : ''} ${
                          isLockedShop ? styles.vixCardShopLink : ''
                        }`}
                        aria-pressed={isEquipped}
                        aria-disabled={!frame.unlocked && !isLockedShop}
                        aria-label={
                          frame.unlocked
                            ? `${frame.name}${isEquipped ? ' (equipada)' : ''}`
                            : `${frame.name} — bloqueada: ${frame.requirementText}`
                        }
                        onClick={() => void handleSelectFrame(frame)}
                      >
                        <div className={styles.thumbWrap}>
                          <div className={!frame.unlocked ? styles.lockedFrameThumb : undefined}>
                            <VixAvatarBadge
                              avatarId={selectedAvatar.id}
                              frameId={frame.id}
                              size="lg"
                              alt={frame.name}
                            />
                          </div>
                          {!frame.unlocked && (
                            <div className={styles.lockOverlay} aria-hidden="true">
                              <span className={styles.lockBadge}>
                                {isLockedShop ? <ShoppingBag size={14} /> : <Lock size={14} />}
                              </span>
                            </div>
                          )}
                          {isEquipped && frame.unlocked && (
                            <span className={styles.equippedCheck} aria-hidden="true">
                              <Check size={14} />
                            </span>
                          )}
                        </div>

                        <div className={styles.cardFooter}>
                          <strong className={styles.cardName}>{frame.name}</strong>
                          {!frame.unlocked ? (
                            <>
                              <span className={styles.requirementText}>
                                {frame.requirementText}
                                {frame.progressLabel ? ` (${frame.progressLabel})` : ''}
                              </span>
                              {frame.category === 'level' ? (
                                <div className={styles.cardProgressTrack} aria-hidden="true">
                                  <div
                                    className={styles.cardProgressFill}
                                    style={{ width: `${frame.progressPct}%` }}
                                  />
                                </div>
                              ) : (
                                <span className={styles.shopCtaLabel}>Ver na Lojinha →</span>
                              )}
                            </>
                          ) : isEquipped ? (
                            <span className={styles.equippedLabel}>Equipada</span>
                          ) : (
                            <span className={styles.unlockedLabel}>Disponível</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
