import { diffISODays, isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DailySecondaryActivity,
  DailyStreakSummary,
  DayStreakCriteria,
  HistoricalStreakBaseline,
  ISODateString,
  SecondaryActivityCategory,
} from '@/domain/types';

export const MIN_SECONDARY_CATEGORIES_FOR_STREAK = 2;

const CANONICAL_SECONDARY_CATEGORIES: readonly SecondaryActivityCategory[] = [
  'water',
  'sleep',
  'steps',
  'exercise',
];

const VALID_SECONDARY_CATEGORY_SET = new Set<SecondaryActivityCategory>(
  CANONICAL_SECONDARY_CATEGORIES,
);

export interface EvaluateDayStreakInput {
  mealLog?: DailyMealLog | null;
  habitRecord?: DailyHabitRecord | null;
  extraCategories?: readonly SecondaryActivityCategory[];
}

export interface CalculateDailyStreakInput {
  mealLogs: readonly DailyMealLog[];
  habitRecords: readonly DailyHabitRecord[];
  extraSecondaryActivities?: readonly DailySecondaryActivity[];
  protectedDates?: readonly ISODateString[];
  today: ISODateString;
}

export interface DailyStreakComputationResult {
  summary: DailyStreakSummary;
  baseline: HistoricalStreakBaseline;
}

interface MutableDayAccumulator {
  meal: boolean;
  protectedDay: boolean;
  secondary: Set<SecondaryActivityCategory>;
}

/**
 * Critério 1 — Registro alimentar:
 * verdadeiro apenas quando existe pelo menos um alimento efetivamente adicionado
 * em qualquer refeição do dia (padrão ou personalizada).
 */
export function hasValidMealActivity(log: DailyMealLog | null | undefined): boolean {
  if (!log || !Array.isArray(log.meals)) return false;
  return log.meals.some((meal) => Array.isArray(meal.items) && meal.items.length > 0);
}

/**
 * Extrai, de forma deduplicada e determinística, as categorias secundárias
 * com registros válidos na data (água > 0, sono > 0, passos > 0 e categorias futuras).
 */
export function getValidSecondaryCategories(
  habit: DailyHabitRecord | null | undefined,
  extraCategories?: readonly SecondaryActivityCategory[],
): SecondaryActivityCategory[] {
  const categories = new Set<SecondaryActivityCategory>();

  if (habit) {
    if (Number.isFinite(habit.waterMl) && habit.waterMl > 0) {
      categories.add('water');
    }
    if (habit.sleepHours !== null && Number.isFinite(habit.sleepHours) && habit.sleepHours > 0) {
      categories.add('sleep');
    }
    if (Number.isFinite(habit.steps) && habit.steps > 0) {
      categories.add('steps');
    }
  }

  if (extraCategories) {
    for (const category of extraCategories) {
      if (VALID_SECONDARY_CATEGORY_SET.has(category)) {
        categories.add(category);
      }
    }
  }

  return CANONICAL_SECONDARY_CATEGORIES.filter((category) => categories.has(category));
}

/**
 * Avalia os critérios de ativação para uma única data:
 * - Critério 1: pelo menos 1 alimento registrado em qualquer refeição.
 * - Critério 2: registros válidos em pelo menos 2 categorias secundárias distintas.
 * - Regra principal (OU): meal || secondaryMet.
 */
export function evaluateDayStreakCriteria(input: EvaluateDayStreakInput): DayStreakCriteria {
  const meal = hasValidMealActivity(input.mealLog);
  const secondaryCategories = getValidSecondaryCategories(input.habitRecord, input.extraCategories);
  const secondaryMet = secondaryCategories.length >= MIN_SECONDARY_CATEGORIES_FOR_STREAK;

  return {
    meal,
    secondaryCategories,
    secondaryMet,
    isValidDay: meal || secondaryMet,
  };
}

function getOrCreateDay(
  map: Map<ISODateString, MutableDayAccumulator>,
  date: ISODateString,
): MutableDayAccumulator {
  let entry = map.get(date);
  if (!entry) {
    entry = { meal: false, protectedDay: false, secondary: new Set<SecondaryActivityCategory>() };
    map.set(date, entry);
  }
  return entry;
}

function collectValidActivityByDate(
  input: CalculateDailyStreakInput,
): Map<ISODateString, MutableDayAccumulator> {
  const byDate = new Map<ISODateString, MutableDayAccumulator>();
  const { today } = input;

  for (const log of input.mealLogs) {
    if (!isValidISODate(log.date) || log.date > today) continue;
    if (!hasValidMealActivity(log)) continue;
    getOrCreateDay(byDate, log.date).meal = true;
  }

  for (const habit of input.habitRecords) {
    if (!isValidISODate(habit.date) || habit.date > today) continue;
    const validCategories = getValidSecondaryCategories(habit);
    if (validCategories.length === 0) continue;
    const day = getOrCreateDay(byDate, habit.date);
    for (const category of validCategories) {
      day.secondary.add(category);
    }
  }

  if (input.extraSecondaryActivities) {
    for (const activity of input.extraSecondaryActivities) {
      if (!isValidISODate(activity.date) || activity.date > today) continue;
      if (!VALID_SECONDARY_CATEGORY_SET.has(activity.category)) continue;
      getOrCreateDay(byDate, activity.date).secondary.add(activity.category);
    }
  }

  if (input.protectedDates) {
    for (const protectedDate of input.protectedDates) {
      if (!isValidISODate(protectedDate) || protectedDate >= today) continue;
      getOrCreateDay(byDate, protectedDate).protectedDay = true;
    }
  }

  return byDate;
}

function buildBaselineFromPastValidDates(
  pastValidDatesSorted: readonly ISODateString[],
  today: ISODateString,
): HistoricalStreakBaseline {
  if (pastValidDatesSorted.length === 0) {
    return {
      evaluatedDate: today,
      streakEndingYesterday: 0,
      bestBeforeToday: 0,
      lastCompletedBeforeToday: null,
      totalActiveDaysBeforeToday: 0,
      recent6DaysActiveMask: 0,
    };
  }

  let bestBeforeToday = 1;
  let currentRun = 1;
  let recent6DaysActiveMask = 0;

  const firstOffset = diffISODays(pastValidDatesSorted[0], today);
  if (firstOffset >= 1 && firstOffset <= 6) {
    recent6DaysActiveMask |= 1 << (firstOffset - 1);
  }

  for (let i = 1; i < pastValidDatesSorted.length; i += 1) {
    const prev = pastValidDatesSorted[i - 1];
    const curr = pastValidDatesSorted[i];
    const offset = diffISODays(curr, today);
    if (offset >= 1 && offset <= 6) {
      recent6DaysActiveMask |= 1 << (offset - 1);
    }
    if (diffISODays(prev, curr) === 1) {
      currentRun += 1;
      if (currentRun > bestBeforeToday) {
        bestBeforeToday = currentRun;
      }
    } else {
      currentRun = 1;
    }
  }

  const lastCompletedBeforeToday = pastValidDatesSorted[pastValidDatesSorted.length - 1];
  const yesterday = shiftISODate(today, -1);

  // Como a lista está ordenada em ordem crescente e não contém datas >= today,
  // `currentRun` no final do laço corresponde exatamente à sequência encerrada
  // na última data válida < today.
  const streakEndingYesterday = lastCompletedBeforeToday === yesterday ? currentRun : 0;

  return {
    evaluatedDate: today,
    streakEndingYesterday,
    bestBeforeToday,
    lastCompletedBeforeToday,
    totalActiveDaysBeforeToday: pastValidDatesSorted.length,
    recent6DaysActiveMask,
  };
}

/**
 * Compõe o resumo final de streak em O(1) combinando a base histórica (< today)
 * com os critérios atuais do dia de hoje.
 *
 * Regras preservadas matematicamente:
 * - Se hoje está completo: `currentStreak = streakEndingYesterday + 1`.
 * - Se hoje ainda não está completo: preserva `streakEndingYesterday` até o
 *   encerramento do dia atual (sem perda prematura); se ontem também não foi
 *   cumprido, `streakEndingYesterday === 0` e a sequência está interrompida.
 * - `bestStreak = Math.max(bestBeforeToday, currentStreak)`.
 */
export function composeDailyStreakSummary(
  baseline: HistoricalStreakBaseline,
  todayCriteria: DayStreakCriteria,
): DailyStreakSummary {
  const isTodayCompleted = todayCriteria.isValidDay;
  const currentStreak = isTodayCompleted
    ? baseline.streakEndingYesterday + 1
    : baseline.streakEndingYesterday;
  const bestStreak = Math.max(baseline.bestBeforeToday, currentStreak);
  const lastCompletedDate = isTodayCompleted
    ? baseline.evaluatedDate
    : baseline.lastCompletedBeforeToday;
  const totalActiveDays =
    (baseline.totalActiveDaysBeforeToday ?? 0) + (isTodayCompleted ? 1 : 0);

  const mask = baseline.recent6DaysActiveMask ?? 0;
  const recent7Days = Array.from({ length: 7 }, (_, index) => {
    const daysAgo = 6 - index;
    const date = shiftISODate(baseline.evaluatedDate, -daysAgo);
    const active =
      daysAgo === 0
        ? isTodayCompleted
        : Boolean((mask & (1 << (daysAgo - 1))) !== 0);
    return { date, active };
  });

  return {
    currentStreak,
    bestStreak,
    totalActiveDays,
    recent7Days,
    isTodayCompleted,
    todayCriteria,
    lastCompletedDate,
    evaluatedDate: baseline.evaluatedDate,
  };
}

/**
 * Calcula simultaneamente a base histórica (< today) e o resumo consolidado
 * de sequência diária em uma única passagem linear O(N).
 * Datas inválidas ou futuras (> today) são estritamente ignoradas.
 */
export function calculateDailyStreakWithBaseline(
  input: CalculateDailyStreakInput,
): DailyStreakComputationResult {
  if (!isValidISODate(input.today)) {
    throw new Error('Data de referência inválida para cálculo de sequência. Use AAAA-MM-DD.');
  }

  const byDate = collectValidActivityByDate(input);
  const pastValidDates: ISODateString[] = [];

  for (const [date, acc] of byDate.entries()) {
    if (date >= input.today) continue;
    if (acc.meal || acc.protectedDay || acc.secondary.size >= MIN_SECONDARY_CATEGORIES_FOR_STREAK) {
      pastValidDates.push(date);
    }
  }

  pastValidDates.sort((a, b) => a.localeCompare(b));
  const baseline = buildBaselineFromPastValidDates(pastValidDates, input.today);

  const todayAcc = byDate.get(input.today);
  const todaySecondary = todayAcc
    ? CANONICAL_SECONDARY_CATEGORIES.filter((category) => todayAcc.secondary.has(category))
    : [];
  const todayMeal = todayAcc?.meal ?? false;
  const todaySecondaryMet = todaySecondary.length >= MIN_SECONDARY_CATEGORIES_FOR_STREAK;
  const todayCriteria: DayStreakCriteria = {
    meal: todayMeal,
    secondaryCategories: todaySecondary,
    secondaryMet: todaySecondaryMet,
    isValidDay: todayMeal || todaySecondaryMet,
  };

  return {
    baseline,
    summary: composeDailyStreakSummary(baseline, todayCriteria),
  };
}

/**
 * Calcula a sequência diária atual e o recorde histórico do usuário para a data local `today`.
 */
export function calculateDailyStreak(input: CalculateDailyStreakInput): DailyStreakSummary {
  return calculateDailyStreakWithBaseline(input).summary;
}

/**
 * Lista todas as datas (`<= today`) em que a sequência foi cumprida ou protegida por escudo.
 */
export function collectActiveStreakDates(input: CalculateDailyStreakInput): ISODateString[] {
  if (!isValidISODate(input.today)) {
    return [];
  }
  const byDate = collectValidActivityByDate(input);
  const active: ISODateString[] = [];
  for (const [date, acc] of byDate.entries()) {
    if (acc.meal || acc.protectedDay || acc.secondary.size >= MIN_SECONDARY_CATEGORIES_FOR_STREAK) {
      active.push(date);
    }
  }
  return active.sort((a, b) => a.localeCompare(b));
}
