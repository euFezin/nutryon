import type { CustomFood } from '@/domain/types';

export interface CustomFoodRepository {
  getById(id: string): Promise<CustomFood | null>;
  listByUser(userId: string): Promise<CustomFood[]>;
  save(food: CustomFood): Promise<CustomFood>;
  deleteById(id: string): Promise<void>;
  deleteAllByUserId(userId: string): Promise<void>;
}
