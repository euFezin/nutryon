import type { CustomExercise } from '@/domain/types';
import type { CustomExerciseRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalCustomExerciseRepository implements CustomExerciseRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getById(id: string): Promise<CustomExercise | null> {
    return this.db.runTransaction(STORES.CUSTOM_EXERCISES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_EXERCISES);
      const item = await requestToPromise<CustomExercise | undefined>(store.get(id));
      return item ?? null;
    });
  }

  async listByUser(userId: string): Promise<CustomExercise[]> {
    return this.db.runTransaction(STORES.CUSTOM_EXERCISES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_EXERCISES);
      const index = store.index('by_userId');
      const items = await requestToPromise<CustomExercise[]>(index.getAll(userId));
      return items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
  }

  async save(exercise: CustomExercise): Promise<CustomExercise> {
    return this.db.runTransaction(STORES.CUSTOM_EXERCISES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_EXERCISES);
      await requestToPromise(store.put(exercise));
      return exercise;
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.runTransaction(STORES.CUSTOM_EXERCISES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_EXERCISES);
      await requestToPromise(store.delete(id));
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.CUSTOM_EXERCISES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.CUSTOM_EXERCISES);
      const index = store.index('by_userId');
      const items = await requestToPromise<CustomExercise[]>(index.getAll(userId));
      for (const item of items) {
        await requestToPromise(store.delete(item.id));
      }
    });
  }
}
