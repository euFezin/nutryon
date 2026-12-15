export const NUTRYON_DB_NAME = 'nutryon_local_db';
export const NUTRYON_DB_VERSION = 5;

export const STORES = {
  USERS: 'users',
  PROFILES: 'profiles',
  PLANS: 'plans',
  DAILY_HABITS: 'daily_habits',
  MEAL_LOGS: 'meal_logs',
  WEIGHT_ENTRIES: 'weight_entries',
  CUSTOM_FOODS: 'custom_foods',
  SAVED_MEALS: 'saved_meals',
  EXERCISE_ENTRIES: 'exercise_entries',
  CUSTOM_EXERCISES: 'custom_exercises',
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Erro em operação do IndexedDB.'));
  });
}

export function transactionComplete(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transação do IndexedDB falhou.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transação do IndexedDB abortada.'));
  });
}

export class IndexedDbClient {
  private readonly dbName: string;
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(dbName: string = NUTRYON_DB_NAME) {
    this.dbName = dbName;
  }

  async open(): Promise<IDBDatabase> {
    if (this.dbPromise) {
      return this.dbPromise;
    }

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB indisponível neste navegador.'));
        return;
      }

      const openRequest = indexedDB.open(this.dbName, NUTRYON_DB_VERSION);

      openRequest.onupgradeneeded = () => {
        const db = openRequest.result;

        if (!db.objectStoreNames.contains(STORES.USERS)) {
          const userStore = db.createObjectStore(STORES.USERS, { keyPath: 'id' });
          userStore.createIndex('by_email', 'email', { unique: true });
        }

        if (!db.objectStoreNames.contains(STORES.PROFILES)) {
          db.createObjectStore(STORES.PROFILES, { keyPath: 'userId' });
        }

        if (!db.objectStoreNames.contains(STORES.PLANS)) {
          const planStore = db.createObjectStore(STORES.PLANS, { keyPath: 'id' });
          planStore.createIndex('by_userId', 'userId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.DAILY_HABITS)) {
          const habitStore = db.createObjectStore(STORES.DAILY_HABITS, { keyPath: 'id' });
          habitStore.createIndex('by_userId', 'userId', { unique: false });
          habitStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
        }

        if (!db.objectStoreNames.contains(STORES.MEAL_LOGS)) {
          const mealStore = db.createObjectStore(STORES.MEAL_LOGS, { keyPath: 'id' });
          mealStore.createIndex('by_userId', 'userId', { unique: false });
          mealStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
        }

        if (!db.objectStoreNames.contains(STORES.WEIGHT_ENTRIES)) {
          const weightStore = db.createObjectStore(STORES.WEIGHT_ENTRIES, { keyPath: 'id' });
          weightStore.createIndex('by_userId', 'userId', { unique: false });
          weightStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
        }

        if (!db.objectStoreNames.contains(STORES.CUSTOM_FOODS)) {
          const customFoodStore = db.createObjectStore(STORES.CUSTOM_FOODS, { keyPath: 'id' });
          customFoodStore.createIndex('by_userId', 'userId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.SAVED_MEALS)) {
          const savedMealStore = db.createObjectStore(STORES.SAVED_MEALS, { keyPath: 'id' });
          savedMealStore.createIndex('by_userId', 'userId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.EXERCISE_ENTRIES)) {
          const exerciseStore = db.createObjectStore(STORES.EXERCISE_ENTRIES, { keyPath: 'id' });
          exerciseStore.createIndex('by_userId', 'userId', { unique: false });
          exerciseStore.createIndex('by_user_date', ['userId', 'date'], { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.CUSTOM_EXERCISES)) {
          const customExerciseStore = db.createObjectStore(STORES.CUSTOM_EXERCISES, {
            keyPath: 'id',
          });
          customExerciseStore.createIndex('by_userId', 'userId', { unique: false });
        }
      };

      openRequest.onsuccess = () => resolve(openRequest.result);
      openRequest.onerror = () => {
        this.dbPromise = null;
        reject(openRequest.error ?? new Error('Falha ao abrir o IndexedDB do Nutryon.'));
      };
    });

    return this.dbPromise;
  }

  async runTransaction<T>(
    storeNames: StoreName | StoreName[],
    mode: IDBTransactionMode,
    executor: (tx: IDBTransaction) => Promise<T>,
  ): Promise<T> {
    const db = await this.open();
    const tx = db.transaction(storeNames, mode);
    const result = await executor(tx);
    await transactionComplete(tx);
    return result;
  }

  async close(): Promise<void> {
    if (!this.dbPromise) return;
    const db = await this.dbPromise;
    db.close();
    this.dbPromise = null;
  }
}
