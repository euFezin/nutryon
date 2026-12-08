import type { TbcaFood } from '@/domain/types';
import type { FoodSearchOptions } from './FoodCatalogRepository';

export interface TbcaSearchResult {
  items: TbcaFood[];
  totalMatches: number;
}

export interface TbcaCatalogRepository {
  search(options?: FoodSearchOptions): Promise<TbcaFood[]>;
  searchWithCount(options?: FoodSearchOptions): Promise<TbcaSearchResult>;
  getById(id: string): Promise<TbcaFood | null>;
  listCategories(): Promise<string[]>;
}
