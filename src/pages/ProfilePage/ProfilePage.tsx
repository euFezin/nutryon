import { useEffect, useState } from 'react';
import { ChevronRight, TrendingUp, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyBalance, calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import type { VixSpeechContext } from '@/domain/vix/vixSpeech';
import styles from './ProfilePage.module.css';

export function ProfilePage() {
  const { user } = useAuth();
  const { selectedVixAvatarId } = useUiPreferences();
  const repositories = useRepositories();
  const [speechContext, setSpeechContext] = useState<VixSpeechContext>({
    userName: user?.name ?? null,
  });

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
    );
    const habitService = new DailyHabitService(
      repositories.dailyHabits,
      repositories.profilePlans,
      repositories.preferences,
    );
    const nutritionService = new ProfileNutritionService(repositories.profilePlans);
    const streakService = new StreakService(repositories.mealLogs, repositories.dailyHabits);

    async function loadSpeechContext() {
      const [log, habit, waterInfo, plan, streak] = await Promise.all([
        trackerService.getDailyLog(user!.id, today),
        habitService.getByDate(user!.id, today),
        habitService.getWaterSuggestion(user!.id),
        nutritionService.getActivePlan(user!.id),
        streakService.getSummary(user!.id, today),
      ]);

      if (!mounted) return;
      const consumed = calculateDailyTotals(log.meals);
      const balance = calculateDailyBalance(consumed, plan);
      setSpeechContext({
        userName: user!.name,
        streakDays: streak.currentStreak,
        waterMl: habit?.waterMl ?? 0,
        waterGoalMl: waterInfo.ml,
        kcalRemaining: balance.remaining?.kcal ?? null,
        hasLoggedToday: consumed.kcal > 0 || (habit?.waterMl ?? 0) > 0 || (habit?.steps ?? 0) > 0,
      });
    }

    void loadSpeechContext();
    return () => {
      mounted = false;
    };
  }, [repositories, user]);

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Perfil" streakRefreshKey={speechContext.streakDays ?? 0} />

        <section className={styles.hero} aria-label="Seu mascote VIX">
          <h2 className={styles.userName}>{firstName}</h2>
          <VixInteractiveAvatar
            avatar={activeAvatar}
            size="lg"
            speechContext={speechContext}
          />
          <p className={styles.tapHint}>Toque no VIX para interagir</p>
        </section>

        <nav className={styles.cardsStack} aria-label="Atalhos do perfil">
          <Link to="/perfil/editar" className={styles.navCard}>
            <span className={styles.navIconCircle} aria-hidden="true">
              <User size={26} />
            </span>
            <span className={styles.navText}>
              <strong className={styles.navTitle}>Editar Perfil</strong>
              <span className={styles.navDesc}>
                Atualize seus dados pessoais e preferências para personalizar sua experiência no
                Nutryon.
              </span>
            </span>
            <ChevronRight size={18} className={styles.navChevron} aria-hidden="true" />
          </Link>

          <Link to="/meu-vix" className={styles.navCard}>
            <span className={styles.navVixThumb} aria-hidden="true">
              <img src={activeAvatar.imagePath} alt="" />
            </span>
            <span className={styles.navText}>
              <strong className={styles.navTitle}>Personalize seu VIX</strong>
              <span className={styles.navDesc}>
                Escolha seu mascote favorito e personalize a experiência do Nutryon com o Vix.
              </span>
            </span>
            <ChevronRight size={18} className={styles.navChevron} aria-hidden="true" />
          </Link>

          <Link to="/evolucao" className={styles.navCard}>
            <span className={styles.navIconCircle} aria-hidden="true">
              <TrendingUp size={26} />
            </span>
            <span className={styles.navText}>
              <strong className={styles.navTitle}>Evolução e Metas</strong>
              <span className={styles.navDesc}>
                Acompanhe suas métricas diárias e ajuste suas metas conforme seus objetivos.
              </span>
            </span>
            <ChevronRight size={18} className={styles.navChevron} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </div>
  );
}
