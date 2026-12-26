import { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Database,
  Gauge,
  LogOut,
  Settings,
  SlidersHorizontal,
  Target,
  TrendingUp,
  User,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { DailyWeeklySummaryModal } from '@/components/SummaryModal/DailyWeeklySummaryModal';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { NUTRYCOIN_IMAGE_PATH } from '@/domain/shop/streakShop';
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
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 7a2 2 0 1 0-2-2c0 1.1.9 2 2 2v1.6L3.4 14.3A2 2 0 0 0 4.5 18h15a2 2 0 0 0 1.1-3.7L12 8.6" />
            </svg>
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
              <Award size={18} />
            </span>
            <strong className={styles.quickTitle}>Medalhas</strong>
            <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
          </Link>

          <Link to="/loja" className={styles.quickCard}>
            <span className={`${styles.quickIconMedia} ${styles.quickIconCoin}`} aria-hidden="true">
              <img src={NUTRYCOIN_IMAGE_PATH} alt="" />
            </span>
            <strong className={styles.quickTitle}>Lojinha</strong>
            <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
          </Link>

          <Link to="/perfil/editar" className={styles.quickCard}>
            <span className={styles.quickIconCircle} aria-hidden="true">
              <User size={18} />
            </span>
            <strong className={styles.quickTitle}>Editar Perfil</strong>
            <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
          </Link>

          <Link to="/evolucao" className={styles.quickCard}>
            <span className={styles.quickIconCircle} aria-hidden="true">
              <TrendingUp size={18} />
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
              <span className={`${styles.moreIcon} ${styles.moreIconEmerald}`} aria-hidden="true">
                <BarChart3 size={18} />
              </span>
              <strong className={styles.moreTitle}>Resumo diário</strong>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </button>

            {!isSimplifiedActive && (
              <>
                <Link to="/scores" className={styles.moreRow}>
                  <span className={`${styles.moreIcon} ${styles.moreIconEmerald}`} aria-hidden="true">
                    <Gauge size={18} />
                  </span>
                  <strong className={styles.moreTitle}>Scores</strong>
                  <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                </Link>

                <Link to="/calculadora" className={styles.moreRow}>
                  <span className={`${styles.moreIcon} ${styles.moreIconEmerald}`} aria-hidden="true">
                    <Target size={18} />
                  </span>
                  <strong className={styles.moreTitle}>Metas Nutricionais</strong>
                  <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                </Link>
              </>
            )}

            <Link to="/configuracoes" className={styles.moreRow}>
              <span className={`${styles.moreIcon} ${styles.moreIconMuted}`} aria-hidden="true">
                <Settings size={18} />
              </span>
              <strong className={styles.moreTitle}>Configurações</strong>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </Link>

            <button
              type="button"
              className={styles.moreRow}
              onClick={() => setBackupModalOpen(true)}
            >
              <span className={`${styles.moreIcon} ${styles.moreIconAmber}`} aria-hidden="true">
                <Database size={18} />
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
                  <span className={`${styles.moreIcon} ${styles.moreIconMuted}`} aria-hidden="true">
                    <SlidersHorizontal size={18} />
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
                      <span className={`${styles.moreIcon} ${styles.moreIconEmerald}`} aria-hidden="true">
                        <Gauge size={18} />
                      </span>
                      <strong className={styles.moreTitle}>Scores</strong>
                      <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
                    </Link>

                    <Link to="/calculadora" className={styles.moreRow}>
                      <span className={`${styles.moreIcon} ${styles.moreIconEmerald}`} aria-hidden="true">
                        <Target size={18} />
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
                <LogOut size={18} />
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
