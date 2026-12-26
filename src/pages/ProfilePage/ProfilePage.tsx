import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import {
  EvolutionNavIcon,
  MedalDuotoneIcon,
  ProfileNavIcon,
  ShopStoreDuotoneIcon,
  VixHangerDuotoneIcon,
} from '@/components/icons/NutryonIcons';
import { TactileIcon } from '@/components/icons/TactileIcon';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { DailyWeeklySummaryModal } from '@/components/SummaryModal/DailyWeeklySummaryModal';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyBalance, calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import type { VixSpeechContext } from '@/domain/vix/vixSpeech';
import { AccountBackupModal } from '@/pages/SettingsPage/AccountBackupModal';
import styles from './ProfilePage.module.css';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const { selectedVixAvatarId, isSimplifiedActive } = useUiPreferences();
  const repositories = useRepositories();
  const navigate = useNavigate();
  const [speechContext, setSpeechContext] = useState<VixSpeechContext>({
    userName: user?.name ?? null,
  });
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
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
    const nutritionService = new ProfileNutritionService(repositories.profilePlans);
    const streakService = new StreakService(
      repositories.mealLogs,
      repositories.dailyHabits,
      repositories.preferences,
    );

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

  async function handleLogout() {
    await logout(() => navigate('/', { replace: true }));
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Perfil" streakRefreshKey={speechContext.streakDays ?? 0} />

        <section className={styles.hero} aria-label="Seu mascote VIX">
          <Link
            to="/meu-vix"
            className={styles.vixCustomizeBtn}
            aria-label="Personalizar VIX"
            title="Personalizar VIX"
          >
            <VixHangerDuotoneIcon size={20} />
          </Link>

          <div className={styles.vixHeroGlowWrap}>
            <VixInteractiveAvatar
              avatar={activeAvatar}
              size="lg"
              showHalo={false}
              speechContext={speechContext}
            />
          </div>
          <h2 className={styles.userName}>{firstName}</h2>
          <p className={styles.tapHint}>Toque no VIX para interagir</p>
        </section>

        <nav className={styles.quickActionsGrid} aria-label="Atalhos do perfil">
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

          <Link to="/perfil/editar" className={styles.quickCard}>
            <span className={styles.quickIconCircle} aria-hidden="true">
              <ProfileNavIcon size={20} />
            </span>
            <strong className={styles.quickTitle}>Editar Perfil</strong>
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

            <button
              type="button"
              className={styles.moreRow}
              onClick={() => setBackupModalOpen(true)}
            >
              <span className={`${styles.moreIcon} ${styles.moreIconNeutral}`} aria-hidden="true">
                <TactileIcon name="backup" size={24} />
              </span>
              <strong className={styles.moreTitle}>Backup e dados</strong>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </button>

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
        </section>
      </div>

      {summaryModalOpen && (
        <DailyWeeklySummaryModal onClose={() => setSummaryModalOpen(false)} />
      )}

      {backupModalOpen && (
        <AccountBackupModal
          title="Backup e dados"
          titleId="profile-backup-modal-title"
          onClose={() => setBackupModalOpen(false)}
        />
      )}
    </div>
  );
}
