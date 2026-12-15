import type { CustomExercise } from '@/domain/types';

export interface CustomExerciseRepository {
  getById(id: string): Promise<CustomExercise | null>;
  listByUser(userId: string): Promise<CustomExercise[]>;
  save(exercise: CustomExercise): Promise<CustomExercise>;
  deleteById(id: string): Promise<void>;
  deleteAllByUserId(userId: string): Promise<void>;
}
