import type { ExerciseCategory } from './exercise';
import type { ISODateString } from './habit';
import type { HabitMetricsPeriod } from './habitMetrics';

export type ExerciseMetricsPeriod = HabitMetricsPeriod;

export interface ExerciseCategoryDistribution {
  category: ExerciseCategory;
  label: string;
  sessionsCount: number;
  totalDurationMinutes: number;
  /** Soma estritamente informativa das calorias estimadas nesta categoria. */
  totalEstimatedKcal: number;
  /** Participação percentual no tempo total de exercício do período (0–100). */
  durationSharePct: number;
  /** Participação percentual no número total de sessões do período (0–100). */
  sessionsSharePct: number;
}

/**
 * Bloco semanal de até 7 dias estruturado para análise periódica e evolução na v2.0.0.
 */
export interface ExerciseWeeklyBucket {
  startDate: ISODateString;
  endDate: ISODateString;
  totalDays: number;
  activeDays: number;
  sessionsCount: number;
  totalDurationMinutes: number;
  totalDistanceKm: number;
  /** Soma estritamente informativa das estimativas da semana. */
  totalEstimatedKcal: number;
}

/**
 * Resumo consolidado de exercícios para janelas móveis de 7, 30 ou 90 dias.
 * Todas as calorias estimadas aqui são exclusivamente informativas e independentes
 * da meta calórica alimentar.
 */
export interface ExerciseMetricsSummary {
  period: ExerciseMetricsPeriod;
  startDate: ISODateString;
  endDate: ISODateString;
  totalDays: number;
  hasAnyExerciseData: boolean;
  sessionsCount: number;
  activeDays: number;
  /** Cobertura (%) de dias com ao menos 1 exercício na janela (`activeDays / totalDays`). */
  consistencyRatePct: number;
  totalDurationMinutes: number;
  /** Duração média por sessão (`null` quando `sessionsCount === 0`). */
  averageDurationPerSessionMinutes: number | null;
  /** Duração média por dia ativo (`null` quando `activeDays === 0`). */
  averageDurationPerActiveDayMinutes: number | null;
  /** Frequência média de sessões por semana na janela selecionada. */
  averageSessionsPerWeek: number;
  /** Frequência média de dias ativos por semana na janela selecionada. */
  averageActiveDaysPerWeek: number;
  totalDistanceKm: number;
  /** Gasto estimado acumulado estritamente informativo (não altera meta alimentar). */
  totalEstimatedKcal: number;
  /** Média estimada por sessão com cálculo válido (`null` quando `sessionsWithEstimate === 0`). */
  averageEstimatedKcalPerSession: number | null;
  sessionsWithEstimate: number;
  sessionsWithoutEstimate: number;
  categoryDistribution: ExerciseCategoryDistribution[];
  weeklyBuckets: ExerciseWeeklyBucket[];
}
