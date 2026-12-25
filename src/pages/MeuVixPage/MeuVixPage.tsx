import { useEffect, useState } from 'react';
import { Check, Lock } from 'lucide-react';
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
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { Badge, useToast } from '@/components/ui';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  VIX_CATEGORY_LABELS,
  evaluateShopVixSkins,
  evaluateVixCatalog,
  getVixAvatarById,
  type VixAvatarWithStatus,
  type VixCategory,
} from '@/domain/vix/vixCatalog';
import styles from './MeuVixPage.module.css';

const CATEGORY_ORDER: readonly VixCategory[] = ['common', 'habits', 'legendary', 'shop'];

export function MeuVixPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { selectedVixAvatarId, purchasedShopItems, updateUiPreferences } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();

  const [items, setItems] = useState<VixAvatarWithStatus[]>(() =>
    evaluateVixCatalog({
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
  );
  const [streakDays, setStreakDays] = useState(0);

  const selectedAvatar = getVixAvatarById(selectedVixAvatarId);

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
    const streakService = new StreakService(repositories.mealLogs, repositories.dailyHabits);

    async function loadVixData() {
      const [mealLogs, dailyHabits, exerciseEntries, streakSummary, waterInfo, refGoals, activePlan] =
        await Promise.all([
          repositories.mealLogs.listByUser(user!.id),
          repositories.dailyHabits.listByUser(user!.id),
          exerciseService.listAllByUser(user!.id),
          streakService.getSummary(user!.id, today),
          habitService.getWaterSuggestion(user!.id),
          habitMetricsService.getReferenceGoals(user!.id),
          nutritionService.getActivePlan(user!.id),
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
      });
      setItems([...evaluated.items, ...evaluateShopVixSkins(purchasedShopItems)]);
    }

    void loadVixData();
    return () => {
      mounted = false;
    };
  }, [purchasedShopItems, repositories, user]);

  async function handleSelectAvatar(item: VixAvatarWithStatus) {
    if (!item.unlocked) {
      showToast({
        message: `${item.name}: ${item.requirementText.toLowerCase()}.`,
        tone: 'info',
      });
      return;
    }

    if (item.id === selectedAvatar.id) return;
    await updateUiPreferences({ selectedVixAvatarId: item.id });
    showToast({
      message: `${item.name} equipado!`,
      tone: 'success',
    });
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Meu Vix"
          streakRefreshKey={streakDays}
          hideStatusPill
          onExit={() => navigate('/perfil')}
          exitLabel="Fechar Meu Vix"
        />

        <section className={styles.showcase} aria-label="VIX selecionado">
          <VixInteractiveAvatar
            avatar={selectedAvatar}
            size="lg"
            speechContext={{ userName: user?.name ?? null, streakDays }}
          />
          <div className={styles.showcaseMeta}>
            <strong className={styles.showcaseName}>{selectedAvatar.name}</strong>
            <Badge variant="brand">{VIX_CATEGORY_LABELS[selectedAvatar.category]}</Badge>
          </div>
        </section>

        {CATEGORY_ORDER.map((category) => {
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
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.vixCard} ${
                        isEquipped ? styles.vixCardActive : ''
                      } ${!item.unlocked ? styles.vixCardLocked : ''}`}
                      aria-pressed={isEquipped}
                      aria-disabled={!item.unlocked}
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
                              <Lock size={15} />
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
                          <span className={styles.requirementText}>
                            {item.requirementText}
                            {item.progressLabel ? ` (${item.progressLabel})` : ''}
                          </span>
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
      </div>
    </div>
  );
}
