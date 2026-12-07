import { describe, expect, it } from 'vitest';
import { createLocalPersistence } from '@/persistence/local/createLocalPersistence';

function seedLegacyV1Database(dbName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);

    req.onupgradeneeded = () => {
      const db = req.result;
      const userStore = db.createObjectStore('users', { keyPath: 'id' });
      userStore.createIndex('by_email', 'email', { unique: true });

      db.createObjectStore('profiles', { keyPath: 'userId' });

      const planStore = db.createObjectStore('plans', { keyPath: 'id' });
      planStore.createIndex('by_userId', 'userId', { unique: false });

      const habitStore = db.createObjectStore('daily_habits', { keyPath: 'id' });
      habitStore.createIndex('by_userId', 'userId', { unique: false });
      habitStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });

      const mealStore = db.createObjectStore('meal_logs', { keyPath: 'id' });
      mealStore.createIndex('by_userId', 'userId', { unique: false });
      mealStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
    };

    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(['daily_habits'], 'readwrite');
      tx.objectStore('daily_habits').put({
        id: 'user-v1:2026-12-06',
        userId: 'user-v1',
        date: '2026-12-06',
        waterMl: 2250,
        sleepHours: 7.5,
        steps: 9000,
        updatedAt: '2026-12-06T20:00:00.000Z',
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };

    req.onerror = () => reject(req.error);
  });
}

function seedLegacyV2Database(dbName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 2);

    req.onupgradeneeded = () => {
      const db = req.result;
      const userStore = db.createObjectStore('users', { keyPath: 'id' });
      userStore.createIndex('by_email', 'email', { unique: true });
      db.createObjectStore('profiles', { keyPath: 'userId' });
      const planStore = db.createObjectStore('plans', { keyPath: 'id' });
      planStore.createIndex('by_userId', 'userId', { unique: false });
      const habitStore = db.createObjectStore('daily_habits', { keyPath: 'id' });
      habitStore.createIndex('by_userId', 'userId', { unique: false });
      habitStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
      const mealStore = db.createObjectStore('meal_logs', { keyPath: 'id' });
      mealStore.createIndex('by_userId', 'userId', { unique: false });
      mealStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
      const weightStore = db.createObjectStore('weight_entries', { keyPath: 'id' });
      weightStore.createIndex('by_userId', 'userId', { unique: false });
      weightStore.createIndex('by_user_date', ['userId', 'date'], { unique: true });
    };

    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(['weight_entries'], 'readwrite');
      tx.objectStore('weight_entries').put({
        id: 'w-v2',
        userId: 'user-v2',
        date: '2026-12-07',
        weightKg: 76.2,
        notes: 'Registro v2',
        createdAt: '2026-12-07T08:00:00.000Z',
        updatedAt: '2026-12-07T08:00:00.000Z',
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };

    req.onerror = () => reject(req.error);
  });
}

describe('IndexedDB migrations (v1 -> v3 e v2 -> v3)', () => {
  it('migra banco v1 preservando registros legados e adicionando weight_entries e custom_foods', async () => {
    const dbName = `nutryon_migration_v1_v3_${crypto.randomUUID()}`;
    await seedLegacyV1Database(dbName);

    const bundle = createLocalPersistence(dbName);
    try {
      const legacyHabit = await bundle.repositories.dailyHabits.getByUserAndDate(
        'user-v1',
        '2026-12-06',
      );
      expect(legacyHabit?.waterMl).toBe(2250);

      await bundle.repositories.weightEntries.save({
        id: 'w-1',
        userId: 'user-v1',
        date: '2026-12-07',
        weightKg: 77.4,
        notes: 'Pós-migração',
        createdAt: '2026-12-07T08:00:00.000Z',
        updatedAt: '2026-12-07T08:00:00.000Z',
      });
      expect(
        (await bundle.repositories.weightEntries.getByUserAndDate('user-v1', '2026-12-07'))
          ?.weightKg,
      ).toBe(77.4);

      await bundle.repositories.customFoods.save({
        id: 'custom-1',
        userId: 'user-v1',
        name: 'Whey Teste',
        brandOrNotes: null,
        category: 'Industrializados e suplementos',
        servingLabel: '1 scoop',
        servingGrams: 30,
        per100g: {
          kcal: 400,
          proteinG: 80,
          carbsG: 10,
          fatG: 5,
          fiberG: null,
          sodiumMg: null,
        },
        createdAt: '2026-12-07T09:00:00.000Z',
        updatedAt: '2026-12-07T09:00:00.000Z',
      });
      expect((await bundle.repositories.customFoods.listByUser('user-v1')).length).toBe(1);
    } finally {
      await bundle.dbClient.close();
    }
  });

  it('migra banco v2 preservando medições de peso e adicionando custom_foods', async () => {
    const dbName = `nutryon_migration_v2_v3_${crypto.randomUUID()}`;
    await seedLegacyV2Database(dbName);

    const bundle = createLocalPersistence(dbName);
    try {
      const legacyWeight = await bundle.repositories.weightEntries.getByUserAndDate(
        'user-v2',
        '2026-12-07',
      );
      expect(legacyWeight?.weightKg).toBe(76.2);
      expect(await bundle.repositories.customFoods.listByUser('user-v2')).toEqual([]);
    } finally {
      await bundle.dbClient.close();
    }
  });
});
