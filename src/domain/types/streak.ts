import type { ISODateString } from './habit';

/**
 * Categorias secundárias consideradas para o Critério 2 do sistema de sequência diária.
 * A categoria 'exercise' está prevista estruturalmente para evolução futura e
 * não possui persistência ou interface implementadas na v1.10.0.
 */
export type SecondaryActivityCategory = 'water' | 'sleep' | 'steps' | 'exercise';

/**
 * Atividade diária avulsa de uma categoria secundária (ex.: futura categoria 'exercise').
 */
export interface DailySecondaryActivity {
  date: ISODateString;
  category: SecondaryActivityCategory;
}

/**
 * Resultado da avaliação dos critérios de ativação para uma data específica.
 */
export interface DayStreakCriteria {
  /** Critério 1: pelo menos 1 alimento efetivamente registrado em qualquer refeição do dia. */
  meal: boolean;
  /** Categorias secundárias distintas com registro válido na data. */
  secondaryCategories: SecondaryActivityCategory[];
  /** Critério 2: pelo menos 2 categorias secundárias distintas válidas na data. */
  secondaryMet: boolean;
  /** Regra principal (OU): meal || secondaryMet. */
  isValidDay: boolean;
}

export type SelectableStreakFlameTier =
  | 'normal'
  | 'blue'
  | 'green'
  | 'purple'
  | 'red'
  | 'pink'
  | 'flame_egg'
  | 'flame_silver'
  | 'flame_obsidian'
  | 'flame_cosmic';

/**
 * Base histórica imutável para todas as datas estritamente anteriores a `evaluatedDate`.
 * Permite recompor a sequência do dia atual em O(1) após mutações locais no Dashboard
 * sem reler todo o histórico do IndexedDB.
 */
export interface HistoricalStreakBaseline {
  evaluatedDate: ISODateString;
  streakEndingYesterday: number;
  bestBeforeToday: number;
  lastCompletedBeforeToday: ISODateString | null;
  totalActiveDaysBeforeToday?: number;
  /** Bitmask dos 6 dias anteriores a evaluatedDate (bit 0 = ontem, bit 5 = today-6). */
  recent6DaysActiveMask?: number;
}

export interface StreakCalendarDay {
  date: ISODateString;
  active: boolean;
}

/**
 * Resumo consolidado da sequência diária do usuário para uma data local de referência.
 */
export interface DailyStreakSummary {
  currentStreak: number;
  bestStreak: number;
  totalActiveDays?: number;
  recent7Days?: StreakCalendarDay[];
  isTodayCompleted: boolean;
  todayCriteria: DayStreakCriteria;
  lastCompletedDate: ISODateString | null;
  evaluatedDate: ISODateString;
}
