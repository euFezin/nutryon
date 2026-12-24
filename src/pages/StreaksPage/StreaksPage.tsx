import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  Shield,
  ShoppingBag,
  Target,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Button, Input, Modal, useToast } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import {
  SELECTABLE_STREAK_FLAMES,
  STORE_STREAK_FLAMES,
  isStreakFlameUnlocked,
  resolveStreakFlame,
  type StreakFlameTier,
} from '@/domain/streak/streakFlame';
import {
  MAX_STREAK_GOAL_DAYS,
  MIN_STREAK_GOAL_DAYS,
  sanitizeStreakGoalDays,
  type DailyStreakSummary,
  type ISODateString,
  type SelectableStreakFlameTier,
} from '@/domain/types';
import { useLocalDate } from '@/hooks/useLocalDate';
import { triggerHaptic } from '@/shared/haptics';
import styles from './StreaksPage.module.css';

const GOAL_PRESETS = [7, 14, 21, 30, 60, 90] as const;
const WEEKDAY_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const FLAME_THEME_COLORS: Readonly<Record<StreakFlameTier, { glowRgb: string; accent: string }>> = {
  normal: { glowRgb: '249, 115, 22', accent: '#fb923c' },
  blue: { glowRgb: '56, 189, 248', accent: '#38bdf8' },
  green: { glowRgb: '52, 211, 153', accent: '#34d399' },
  purple: { glowRgb: '167, 139, 250', accent: '#a78bfa' },
  red: { glowRgb: '248, 113, 113', accent: '#f87171' },
  pink: { glowRgb: '244, 114, 182', accent: '#f472b6' },
  flame_cosmic: { glowRgb: '192, 132, 252', accent: '#c084fc' },
  flame_obsidian: { glowRgb: '129, 140, 248', accent: '#818cf8' },
  flame_silver: { glowRgb: '203, 213, 225', accent: '#cbd5e1' },
  flame_egg: { glowRgb: '251, 191, 36', accent: '#fbbf24' },
  extinguished: { glowRgb: '148, 163, 184', accent: '#94a3b8' },
};

interface CalendarCell {
  isoDate: ISODateString;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  active: boolean;
  connectPrev: boolean;
  connectNext: boolean;
}

function formatISODate(year: number, monthZeroBased: number, day: number): ISODateString {
  const d = new Date(year, monthZeroBased, day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}` as ISODateString;
}

function buildMonthGrid(
  year: number,
  monthZeroBased: number,
  today: ISODateString,
  activeSet: ReadonlySet<string>,
): CalendarCell[] {
  const firstOfMonth = new Date(year, monthZeroBased, 1);
  // 0 = Mon .. 6 = Sun
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const baseCells: Array<Omit<CalendarCell, 'connectPrev' | 'connectNext'>> = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const dayOffset = 1 - startOffset + i;
    const cellDate = new Date(year, monthZeroBased, dayOffset);
    const isoDate = formatISODate(
      cellDate.getFullYear(),
      cellDate.getMonth(),
      cellDate.getDate(),
    );
    baseCells.push({
      isoDate,
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthZeroBased,
      isToday: isoDate === today,
      active: activeSet.has(isoDate),
    });
  }

  return baseCells.map((cell, index) => {
    const colIndex = index % 7;
    const connectPrev = cell.active && colIndex > 0 && Boolean(baseCells[index - 1]?.active);
    const connectNext = cell.active && colIndex < 6 && Boolean(baseCells[index + 1]?.active);
    return {
      ...cell,
      connectPrev,
      connectNext,
    };
  });
}

export function StreaksPage() {
  const navigate = useNavigate();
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

  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = today.split('-').map(Number);
    return [y, (m || 1) - 1];
  }, [today]);

  const [summary, setSummary] = useState<DailyStreakSummary | null>(null);
  const [activeDates, setActiveDates] = useState<ISODateString[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalInput, setGoalInput] = useState(String(streakGoalDays));
  const [savingGoal, setSavingGoal] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const result = await streakService.getSummaryWithRecordsAndBaseline(user.id, today);
      setSummary(result.summary);
      setActiveDates(result.activeDates);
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

  const activeSet = useMemo(() => new Set<string>(activeDates), [activeDates]);
  const calendarCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, today, activeSet),
    [activeSet, today, viewMonth, viewYear],
  );
  const isAtCurrentMonth = viewYear === todayYear && viewMonth === todayMonth;

  const flameTheme =
    FLAME_THEME_COLORS[activeFlame?.tier ?? 'normal'] ?? FLAME_THEME_COLORS.normal;
  const calendarFlame =
    summary && activeFlame?.tier === 'extinguished' && currentStreak > 0
      ? resolveStreakFlame(
          { ...summary, isTodayCompleted: true },
          selectedStreakFlameTier,
          purchasedShopItems,
        )
      : activeFlame;
  const calendarTheme =
    calendarFlame && calendarFlame.tier !== 'extinguished'
      ? (FLAME_THEME_COLORS[calendarFlame.tier] ?? FLAME_THEME_COLORS.normal)
      : FLAME_THEME_COLORS.normal;
  const wrapperStyle = {
    '--streak-glow-rgb': flameTheme.glowRgb,
    '--streak-accent': flameTheme.accent,
    '--calendar-streak-rgb': calendarTheme.glowRgb,
    '--calendar-streak-accent': calendarTheme.accent,
  } as CSSProperties;

  function handleShiftMonth(delta: number) {
    triggerHaptic('light');
    const next = new Date(viewYear, viewMonth + delta, 1);
    const nextY = next.getFullYear();
    const nextM = next.getMonth();
    if (nextY > todayYear || (nextY === todayYear && nextM > todayMonth)) {
      return;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
  }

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
    <div className="container" style={wrapperStyle}>
      <div className={styles.ambientTopGlow} aria-hidden="true" />
      <div className={styles.wrapper}>

        <div className={styles.headerLayer}>
          <div className={styles.topHeaderBar}>
            <h1 className={styles.pageTitle}>Streaks</h1>
            <button
              type="button"
              className={styles.circleExitBtn}
              aria-label="Fechar Streaks"
              onClick={() => navigate(-1)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <section className={styles.heroStage} aria-label="Status da sequência">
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

          <div className={styles.heroCountBadge}>
            {loading ? '—' : currentStreak}
          </div>

          <h2 className={styles.heroCount}>
            {loading
              ? 'Carregando sequência...'
              : currentStreak === 1
                ? 'dia em sequência'
                : 'dias em sequência'}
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

          {!isTodayCompleted && (
            <p className={styles.heroHint}>
              Registre 1 refeição ou 2 hábitos hoje para manter sua chama acesa.
            </p>
          )}

          <section className={styles.laurelStatsRow} aria-label="Estatísticas de sequência">
            <div className={styles.laurelStat}>
              <span className={styles.statLabel}>Recorde</span>
              <div className={styles.laurelValueWrap}>
                <Award size={15} aria-hidden="true" className={styles.laurelIcon} />
                <strong className={styles.statValue}>
                  {bestStreak} {bestStreak === 1 ? 'dia' : 'dias'}
                </strong>
              </div>
            </div>

            <span className={styles.statDivider} aria-hidden="true" />

            <div className={styles.laurelStat}>
              <span className={styles.statLabel}>Dias ativos</span>
              <div className={styles.laurelValueWrap}>
                <strong className={styles.statValue}>
                  {totalActiveDays} {totalActiveDays === 1 ? 'dia' : 'dias'}
                </strong>
              </div>
            </div>

            <span className={styles.statDivider} aria-hidden="true" />

            <button
              type="button"
              className={`${styles.laurelStat} ${styles.goalCardButton}`}
              onClick={handleOpenGoalModal}
            >
              <span className={styles.statLabel}>Meta pessoal</span>
              <div className={styles.laurelValueWrap}>
                <Target size={14} aria-hidden="true" className={styles.goalIcon} />
                <strong className={styles.statValue}>{streakGoalDays} dias</strong>
              </div>
            </button>
          </section>


        </section>

        <section className={styles.calendarSection} aria-label="Calendário de consistência">
          <div className={styles.calendarMonthHeader}>
            <h2 className={styles.calendarMonthTitle}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h2>
            <div className={styles.calendarNavGroup}>
              <button
                type="button"
                className={styles.calendarNavBtn}
                aria-label="Mês anterior"
                onClick={() => handleShiftMonth(-1)}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.calendarNavBtn}
                aria-label="Próximo mês"
                disabled={isAtCurrentMonth}
                onClick={() => handleShiftMonth(1)}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={styles.calendarCard}>
            <div className={styles.weekdaysRow} aria-hidden="true">
              {WEEKDAY_HEADERS.map((wd) => (
                <span key={wd} className={styles.weekdayLabel}>
                  {wd}
                </span>
              ))}
            </div>

            <div className={styles.calendarGrid} role="grid" aria-label={`${MONTH_NAMES[viewMonth]} ${viewYear}`}>
              {calendarCells.map((cell) => {
                const streakRunState =
                  cell.connectPrev && cell.connectNext
                    ? 'middle'
                    : cell.connectNext
                      ? 'start'
                      : cell.connectPrev
                        ? 'end'
                        : undefined;
                return (
                  <div
                    key={cell.isoDate}
                    role="gridcell"
                    aria-label={`${cell.isoDate}${cell.active ? ' ativo' : ''}`}
                    data-streak-run={streakRunState}
                    className={`${styles.calendarSlot} ${
                      cell.connectPrev ? styles.calendarSlotConnectPrev : ''
                    } ${cell.connectNext ? styles.calendarSlotConnectNext : ''} ${
                      !cell.inCurrentMonth ? styles.calendarCellOutside : ''
                    }`}
                  >
                    <div
                      className={`${styles.calendarCell} ${
                        cell.active ? styles.calendarCellActive : ''
                      } ${cell.isToday ? styles.calendarCellToday : ''}`}
                    >
                      {cell.active ? (
                        <span className={styles.activeCheckCircle} aria-hidden="true">
                          <Check size={14} strokeWidth={3} />
                        </span>
                      ) : (
                        <span className={styles.dayNumber}>{cell.dayNumber}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className={styles.detailsDropdownWrap}>
          <button
            type="button"
            className={styles.detailsDropdownTrigger}
            aria-expanded={detailsOpen}
            aria-controls="streak-details-drawer"
            onClick={() => {
              triggerHaptic('light');
              setDetailsOpen((prev) => !prev);
            }}
          >
            <span>Ver detalhes</span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`${styles.detailsChevron} ${detailsOpen ? styles.detailsChevronOpen : ''}`}
            />
          </button>
        </div>

        {detailsOpen && (
          <div id="streak-details-drawer" className={styles.detailsDrawer}>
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
                  const unlocked = isStreakFlameUnlocked(
                    item.tier,
                    effectiveRecord,
                    purchasedShopItems,
                  );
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

            <section className={styles.shieldsCard} aria-label="Escudos de Streak">
              <div className={styles.shieldsCopy}>
                <h2 className={styles.sectionTitle}>
                  <Shield
                    size={16}
                    aria-hidden="true"
                    style={{ display: 'inline', verticalAlign: '-2px', marginRight: '6px' }}
                  />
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
          </div>
        )}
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
    </div>
  );
}
