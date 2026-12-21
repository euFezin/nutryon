import type { ISODateString } from './habit';

export type HabitMetricsPeriod = '7d' | '30d' | '90d' | 'all';

export type HabitGoalSource = 'custom' | 'weight_estimate' | 'default';

/**
 * Metas opcionais de referência configuráveis pelo usuário para sono e passos.
 * Salvas em `UserPreferences.habitGoalsByUser` sem alterar o schema do IndexedDB v4.
 */
export interface HabitReferenceGoals {
  /** Meta de referência de sono em horas/dia (4 a 14 h) ou null para usar padrão. */
  sleepTargetHours: number | null;
  /** Meta de referência de passos/dia (1.000 a 100.000) ou null para usar padrão. */
  stepsTarget: number | null;
}

export interface ResolvedHabitGoals {
  water: {
    ml: number;
    source: HabitGoalSource;
  };
  sleep: {
    hours: number;
    source: 'custom' | 'default';
  };
  steps: {
    steps: number;
    source: 'custom' | 'default';
  };
}

export interface HydrationMetrics {
  /** Média diária (ml) calculada apenas sobre dias com registro (`waterMl > 0`). */
  averageMl: number | null;
  /** Total acumulado (ml) na janela selecionada. */
  totalMl: number;
  /** Quantidade de dias na janela com registro válido (`waterMl > 0`). */
  loggedDays: number;
  /** Quantidade de dias na janela que atingiram `waterMl >= goalMl`. */
  daysMeetingGoal: number;
  /** Taxa (%) de dias que atingiram a meta sobre os dias registrados (`null` se `loggedDays === 0`). */
  goalHitRatePct: number | null;
  /** Cobertura (%) de dias registrados na janela (`loggedDays / totalDays`). */
  consistencyRatePct: number;
  goalMl: number;
  goalSource: HabitGoalSource;
}

export interface SleepMetrics {
  /** Média diária (horas) calculada apenas sobre dias com registro válido (`sleepHours > 0`). */
  averageHours: number | null;
  /** Total de horas de sono registradas na janela. */
  totalHours: number;
  /** Quantidade de dias na janela com `sleepHours !== null && sleepHours > 0`. */
  loggedDays: number;
  /** Quantidade de dias que atingiram `sleepHours >= goalHours`. */
  daysMeetingGoal: number;
  /** Taxa (%) de dias que atingiram a meta sobre os dias registrados (`null` se `loggedDays === 0`). */
  goalHitRatePct: number | null;
  /** Cobertura (%) de dias registrados na janela (`loggedDays / totalDays`). */
  consistencyRatePct: number;
  goalHours: number;
  goalSource: 'custom' | 'default';
}

export interface StepsMetrics {
  /** Média diária de passos calculada apenas sobre dias com registro (`steps > 0`). */
  averageSteps: number | null;
  /** Total acumulado de passos na janela. */
  totalSteps: number;
  /** Quantidade de dias na janela com `steps > 0`. */
  loggedDays: number;
  /** Quantidade de dias que atingiram `steps >= goalSteps`. */
  daysMeetingGoal: number;
  /** Taxa (%) de dias que atingiram a meta sobre os dias registrados (`null` se `loggedDays === 0`). */
  goalHitRatePct: number | null;
  /** Cobertura (%) de dias registrados na janela (`loggedDays / totalDays`). */
  consistencyRatePct: number;
  goalSteps: number;
  goalSource: 'custom' | 'default';
}

/**
 * Cruzamento consolidado entre hábitos, ingestão calórica e evolução de peso no período.
 */
export interface RoutineCorrelationSummary {
  /** Média calórica diária nos dias da janela com ao menos 1 alimento registrado. */
  averageDailyKcal: number | null;
  /** Quantidade de dias da janela com ao menos 1 alimento registrado. */
  loggedMealDays: number;
  /** Meta calórica do plano nutricional ativo, quando existente. */
  calorieTargetKcal: number | null;
  /** Diferença média diária frente à meta calórica (`averageDailyKcal - calorieTargetKcal`). */
  calorieDeltaVsTarget: number | null;
  /** Primeira pesagem registrada dentro da janela. */
  weightStartKg: number | null;
  /** Última pesagem registrada dentro da janela. */
  weightEndKg: number | null;
  /** Variação de peso na janela (`weightEndKg - weightStartKg`) quando houver `>= 2` pesagens. */
  weightDeltaKg: number | null;
  /** Total de pesagens registradas dentro da janela. */
  weighInsCount: number;
  /** Dias na janela com ao menos 1 hábito válido registrado (água, sono ou passos). */
  habitActiveDays: number;
  /** Taxa média (%) de atingimento de meta considerando os hábitos com registros na janela. */
  overallGoalHitRatePct: number | null;
}

/**
 * Bloco semanal de até 7 dias estruturado para análise periódica e futuros gráficos da v2.0.0.
 */
export interface HabitWeeklyBucket {
  startDate: ISODateString;
  endDate: ISODateString;
  totalDays: number;
  habitLoggedDays: number;
  avgWaterMl: number | null;
  avgSleepHours: number | null;
  avgSteps: number | null;
  avgKcal: number | null;
  endWeightKg: number | null;
}

export interface HabitDailyChartPoint {
  date: ISODateString;
  waterMl: number;
  sleepHours: number | null;
  steps: number;
  goalsMetCount: number;
  loggedCount: number;
}

export interface HabitMetricsSummary {
  period: HabitMetricsPeriod;
  startDate: ISODateString;
  endDate: ISODateString;
  totalDays: number;
  hasAnyHabitData: boolean;
  hydration: HydrationMetrics;
  sleep: SleepMetrics;
  steps: StepsMetrics;
  routineCorrelation: RoutineCorrelationSummary;
  weeklyBuckets: HabitWeeklyBucket[];
  dailyPoints?: HabitDailyChartPoint[];
}
