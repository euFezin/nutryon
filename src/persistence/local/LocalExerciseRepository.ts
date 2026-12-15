import type { ExerciseEntry, ISODateString } from '@/domain/types';
import type { ExerciseRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

function sortExercisesNewestFirst(entries: ExerciseEntry[]): ExerciseEntry[] {
  return [...entries].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export class LocalExerciseRepository implements ExerciseRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getById(id: string): Promise<ExerciseEntry | null> {
    return this.db.runTransaction(STORES.EXERCISE_ENTRIES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.EXERCISE_ENTRIES);
      const entry = await requestToPromise<ExerciseEntry | undefined>(store.get(id));
      return entry ?? null;
    });
  }

  async listByUser(userId: string): Promise<ExerciseEntry[]> {
    return this.db.runTransaction(STORES.EXERCISE_ENTRIES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.EXERCISE_ENTRIES);
      const index = store.index('by_userId');
      const entries = await requestToPromise<ExerciseEntry[]>(index.getAll(userId));
      return sortExercisesNewestFirst(entries);
    });
  }

  async listByUserAndDate(userId: string, date: ISODateString): Promise<ExerciseEntry[]> {
    return this.db.runTransaction(STORES.EXERCISE_ENTRIES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.EXERCISE_ENTRIES);
      const index = store.index('by_user_date');
      const entries = await requestToPromise<ExerciseEntry[]>(index.getAll([userId, date]));
      return [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }

  async save(entry: ExerciseEntry): Promise<ExerciseEntry> {
    return this.db.runTransaction(STORES.EXERCISE_ENTRIES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.EXERCISE_ENTRIES);
      await requestToPromise(store.put(entry));
      return entry;
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.runTransaction(STORES.EXERCISE_ENTRIES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.EXERCISE_ENTRIES);
      await requestToPromise(store.delete(id));
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction(STORES.EXERCISE_ENTRIES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.EXERCISE_ENTRIES);
      const index = store.index('by_userId');
      const entries = await requestToPromise<ExerciseEntry[]>(index.getAll(userId));
      for (const entry of entries) {
        await requestToPromise(store.delete(entry.id));
      }
    });
  }
}
