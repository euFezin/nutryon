import type { AiFood } from '@/domain/types';
import type { FoodSearchOptions } from './FoodCatalogRepository';

export interface AiSearchResult {
  items: AiFood[];
  totalMatches: number;
}

export interface AiFoodCatalogRepository {
  search(options?: FoodSearchOptions): Promise<AiFood[]>;
  searchWithCount(options?: FoodSearchOptions): Promise<AiSearchResult>;
  getById(id: string): Promise<AiFood | null>;
  listCategories(): Promise<string[]>;
}
