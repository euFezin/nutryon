import type { DailyMealLog, ISODateString } from '@/domain/types';

export interface MealLogRepository {
  getByUserAndDate(userId: string, date: ISODateString): Promise<DailyMealLog | null>;
  listByUser(userId: string): Promise<DailyMealLog[]>;
  save(log: DailyMealLog): Promise<DailyMealLog>;
  deleteAllByUserId(userId: string): Promise<void>;
}
