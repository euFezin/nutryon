import { useEffect, useState } from 'react';
import {
  BarChart3,
  ChevronRight,
  Database,
  LogOut,
  Settings,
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
import { Modal } from '@/components/ui';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { NUTRYCOIN_IMAGE_PATH } from '@/domain/shop/streakShop';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyBalance, calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import type { VixSpeechContext } from '@/domain/vix/vixSpeech';
import { useNutryCoins } from '@/hooks/useNutryCoins';
import { BackupSection } from '@/pages/SettingsPage/BackupSection';
import styles from './ProfilePage.module.css';

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

export function ProfilePage() {
  const { user, logout } = useAuth();
  const { selectedVixAvatarId } = useUiPreferences();
  const repositories = useRepositories();
  const navigate = useNavigate();
  const [speechContext, setSpeechContext] = useState<VixSpeechContext>({
    userName: user?.name ?? null,
  });
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const availableCoins = useNutryCoins({
    enabled: Boolean(user),
    refreshKey: speechContext.streakDays ?? 0,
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
      repositories.aiCatalog,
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

        <section className={styles.hubSection} aria-labelledby="profile-your-nutryon">
          <h2 id="profile-your-nutryon" className={styles.hubHeading}>
            Seu Nutryon
          </h2>
          <div className={styles.nutryonDuoGrid}>
            <Link to="/meu-vix" className={styles.duoCard}>
              <span className={styles.duoMedia} aria-hidden="true">
                <img src={activeAvatar.imagePath} alt="" />
              </span>
              <span className={styles.duoText}>
                <strong className={styles.duoTitle}>Meu VIX</strong>
                <span className={styles.duoSub}>{activeAvatar.name}</span>
              </span>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </Link>

            <Link to="/loja" className={`${styles.duoCard} ${styles.duoCardCoin}`}>
              <span className={`${styles.duoMedia} ${styles.duoMediaCoin}`} aria-hidden="true">
                <img src={NUTRYCOIN_IMAGE_PATH} alt="" />
              </span>
              <span className={styles.duoText}>
                <strong className={styles.duoTitle}>Lojinha</strong>
                <span className={styles.duoSub}>
                  {availableCoins !== null
                    ? `${integerFormatter.format(availableCoins)} NutryCoins`
                    : 'Ver saldo e itens'}
                </span>
              </span>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </Link>
          </div>
        </section>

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
              <span className={styles.moreText}>
                <strong className={styles.moreTitle}>Resumo diário</strong>
                <span className={styles.moreSub}>Veja onde você mandou bem e no que focar hoje</span>
              </span>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </button>

            <Link to="/evolucao?tab=nutrition" className={styles.moreRow}>
              <span className={`${styles.moreIcon} ${styles.moreIconBlue}`} aria-hidden="true">
                <TrendingUp size={18} />
              </span>
              <span className={styles.moreText}>
                <strong className={styles.moreTitle}>Progresso / Gráficos</strong>
                <span className={styles.moreSub}>Peso corporal, nutrição e hábitos</span>
              </span>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </Link>

            <Link to="/configuracoes" className={styles.moreRow}>
              <span className={`${styles.moreIcon} ${styles.moreIconMuted}`} aria-hidden="true">
                <Settings size={18} />
              </span>
              <span className={styles.moreText}>
                <strong className={styles.moreTitle}>Configurações</strong>
                <span className={styles.moreSub}>Modo Simplificado, tema, metas e preferências</span>
              </span>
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
              <span className={styles.moreText}>
                <strong className={styles.moreTitle}>Backup e dados</strong>
                <span className={styles.moreSub}>Exportar ou restaurar dados em arquivo JSON</span>
              </span>
              <ChevronRight size={16} className={styles.navChevron} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`${styles.moreRow} ${styles.moreRowLogout}`}
              onClick={() => void handleLogout()}
            >
              <span className={`${styles.moreIcon} ${styles.moreIconDanger}`} aria-hidden="true">
                <LogOut size={18} />
              </span>
              <span className={styles.moreText}>
                <strong className={styles.moreTitleDanger}>Sair</strong>
                <span className={styles.moreSub}>Encerrar sessão atual neste navegador</span>
              </span>
              <ChevronRight size={16} className={styles.navChevronDanger} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {summaryModalOpen && (
        <DailyWeeklySummaryModal onClose={() => setSummaryModalOpen(false)} />
      )}

      {backupModalOpen && (
        <Modal
          title="Backup e dados"
          titleId="profile-backup-modal-title"
          closeLabel="Fechar"
          size="md"
          mobileMode="sheet"
          onClose={() => setBackupModalOpen(false)}
        >
          <BackupSection />
        </Modal>
      )}
    </div>
  );
}
