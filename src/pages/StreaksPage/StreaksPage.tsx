import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BarChart3, Check, Flame, Lock, Shield, ShoppingBag, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { DailyWeeklySummaryModal } from '@/components/SummaryModal/DailyWeeklySummaryModal';
import { Button, Input, Modal, ProgressBar, useToast } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import {
  SELECTABLE_STREAK_FLAMES,
  STORE_STREAK_FLAMES,
  isStreakFlameUnlocked,
  resolveStreakFlame,
} from '@/domain/streak/streakFlame';
import {
  MAX_STREAK_GOAL_DAYS,
  MIN_STREAK_GOAL_DAYS,
  sanitizeStreakGoalDays,
  type DailyStreakSummary,
  type SelectableStreakFlameTier,
} from '@/domain/types';
import { useLocalDate } from '@/hooks/useLocalDate';
import { triggerHaptic } from '@/shared/haptics';
import styles from './StreaksPage.module.css';

const GOAL_PRESETS = [7, 14, 21, 30, 60, 90] as const;

export function StreaksPage() {
  const { user } = useAuth();
  const repositories = useRepositories();
  const today = useLocalDate();
  const { showToast } = useToast();
  const {
    selectedStreakFlameTier,
    streakGoalDays,
    streakShieldCount,
    reinforcedShieldCount,
    purchasedShopItems,
    updateUiPreferences,
  } = useUiPreferences();

  const streakService = useMemo(
    () =>
      new StreakService(
        repositories.mealLogs,
        repositories.dailyHabits,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.mealLogs, repositories.preferences],
  );

  const [summary, setSummary] = useState<DailyStreakSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalInput, setGoalInput] = useState(String(streakGoalDays));
  const [savingGoal, setSavingGoal] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const next = await streakService.getSummary(user.id, today);
      setSummary(next);
    } finally {
      setLoading(false);
    }
  }, [streakService, today, user]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const activeFlame = summary
    ? resolveStreakFlame(summary, selectedStreakFlameTier, purchasedShopItems)
    : null;
  const currentStreak = summary?.currentStreak ?? 0;
  const bestStreak = summary?.bestStreak ?? 0;
  const totalActiveDays = summary?.totalActiveDays ?? bestStreak;
  const isTodayCompleted = Boolean(summary?.isTodayCompleted);
  const effectiveRecord = Math.max(bestStreak, currentStreak);
  const goalProgress = Math.min(100, Math.round((currentStreak / Math.max(1, streakGoalDays)) * 100));

  async function handleSelectFlame(tier: SelectableStreakFlameTier) {
    if (!isStreakFlameUnlocked(tier, effectiveRecord, purchasedShopItems)) return;
    triggerHaptic('light');
    await updateUiPreferences({ selectedStreakFlameTier: tier });
    showToast({ message: 'Cor da chama atualizada.', tone: 'success' });
  }

  function handleOpenGoalModal() {
    triggerHaptic('light');
    setGoalInput(String(streakGoalDays));
    setGoalModalOpen(true);
  }

  async function handleSaveGoal(event: FormEvent) {
    event.preventDefault();
    const parsed = Number(goalInput);
    if (!Number.isFinite(parsed)) return;
    const sanitized = sanitizeStreakGoalDays(parsed);
    setSavingGoal(true);
    try {
      await updateUiPreferences({ streakGoalDays: sanitized });
      triggerHaptic('success');
      setGoalModalOpen(false);
      showToast({ message: `Meta de sequência definida para ${sanitized} dias.`, tone: 'success' });
    } finally {
      setSavingGoal(false);
    }
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Streaks" streakRefreshKey={currentStreak} />

        <section className={styles.heroCard} aria-label="Status da sequência">
          {activeFlame && (
            <div
              className={`${styles.flameHalo} ${
                activeFlame.tier === 'extinguished' ? styles.flameHaloExtinguished : ''
              }`}
            >
              <img
                src={activeFlame.imagePath}
                alt={activeFlame.label}
                className={styles.flameImg}
              />
            </div>
          )}

          <h2 className={styles.heroCount}>
            {loading
              ? 'Carregando sequência...'
              : currentStreak === 1
                ? '1 dia em sequência'
                : `${currentStreak} dias em sequência`}
          </h2>

          <span
            className={`${styles.statusPill} ${
              isTodayCompleted ? styles.statusPillActive : styles.statusPillPending
            }`}
          >
            {isTodayCompleted ? (
              <>
                <Check size={15} aria-hidden="true" />
                <span>Chama acesa hoje</span>
              </>
            ) : (
              <>
                <Flame size={15} aria-hidden="true" />
                <span>Aguardando registro de hoje</span>
              </>
            )}
          </span>

          <p className={styles.heroHint}>
            {isTodayCompleted
              ? 'Você garantiu a sua chama de hoje. Continue amanhã para expandir o recorde.'
              : 'Registre pelo menos 1 refeição ou 2 categorias de hábitos hoje para acender a sua chama.'}
          </p>

          <div className={styles.goalProgressWrap}>
            <div className={styles.goalProgressHeader}>
              <span>Meta atual</span>
              <strong>
                {currentStreak} / {streakGoalDays} dias
              </strong>
            </div>
            <ProgressBar
              value={goalProgress}
              max={100}
              tone="brand"
              label={`Progresso rumo à meta de ${streakGoalDays} dias`}
            />
          </div>
        </section>

        <section className={styles.statsGrid} aria-label="Estatísticas de sequência">
          <div className={styles.statCard}>
            <span className={styles.statLabel}>Recorde</span>
            <strong className={styles.statValue}>
              {bestStreak} {bestStreak === 1 ? 'dia' : 'dias'}
            </strong>
          </div>

          <div className={styles.statCard}>
            <span className={styles.statLabel}>Dias ativos</span>
            <strong className={styles.statValue}>
              {totalActiveDays} {totalActiveDays === 1 ? 'dia' : 'dias'}
            </strong>
          </div>

          <button
            type="button"
            className={`${styles.statCard} ${styles.goalCardButton}`}
            onClick={handleOpenGoalModal}
          >
            <span className={styles.statLabel}>Meta pessoal</span>
            <strong className={styles.statValue}>{streakGoalDays} dias</strong>
            <span className={styles.statActionHint}>
              <Target size={12} aria-hidden="true" /> Alterar meta
            </span>
          </button>
        </section>

        <section className={styles.colorsCard} aria-labelledby="flame-colors-heading">
          <div className={styles.sectionHeader}>
            <h2 id="flame-colors-heading" className={styles.sectionTitle}>
              Cores da Chama
            </h2>
            <p className={styles.sectionSubtitle}>
              Desbloqueie novas cores mantendo dias consecutivos e escolha a sua preferida.
            </p>
          </div>

          <div className={styles.flamesGrid}>
            {SELECTABLE_STREAK_FLAMES.map((item) => {
              const unlocked = isStreakFlameUnlocked(item.tier, effectiveRecord, purchasedShopItems);
              const isSelected =
                activeFlame?.tier === item.tier ||
                (selectedStreakFlameTier === item.tier && unlocked);

              return (
                <button
                  key={item.tier}
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={isSelected}
                  className={`${styles.flameTile} ${
                    isSelected ? styles.flameTileActive : ''
                  } ${!unlocked ? styles.flameTileLocked : ''}`}
                  onClick={() => void handleSelectFlame(item.tier)}
                >
                  <div className={styles.flameThumbWrap}>
                    <img
                      src={item.imagePath}
                      alt=""
                      aria-hidden="true"
                      className={styles.flameThumb}
                    />
                    {!unlocked && (
                      <span className={styles.lockBadge} aria-hidden="true">
                        <Lock size={12} />
                      </span>
                    )}
                  </div>
                  <strong className={styles.flameName}>{item.name}</strong>
                  <span className={styles.flameReq}>
                    {unlocked
                      ? isSelected
                        ? 'Em uso'
                        : 'Desbloqueada'
                      : item.requirementLabel}
                  </span>
                </button>
              );
            })}
            {STORE_STREAK_FLAMES.map((item) => {
              const unlocked = purchasedShopItems.includes(item.tier);
              const isSelected =
                unlocked &&
                (activeFlame?.tier === item.tier || selectedStreakFlameTier === item.tier);

              return (
                <button
                  key={item.tier}
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={isSelected}
                  className={`${styles.flameTile} ${
                    isSelected ? styles.flameTileActive : ''
                  } ${!unlocked ? styles.flameTileLocked : ''}`}
                  onClick={() => void handleSelectFlame(item.tier)}
                >
                  <div className={styles.flameThumbWrap}>
                    <img
                      src={item.imagePath}
                      alt=""
                      aria-hidden="true"
                      className={styles.flameThumb}
                    />
                    {!unlocked && (
                      <span className={styles.lockBadge} aria-hidden="true">
                        <Lock size={12} />
                      </span>
                    )}
                  </div>
                  <strong className={styles.flameName}>{item.name}</strong>
                  <span className={styles.flameReq}>
                    {unlocked
                      ? isSelected
                        ? 'Em uso'
                        : 'Desbloqueada'
                      : `Lojinha (${item.rarityLabel})`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.summaryCard} aria-label="Escudos de Streak">
          <div className={styles.summaryCopy}>
            <h2 className={styles.sectionTitle}>
              <Shield size={16} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px', marginRight: '6px' }} />
              Escudos de Streak ({streakShieldCount + reinforcedShieldCount})
            </h2>
            <p className={styles.sectionSubtitle}>
              {streakShieldCount > 0 || reinforcedShieldCount > 0
                ? `Padrão: ${streakShieldCount} · Reforçado: ${reinforcedShieldCount}. Protegem automaticamente dias sem registro.`
                : 'Adquira Escudos na Lojinha usando suas NutryCoins.'}
            </p>
          </div>
          <Link to="/loja" className={buttonClassName({ variant: 'secondary', size: 'sm' })}>
            <ShoppingBag size={15} aria-hidden="true" />
            <span>Abrir Lojinha</span>
          </Link>
        </section>

        <section className={styles.summaryCard} aria-label="Resumo de progresso">
          <div className={styles.summaryCopy}>
            <h2 className={styles.sectionTitle}>Resumo do dia e da semana</h2>
            <p className={styles.sectionSubtitle}>
              Veja seu balanço rápido de calorias, água, treinos e consistência.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              triggerHaptic('light');
              setSummaryOpen(true);
            }}
          >
            <BarChart3 size={16} aria-hidden="true" />
            <span>Ver resumo</span>
          </Button>
        </section>
      </div>

      {goalModalOpen && (
        <Modal
          title="Meta de sequência"
          subtitle={`Escolha um objetivo entre ${MIN_STREAK_GOAL_DAYS} e ${MAX_STREAK_GOAL_DAYS} dias`}
          size="sm"
          onClose={() => setGoalModalOpen(false)}
        >
          <form onSubmit={(e) => void handleSaveGoal(e)} className={styles.modalStack}>
            <div className={styles.presetsGrid}>
              {GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`${styles.presetBtn} ${
                    Number(goalInput) === preset ? styles.presetBtnActive : ''
                  }`}
                  onClick={() => {
                    triggerHaptic('light');
                    setGoalInput(String(preset));
                  }}
                >
                  {preset} dias
                </button>
              ))}
            </div>

            <Input
              label="Ou digite a meta personalizada"
              type="number"
              inputMode="numeric"
              enterKeyHint="done"
              min={MIN_STREAK_GOAL_DAYS}
              max={MAX_STREAK_GOAL_DAYS}
              unit="dias"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              required
            />

            <div className={styles.modalActions}>
              <Button type="button" variant="secondary" onClick={() => setGoalModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingGoal}>
                {savingGoal ? 'Salvando...' : 'Salvar meta'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {summaryOpen && (
        <DailyWeeklySummaryModal
          referenceDate={today}
          onClose={() => setSummaryOpen(false)}
        />
      )}
    </div>
  );
}
