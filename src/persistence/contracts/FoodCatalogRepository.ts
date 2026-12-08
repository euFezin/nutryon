import type { TacoFood } from '@/domain/types';

export interface FoodSearchOptions {
  query?: string;
  category?: string;
  limit?: number;
  /** Quando true, evita ordenação interna quando o chamador fará a ordenação unificada. */
  skipSort?: boolean;
}

export interface TacoSearchResult {
  items: TacoFood[];
  totalMatches: number;
}

export interface FoodCatalogRepository {
  search(options?: FoodSearchOptions): Promise<TacoFood[]>;
  searchWithCount(options?: FoodSearchOptions): Promise<TacoSearchResult>;
  getById(id: string): Promise<TacoFood | null>;
  listCategories(): Promise<string[]>;
}
