import type { CustomFood } from '@/domain/types';
import type { CustomFoodRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalCustomFoodRepository implements CustomFoodRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getById(id: string): Promise<CustomFood | null> {
    return this.db.runTransaction(STORES.CUSTOM_FOODS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_FOODS);
      const food = await requestToPromise<CustomFood | undefined>(store.get(id));
      return food ?? null;
    });
  }

  async listByUser(userId: string): Promise<CustomFood[]> {
    return this.db.runTransaction(STORES.CUSTOM_FOODS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_FOODS);
      const index = store.index('by_userId');
      const foods = await requestToPromise<CustomFood[]>(index.getAll(userId));
      return foods.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
  }

  async save(food: CustomFood): Promise<CustomFood> {
    return this.db.runTransaction(STORES.CUSTOM_FOODS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_FOODS);
      await requestToPromise(store.put(food));
      return food;
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.runTransaction(STORES.CUSTOM_FOODS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_FOODS);
      await requestToPromise(store.delete(id));
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.CUSTOM_FOODS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_FOODS);
      const index = store.index('by_userId');
      const foods = await requestToPromise<CustomFood[]>(index.getAll(userId));
      for (const food of foods) {
        await requestToPromise(store.delete(food.id));
      }
    });
  }
}
