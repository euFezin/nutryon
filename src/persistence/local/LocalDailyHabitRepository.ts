import type { DailyHabitRecord, ISODateString } from '@/domain/types';
import type { DailyHabitRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalDailyHabitRepository implements DailyHabitRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getByUserAndDate(userId: string, date: ISODateString): Promise<DailyHabitRecord | null> {
    return this.db.runTransaction(STORES.DAILY_HABITS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.DAILY_HABITS);
      const index = store.index('by_user_date');
      const record = await requestToPromise<DailyHabitRecord | undefined>(
        index.get([userId, date]),
      );
      return record ?? null;
    });
  }

  async listByUser(userId: string): Promise<DailyHabitRecord[]> {
    return this.db.runTransaction(STORES.DAILY_HABITS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.DAILY_HABITS);
      const index = store.index('by_userId');
      const records = await requestToPromise<DailyHabitRecord[]>(index.getAll(userId));
      return records.sort((a, b) => b.date.localeCompare(a.date));
    });
  }

  async save(record: DailyHabitRecord): Promise<DailyHabitRecord> {
    return this.db.runTransaction(STORES.DAILY_HABITS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.DAILY_HABITS);
      await requestToPromise(store.put(record));
      return record;
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.DAILY_HABITS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.DAILY_HABITS);
      const index = store.index('by_userId');
      const records = await requestToPromise<DailyHabitRecord[]>(index.getAll(userId));
      for (const record of records) {
        await requestToPromise(store.delete(record.id));
      }
    });
  }
}
