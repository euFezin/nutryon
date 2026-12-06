import type { DailyMealLog, ISODateString } from '@/domain/types';
import type { MealLogRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalMealLogRepository implements MealLogRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getByUserAndDate(userId: string, date: ISODateString): Promise<DailyMealLog | null> {
    return this.db.runTransaction(STORES.MEAL_LOGS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.MEAL_LOGS);
      const index = store.index('by_user_date');
      const log = await requestToPromise<DailyMealLog | undefined>(index.get([userId, date]));
      return log ?? null;
    });
  }

  async listByUser(userId: string): Promise<DailyMealLog[]> {
    return this.db.runTransaction(STORES.MEAL_LOGS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.MEAL_LOGS);
      const index = store.index('by_userId');
      const logs = await requestToPromise<DailyMealLog[]>(index.getAll(userId));
      return logs.sort((a, b) => b.date.localeCompare(a.date));
    });
  }

  async save(log: DailyMealLog): Promise<DailyMealLog> {
    return this.db.runTransaction(STORES.MEAL_LOGS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.MEAL_LOGS);
      await requestToPromise(store.put(log));
      return log;
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.MEAL_LOGS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.MEAL_LOGS);
      const index = store.index('by_userId');
      const logs = await requestToPromise<DailyMealLog[]>(index.getAll(userId));
      for (const log of logs) {
        await requestToPromise(store.delete(log.id));
      }
    });
  }
}
