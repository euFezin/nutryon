import type { TacoFood } from '@/domain/types';

export interface FoodSearchOptions {
  query?: string;
  category?: string;
  limit?: number;
}

export interface FoodCatalogRepository {
  search(options?: FoodSearchOptions): Promise<TacoFood[]>;
  getById(id: string): Promise<TacoFood | null>;
  listCategories(): Promise<string[]>;
}
