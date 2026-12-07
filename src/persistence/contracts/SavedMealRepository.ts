import type { SavedMeal } from '@/domain/types';

export interface SavedMealRepository {
  getById(id: string): Promise<SavedMeal | null>;
  listByUser(userId: string): Promise<SavedMeal[]>;
  save(meal: SavedMeal): Promise<SavedMeal>;
  deleteById(id: string): Promise<void>;
  deleteAllByUserId(userId: string): Promise<void>;
}
