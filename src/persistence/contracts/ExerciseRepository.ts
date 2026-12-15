import type { ExerciseEntry, ISODateString } from '@/domain/types';

export interface ExerciseRepository {
  getById(id: string): Promise<ExerciseEntry | null>;
  listByUser(userId: string): Promise<ExerciseEntry[]>;
  listByUserAndDate(userId: string, date: ISODateString): Promise<ExerciseEntry[]>;
  save(entry: ExerciseEntry): Promise<ExerciseEntry>;
  deleteById(id: string): Promise<void>;
  deleteAllByUserId(userId: string): Promise<void>;
}
