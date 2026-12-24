import type { TnibFood } from '@/domain/types';
import type { FoodSearchOptions } from './FoodCatalogRepository';

export interface TnibSearchResult {
  items: TnibFood[];
  totalMatches: number;
}

export interface TnibFoodCatalogRepository {
  search(options?: FoodSearchOptions): Promise<TnibFood[]>;
  searchWithCount(options?: FoodSearchOptions): Promise<TnibSearchResult>;
  getById(id: string): Promise<TnibFood | null>;
  listCategories(): Promise<string[]>;
}
