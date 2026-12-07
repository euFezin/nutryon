import type { SavedMeal } from '@/domain/types';
import type { SavedMealRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalSavedMealRepository implements SavedMealRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getById(id: string): Promise<SavedMeal | null> {
    return this.db.runTransaction(STORES.SAVED_MEALS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.SAVED_MEALS);
      const meal = await requestToPromise<SavedMeal | undefined>(store.get(id));
      return meal ?? null;
    });
  }

  async listByUser(userId: string): Promise<SavedMeal[]> {
    return this.db.runTransaction(STORES.SAVED_MEALS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.SAVED_MEALS);
      const index = store.index('by_userId');
      const meals = await requestToPromise<SavedMeal[]>(index.getAll(userId));
      return meals.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
  }

  async save(meal: SavedMeal): Promise<SavedMeal> {
    return this.db.runTransaction(STORES.SAVED_MEALS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.SAVED_MEALS);
      await requestToPromise(store.put(meal));
      return meal;
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.runTransaction(STORES.SAVED_MEALS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.SAVED_MEALS);
      await requestToPromise(store.delete(id));
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.SAVED_MEALS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.SAVED_MEALS);
      const index = store.index('by_userId');
      const meals = await requestToPromise<SavedMeal[]>(index.getAll(userId));
      for (const meal of meals) {
        await requestToPromise(store.delete(meal.id));
      }
    });
  }
}
