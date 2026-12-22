import {
  calculateDailyStreakWithBaseline,
  collectActiveStreakDates,
  composeDailyStreakSummary,
  evaluateDayStreakCriteria,
  type DailyStreakComputationResult,
} from '@/domain/streak/streakCalculator';
import { diffISODays, isValidISODate, shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  resolveUserUiPreferences,
  type DailyHabitRecord,
  type DailyMealLog,
  type DailyStreakSummary,
  type HistoricalStreakBaseline,
  type ISODateString,
} from '@/domain/types';
import type {
  DailyHabitRepository,
  MealLogRepository,
  PreferencesRepository,
} from '@/persistence/contracts';

export class StreakError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StreakError';
  }
}

export interface DailyStreakWithRecordsResult extends DailyStreakComputationResult {
  mealLogs: DailyMealLog[];
  habitRecords: DailyHabitRecord[];
  activeDates: ISODateString[];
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
  private readonly preferences?: PreferencesRepository;

  constructor(
    mealLogs: MealLogRepository,
    dailyHabits: DailyHabitRepository,
    preferences?: PreferencesRepository,
  ) {
    this.mealLogs = mealLogs;
    this.dailyHabits = dailyHabits;
    this.preferences = preferences;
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
    const { summary, baseline } = await this.getSummaryWithRecordsAndBaseline(userId, referenceDate);
    return { summary, baseline };
  }

  async getSummaryWithRecordsAndBaseline(
    userId: string,
    referenceDate?: ISODateString,
  ): Promise<DailyStreakWithRecordsResult> {
    const today = this.resolveReferenceDate(referenceDate);

    const [mealLogs, habitRecords, prefs] = await Promise.all([
      this.mealLogs.listByUser(userId),
      this.dailyHabits.listByUser(userId),
      this.preferences ? this.preferences.getPreferences() : Promise.resolve(null),
    ]);

    const userPrefs = prefs ? resolveUserUiPreferences(prefs.uiPreferencesByUser?.[userId]) : null;
    let protectedDates = userPrefs?.protectedStreakDates ?? [];

    const result = calculateDailyStreakWithBaseline({
      mealLogs,
      habitRecords,
      protectedDates,
      today,
    });

    const lastCompleted = result.baseline.lastCompletedBeforeToday;
    const gapDays =
      lastCompleted !== null ? diffISODays(lastCompleted, today) - 1 : 0;

    if (
      this.preferences &&
      prefs &&
      userPrefs &&
      result.baseline.streakEndingYesterday === 0 &&
      lastCompleted !== null &&
      gapDays >= 1 &&
      gapDays <= 3
    ) {
      const missedDates: ISODateString[] = [];
      for (let step = 1; step <= gapDays; step += 1) {
        missedDates.push(shiftISODate(lastCompleted, step));
      }

      let nextStandard = userPrefs.streakShieldCount;
      let nextReinforced = userPrefs.reinforcedShieldCount;
      let consumed = false;

      if (gapDays === 1) {
        // Prioridade: falha de 1 dia consome Escudo Padrão primeiro; se não houver, usa Reforçado.
        if (nextStandard > 0) {
          nextStandard -= 1;
          consumed = true;
        } else if (nextReinforced > 0) {
          nextReinforced -= 1;
          consumed = true;
        }
      } else {
        // Falha de 2 ou 3 dias seguidos: usa Escudo Reforçado (até 3 dias);
        // se não tiver Reforçado, usa Escudos Padrão equivalentes caso haja estoque suficiente.
        if (nextReinforced > 0) {
          nextReinforced -= 1;
          consumed = true;
        } else if (nextStandard >= gapDays) {
          nextStandard -= gapDays;
          consumed = true;
        }
      }

      if (consumed) {
        protectedDates = Array.from(new Set([...protectedDates, ...missedDates])).sort((a, b) =>
          a.localeCompare(b),
        );
        const existingRaw = prefs.uiPreferencesByUser?.[userId] ?? {};
        await this.preferences.savePreferences({
          ...prefs,
          uiPreferencesByUser: {
            ...(prefs.uiPreferencesByUser ?? {}),
            [userId]: {
              ...existingRaw,
              streakShieldCount: nextStandard,
              reinforcedShieldCount: nextReinforced,
              protectedStreakDates: protectedDates,
            },
          },
        });

        const recomputed = calculateDailyStreakWithBaseline({
          mealLogs,
          habitRecords,
          protectedDates,
          today,
        });
        return {
          ...recomputed,
          mealLogs,
          habitRecords,
          activeDates: collectActiveStreakDates({
            mealLogs,
            habitRecords,
            protectedDates,
            today,
          }),
        };
      }
    }

    return {
      ...result,
      mealLogs,
      habitRecords,
      activeDates: collectActiveStreakDates({
        mealLogs,
        habitRecords,
        protectedDates,
        today,
      }),
    };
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
