import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Moon, Plus, Zap } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { getExerciseCategoryLabel } from '@/domain/exercises/exerciseCalculator';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import {
  collapseMuscleGroupsToSimplified,
  expandMuscleGroupsToDetailed,
  getMuscleDisplayLabel,
} from '@/domain/exercises/muscleGroups';
import { shiftISODate } from '@/domain/tracker/dateUtils';
import type {
  ExerciseEntry,
  ExerciseIntensity,
  ISODateString,
  MuscleGroup,
  WeekdayIndex,
  WeeklyExerciseRoutine,
} from '@/domain/types';
import { ExerciseEntryCard } from './ExerciseEntryCard';
import styles from './MemoriesCard.module.css';

const WEEKDAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const INTENSITY_RANK: Readonly<Record<ExerciseIntensity, number>> = {
  light: 1,
  moderate: 2,
  vigorous: 3,
};

function parseIsoParts(isoDate: ISODateString): { year: number; month: number; day: number; dow: WeekdayIndex } {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dow = new Date(year, month - 1, day).getDay() as WeekdayIndex;
  return { year, month, day, dow };
}

function toIsoString(year: number, month: number, day: number): ISODateString {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDayHeading(date: ISODateString, today: ISODateString): string {
  const [, m, d] = date.split('-');
  if (date === today) return `Hoje · ${d}/${m}`;
  if (date === shiftISODate(today, -1)) return `Ontem · ${d}/${m}`;
  const { dow } = parseIsoParts(date);
  return `${WEEKDAY_SHORT[dow]} · ${d}/${m}`;
}

function formatCardioBadge(entry: ExerciseEntry): string | null {
  if (!entry.distanceKm || entry.distanceKm <= 0 || entry.durationMinutes <= 0) return null;
  if (entry.category === 'running' || entry.category === 'walking') {
    const paceMin = entry.durationMinutes / entry.distanceKm;
    const mins = Math.floor(paceMin);
    const secs = Math.round((paceMin - mins) * 60);
    const adjMins = secs === 60 ? mins + 1 : mins;
    const adjSecs = secs === 60 ? 0 : secs;
    return `${adjMins}:${String(adjSecs).padStart(2, '0')} min/km`;
  }
  if (entry.category === 'cycling') {
    const speed = entry.distanceKm / (entry.durationMinutes / 60);
    return `${speed.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km/h`;
  }
  return getExerciseCategoryLabel(entry.category) ? null : null;
}

type DayCellState = 'trained' | 'rest' | 'missed' | 'neutral' | 'future';

interface DaySummaryMeta {
  date: ISODateString;
  dayNumber: number;
  state: DayCellState;
  maxIntensity: ExerciseIntensity | null;
  sessionsCount: number;
  totalMinutes: number;
}

export interface MemoriesCardProps {
  entries: readonly ExerciseEntry[];
  today: ISODateString;
  selectedDate: ISODateString;
  routine: WeeklyExerciseRoutine;
  simplifiedMode: boolean;
  onSelectDate: (date: ISODateString) => void;
  onOpenNewLog: () => void;
  onStartRoutineWorkout?: (muscles: MuscleGroup[], targetDate: ISODateString, label?: string) => void;
  onOpenRoutine?: () => void;
  onEditEntry: (entry: ExerciseEntry) => void;
  onDeleteEntry: (entry: ExerciseEntry) => void;
}

export function MemoriesCard({
  entries,
  today,
  selectedDate,
  routine,
  simplifiedMode,
  onSelectDate,
  onOpenNewLog,
  onStartRoutineWorkout,
  onOpenRoutine,
  onEditEntry,
  onDeleteEntry,
}: MemoriesCardProps) {
  const [monthlyOpen, setMonthlyOpen] = useState(false);
  const todayParts = parseIsoParts(today);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>({
    year: todayParts.year,
    month: todayParts.month,
  });

  const entriesByDate = useMemo(() => {
    const map = new Map<ISODateString, ExerciseEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.date);
      if (list) list.push(entry);
      else map.set(entry.date, [entry]);
    }
    return map;
  }, [entries]);

  const buildDayMeta = (date: ISODateString): DaySummaryMeta => {
    const { day, dow } = parseIsoParts(date);
    const dayEntries = entriesByDate.get(date) ?? [];
    if (date > today) {
      return {
        date,
        dayNumber: day,
        state: 'future',
        maxIntensity: null,
        sessionsCount: 0,
        totalMinutes: 0,
      };
    }

    if (dayEntries.length > 0) {
      let topIntensity: ExerciseIntensity = dayEntries[0].intensity;
      let totalMinutes = 0;
      for (const item of dayEntries) {
        totalMinutes += item.durationMinutes;
        if (INTENSITY_RANK[item.intensity] > INTENSITY_RANK[topIntensity]) {
          topIntensity = item.intensity;
        }
      }
      return {
        date,
        dayNumber: day,
        state: 'trained',
        maxIntensity: topIntensity,
        sessionsCount: dayEntries.length,
        totalMinutes,
      };
    }

    const plan = routine[dow];
    if (plan?.kind === 'rest') {
      return {
        date,
        dayNumber: day,
        state: 'rest',
        maxIntensity: null,
        sessionsCount: 0,
        totalMinutes: 0,
      };
    }

    if (plan?.kind === 'workout' && date < today) {
      return {
        date,
        dayNumber: day,
        state: 'missed',
        maxIntensity: null,
        sessionsCount: 0,
        totalMinutes: 0,
      };
    }

    return {
      date,
      dayNumber: day,
      state: 'neutral',
      maxIntensity: null,
      sessionsCount: 0,
      totalMinutes: 0,
    };
  };

  // Grade compacta de 14 dias: semana anterior (Dom..Sáb) + semana atual (Dom..Sáb)
  const fourteenDays = useMemo(() => {
    const currentWeekStart = shiftISODate(today, -todayParts.dow);
    const twoWeeksStart = shiftISODate(currentWeekStart, -7);
    return Array.from({ length: 14 }, (_, idx) => {
      const iso = shiftISODate(twoWeeksStart, idx);
      return buildDayMeta(iso);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, todayParts.dow, entriesByDate, routine]);

  const monthCells = useMemo(() => {
    const firstIso = toIsoString(monthCursor.year, monthCursor.month, 1);
    const { dow: firstDow } = parseIsoParts(firstIso);
    const daysInMonth = new Date(monthCursor.year, monthCursor.month, 0).getDate();
    const cells: Array<DaySummaryMeta | null> = [];
    for (let i = 0; i < firstDow; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(buildDayMeta(toIsoString(monthCursor.year, monthCursor.month, day)));
    }
    return cells;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthCursor, entriesByDate, routine, today]);

  const monthTitle = useMemo(() => {
    const formatted = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(monthCursor.year, monthCursor.month - 1, 1));
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, [monthCursor]);

  const isCurrentOrFutureMonth =
    monthCursor.year > todayParts.year ||
    (monthCursor.year === todayParts.year && monthCursor.month >= todayParts.month);

  function shiftMonth(delta: number) {
    setMonthCursor((prev) => {
      const dt = new Date(prev.year, prev.month - 1 + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() + 1 };
    });
  }

  const selectedDayEntries = entriesByDate.get(selectedDate) ?? [];
  const selectedTotalMin = selectedDayEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
  const selectedTotalKcal = selectedDayEntries.reduce((sum, e) => sum + (e.estimatedKcal ?? 0), 0);
  const selectedPlan = routine[parseIsoParts(selectedDate).dow];

  const routineWorkoutOptions = useMemo(() => {
    const orderedDays: WeekdayIndex[] = [1, 2, 3, 4, 5, 6, 0];
    const items: Array<{
      day: WeekdayIndex;
      shortDay: string;
      label?: string;
      muscles: MuscleGroup[];
    }> = [];
    for (const day of orderedDays) {
      const plan = routine[day];
      if (plan?.kind === 'workout' && plan.muscles.length > 0) {
        const resolved = simplifiedMode
          ? collapseMuscleGroupsToSimplified(plan.muscles)
          : expandMuscleGroupsToDetailed(plan.muscles);
        items.push({
          day,
          shortDay: WEEKDAY_SHORT[day],
          label: plan.label,
          muscles: resolved,
        });
      }
    }
    return items;
  }, [routine, simplifiedMode]);

  const selectedDayMuscles = useMemo(() => {
    if (selectedPlan?.kind !== 'workout') return [];
    return simplifiedMode
      ? collapseMuscleGroupsToSimplified(selectedPlan.muscles)
      : expandMuscleGroupsToDetailed(selectedPlan.muscles);
  }, [selectedPlan, simplifiedMode]);

  const renderCellClass = (cell: DaySummaryMeta, isSelected: boolean): string => {
    const classes = [styles.dayCell];
    if (cell.state === 'future') classes.push(styles.dayCellFuture);
    if (cell.state === 'trained') {
      if (simplifiedMode) {
        classes.push(styles.dayCellSimpleTrained);
      } else if (cell.maxIntensity === 'vigorous') {
        classes.push(styles.dayCellVigorous);
      } else if (cell.maxIntensity === 'moderate') {
        classes.push(styles.dayCellModerate);
      } else {
        classes.push(styles.dayCellLight);
      }
    } else if (cell.state === 'rest') {
      classes.push(styles.dayCellRest);
    } else if (cell.state === 'missed') {
      classes.push(styles.dayCellMissed);
    }
    if (isSelected) {
      classes.push(styles.dayCellSelected);
    }
    return classes.join(' ');
  };

  return (
    <section className={styles.card} aria-label="Memórias de treinos">
      <div className={styles.headerRow}>
        <div className={styles.titleCluster}>
          <span className={styles.headerIcon} aria-hidden="true">
            <CalendarDays size={15} />
          </span>
          <h2 className={styles.title}>Memórias</h2>
        </div>

        <button
          type="button"
          className={styles.viewAllBtn}
          onClick={() => {
            const parts = parseIsoParts(selectedDate);
            setMonthCursor({ year: parts.year, month: parts.month });
            setMonthlyOpen(true);
          }}
        >
          Ver tudo
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>

      {onStartRoutineWorkout && (
        <div className={styles.routineShortcutCard} aria-label="Registrar treino da rotina">
          {selectedPlan?.kind === 'workout' && selectedDayMuscles.length > 0 ? (
            <button
              type="button"
              className={styles.routineShortcutBtn}
              onClick={() =>
                onStartRoutineWorkout(selectedDayMuscles, selectedDate, selectedPlan.label)
              }
            >
              <span className={styles.routineShortcutIcon} aria-hidden="true">
                <Zap size={15} />
              </span>
              <span className={styles.routineShortcutText}>
                <strong>Registrar treino da rotina</strong>
                <span>
                  {selectedPlan.label?.trim()
                    ? `${selectedPlan.label.trim()} · ${selectedDayMuscles
                        .slice(0, 2)
                        .map((m) => getMuscleDisplayLabel(m, simplifiedMode))
                        .join(', ')}${selectedDayMuscles.length > 2 ? ` +${selectedDayMuscles.length - 2}` : ''}`
                    : selectedDayMuscles
                        .slice(0, 3)
                        .map((m) => getMuscleDisplayLabel(m, simplifiedMode))
                        .join(', ')}
                </span>
              </span>
              <ChevronRight size={16} className={styles.routineShortcutArrow} aria-hidden="true" />
            </button>
          ) : routineWorkoutOptions.length > 0 ? (
            <div className={styles.routineShortcutFallback}>
              <div className={styles.routineShortcutHeader}>
                <Zap size={14} className={styles.routineShortcutAccent} aria-hidden="true" />
                <strong>Registrar treino da rotina</strong>
              </div>
              <div className={styles.routineDayPillsRow}>
                {routineWorkoutOptions.map((item) => (
                  <button
                    key={item.day}
                    type="button"
                    className={styles.routineDayPill}
                    onClick={() => onStartRoutineWorkout(item.muscles, selectedDate, item.label)}
                  >
                    {item.shortDay}
                    {item.label?.trim() ? ` · ${item.label.trim()}` : ''}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            onOpenRoutine && (
              <button
                type="button"
                className={styles.routineShortcutBtn}
                onClick={onOpenRoutine}
              >
                <span className={styles.routineShortcutIcon} aria-hidden="true">
                  <Zap size={15} />
                </span>
                <span className={styles.routineShortcutText}>
                  <strong>Registrar treino da rotina</strong>
                  <span>Definir seus dias de treino</span>
                </span>
                <ChevronRight size={16} className={styles.routineShortcutArrow} aria-hidden="true" />
              </button>
            )
          )}
        </div>
      )}

      <div className={styles.weekdayHeader} aria-hidden="true">
        {WEEKDAY_LETTERS.map((letter, idx) => (
          <span key={idx} className={styles.weekdayLetter}>
            {letter}
          </span>
        ))}
      </div>

      <div className={styles.grid14} role="grid" aria-label="Últimos 14 dias de treino">
        {fourteenDays.map((cell) => {
          const isSelected = cell.date === selectedDate;
          return (
            <button
              key={cell.date}
              type="button"
              disabled={cell.state === 'future'}
              aria-pressed={isSelected}
              aria-label={`${cell.date}${
                cell.state === 'trained'
                  ? `, ${cell.sessionsCount} treino(s)`
                  : cell.state === 'rest'
                    ? ', descanso programado'
                    : ''
              }`}
              className={renderCellClass(cell, isSelected)}
              onClick={() => onSelectDate(cell.date)}
            >
              <span className={styles.cellNum}>{cell.dayNumber}</span>
              <span className={styles.cellMarker} aria-hidden="true">
                {cell.state === 'trained' ? (
                  <span className={styles.dotTrained} />
                ) : cell.state === 'rest' ? (
                  <Moon size={10} />
                ) : cell.state === 'missed' && !simplifiedMode ? (
                  <span className={styles.dotMissed} />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {!simplifiedMode && (
        <div className={styles.legendRow} aria-hidden="true">
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchLight}`} /> Leve
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchModerate}`} /> Moderada
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchVigorous}`} /> Intensa
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.swatchRest}`} /> Descanso
          </span>
        </div>
      )}

      <div className={styles.dayDetailPanel}>
        <div className={styles.dayDetailHeader}>
          <h3 className={styles.dayDetailTitle}>{formatDayHeading(selectedDate, today)}</h3>
          {selectedDayEntries.length > 0 && (
            <span className={styles.dayDetailSub}>
              {formatExerciseDuration(selectedTotalMin)}
              {selectedTotalKcal > 0
                ? ` · ~${selectedTotalKcal.toLocaleString('pt-BR')} kcal`
                : ''}
            </span>
          )}
        </div>

        {selectedDayEntries.length === 0 ? (
          <div className={styles.dayEmpty}>
            <span className={styles.dayEmptyIcon} aria-hidden="true">
              {selectedPlan?.kind === 'rest' ? <Moon size={17} /> : <Dumbbell size={17} />}
            </span>
            <p className={styles.dayEmptyText}>
              {selectedPlan?.kind === 'rest'
                ? 'Dia de descanso programado.'
                : 'Nenhum treino registrado neste dia.'}
            </p>
            <Button type="button" size="sm" variant="secondary" onClick={onOpenNewLog}>
              <Plus size={14} aria-hidden="true" />
              Registrar nesta data
            </Button>
          </div>
        ) : (
          <div className={styles.entriesStack}>
            {selectedDayEntries.map((entry) => (
              <ExerciseEntryCard
                key={entry.id}
                entry={entry}
                performanceBadge={formatCardioBadge(entry)}
                onEdit={onEditEntry}
                onDelete={onDeleteEntry}
              />
            ))}
          </div>
        )}
      </div>

      {monthlyOpen && (
        <Modal
          title="Memórias do mês"
          titleId="memories-monthly-modal-title"
          closeLabel="Fechar calendário mensal"
          size="md"
          mobileMode="sheet"
          onClose={() => setMonthlyOpen(false)}
        >
          <div className={styles.monthModalBody}>
            <div className={styles.monthNavRow}>
              <button
                type="button"
                className={styles.monthArrowBtn}
                aria-label="Mês anterior"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <strong className={styles.monthTitle}>{monthTitle}</strong>
              <button
                type="button"
                className={styles.monthArrowBtn}
                aria-label="Próximo mês"
                disabled={isCurrentOrFutureMonth}
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.weekdayHeader} aria-hidden="true">
              {WEEKDAY_LETTERS.map((letter, idx) => (
                <span key={idx} className={styles.weekdayLetter}>
                  {letter}
                </span>
              ))}
            </div>

            <div className={styles.monthGrid}>
              {monthCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className={styles.emptyMonthSlot} aria-hidden="true" />;
                }
                const isSelected = cell.date === selectedDate;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={cell.state === 'future'}
                    className={renderCellClass(cell, isSelected)}
                    onClick={() => {
                      onSelectDate(cell.date);
                      setMonthlyOpen(false);
                    }}
                  >
                    <span className={styles.cellNum}>{cell.dayNumber}</span>
                    <span className={styles.cellMarker} aria-hidden="true">
                      {cell.state === 'trained' ? (
                        <span className={styles.dotTrained} />
                      ) : cell.state === 'rest' ? (
                        <Moon size={10} />
                      ) : cell.state === 'missed' && !simplifiedMode ? (
                        <span className={styles.dotMissed} />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
