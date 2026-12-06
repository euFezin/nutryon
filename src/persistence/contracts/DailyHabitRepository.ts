import type { DailyHabitRecord, ISODateString } from '@/domain/types';

export interface DailyHabitRepository {
  getByUserAndDate(userId: string, date: ISODateString): Promise<DailyHabitRecord | null>;
  listByUser(userId: string): Promise<DailyHabitRecord[]>;
  save(record: DailyHabitRecord): Promise<DailyHabitRecord>;
  deleteAllByUserId(userId: string): Promise<void>;
}
