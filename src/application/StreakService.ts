import {
  calculateDailyStreakWithBaseline,
  composeDailyStreakSummary,
  evaluateDayStreakCriteria,
  type DailyStreakComputationResult,
} from '@/domain/streak/streakCalculator';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  HistoricalStreakBaseline,
  ISODateString,
} from '@/domain/types';
import type { DailyHabitRepository, MealLogRepository } from '@/persistence/contracts';

export class StreakError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StreakError';
  }
}

/**
 * Serviço de aplicação do sistema de sequência diária (streak).
 *
 * Deriva `currentStreak` e `bestStreak` diretamente das fontes reais persistidas
 * no IndexedDB (`meal_logs` e `daily_habits`), sem criar nova store nem migração de schema,
 * mantendo isolamento estrito por `userId`.
 */
export class StreakService {
  private readonly mealLogs: MealLogRepository;
  private readonly dailyHabits: DailyHabitRepository;

  constructor(mealLogs: MealLogRepository, dailyHabits: DailyHabitRepository) {
    this.mealLogs = mealLogs;
    this.dailyHabits = dailyHabits;
  }

  private resolveReferenceDate(referenceDate?: ISODateString): ISODateString {
    const today = referenceDate ?? toLocalISODate();
    if (!isValidISODate(today)) {
      throw new StreakError('Data de referência inválida. Use o formato AAAA-MM-DD.');
    }
    return today;
  }

  /**
   * Calcula o resumo completo da sequência e retorna também o `baseline` histórico (< today)
   * para permitir recomposições locais em O(1) após edições no dia atual sem reler todo o banco.
   */
  async getSummaryWithBaseline(
    userId: string,
    referenceDate?: ISODateString,
  ): Promise<DailyStreakComputationResult> {
    const today = this.resolveReferenceDate(referenceDate);

    const [mealLogs, habitRecords] = await Promise.all([
      this.mealLogs.listByUser(userId),
      this.dailyHabits.listByUser(userId),
    ]);

    return calculateDailyStreakWithBaseline({
      mealLogs,
      habitRecords,
      today,
    });
  }

  async getSummary(userId: string, referenceDate?: ISODateString): Promise<DailyStreakSummary> {
    const { summary } = await this.getSummaryWithBaseline(userId, referenceDate);
    return summary;
  }

  /**
   * Recompõe o resumo de streak em O(1) a partir de um `baseline` já carregado
   * e do estado atualizado dos registros de hoje (evitando varredura repetida do histórico).
   */
  recomposeForToday(
    baseline: HistoricalStreakBaseline,
    todayMealLog: DailyMealLog | null | undefined,
    todayHabitRecord: DailyHabitRecord | null | undefined,
  ): DailyStreakSummary {
    const todayCriteria = evaluateDayStreakCriteria({
      mealLog: todayMealLog,
      habitRecord: todayHabitRecord,
    });
    return composeDailyStreakSummary(baseline, todayCriteria);
  }
}
