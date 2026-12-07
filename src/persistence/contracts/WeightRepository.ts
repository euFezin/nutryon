import type { ISODateString, WeightEntry } from '@/domain/types';

export interface WeightRepository {
  getById(id: string): Promise<WeightEntry | null>;
  getByUserAndDate(userId: string, date: ISODateString): Promise<WeightEntry | null>;
  listByUser(userId: string): Promise<WeightEntry[]>;
  save(entry: WeightEntry): Promise<WeightEntry>;
  deleteById(id: string): Promise<void>;
  deleteAllByUserId(userId: string): Promise<void>;
}
