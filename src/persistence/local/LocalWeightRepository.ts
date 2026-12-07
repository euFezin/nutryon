import type { ISODateString, WeightEntry } from '@/domain/types';
import type { WeightRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalWeightRepository implements WeightRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getById(id: string): Promise<WeightEntry | null> {
    return this.db.runTransaction(STORES.WEIGHT_ENTRIES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.WEIGHT_ENTRIES);
      const entry = await requestToPromise<WeightEntry | undefined>(store.get(id));
      return entry ?? null;
    });
  }

  async getByUserAndDate(userId: string, date: ISODateString): Promise<WeightEntry | null> {
    return this.db.runTransaction(STORES.WEIGHT_ENTRIES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.WEIGHT_ENTRIES);
      const index = store.index('by_user_date');
      const entry = await requestToPromise<WeightEntry | undefined>(index.get([userId, date]));
      return entry ?? null;
    });
  }

  async listByUser(userId: string): Promise<WeightEntry[]> {
    return this.db.runTransaction(STORES.WEIGHT_ENTRIES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.WEIGHT_ENTRIES);
      const index = store.index('by_userId');
      const entries = await requestToPromise<WeightEntry[]>(index.getAll(userId));
      return entries.sort((a, b) => b.date.localeCompare(a.date));
    });
  }

  async save(entry: WeightEntry): Promise<WeightEntry> {
    return this.db.runTransaction(STORES.WEIGHT_ENTRIES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.WEIGHT_ENTRIES);
      await requestToPromise(store.put(entry));
      return entry;
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.runTransaction(STORES.WEIGHT_ENTRIES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.WEIGHT_ENTRIES);
      await requestToPromise(store.delete(id));
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.WEIGHT_ENTRIES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.WEIGHT_ENTRIES);
      const index = store.index('by_userId');
      const entries = await requestToPromise<WeightEntry[]>(index.getAll(userId));
      for (const entry of entries) {
        await requestToPromise(store.delete(entry.id));
      }
    });
  }
}
