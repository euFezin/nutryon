import { buildExerciseMetricsSummary } from '@/domain/exercises/exerciseMetricsCalculator';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type {
  ExerciseMetricsPeriod,
  ExerciseMetricsSummary,
  ISODateString,
} from '@/domain/types';
import type { ExerciseRepository } from '@/persistence/contracts';

/**
 * Serviço de métricas históricas de exercícios para janelas móveis de 7, 30 e 90 dias.
 * Mantém isolamento rigoroso por `userId` e não interfere na meta alimentar nem no Streak.
 */
export class ExerciseMetricsService {
  private readonly exerciseEntries: ExerciseRepository;

  constructor(exerciseEntries: ExerciseRepository) {
    this.exerciseEntries = exerciseEntries;
  }

  async getSummary(
    userId: string,
    period: ExerciseMetricsPeriod = '7d',
    referenceDate: ISODateString = toLocalISODate(),
  ): Promise<ExerciseMetricsSummary> {
    const entries = await this.exerciseEntries.listByUser(userId);
    return buildExerciseMetricsSummary({
      entries,
      period,
      endDate: referenceDate,
    });
  }
}
