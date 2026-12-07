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

function seedLegacyV3Database(dbName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 3);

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
      const customFoodStore = db.createObjectStore('custom_foods', { keyPath: 'id' });
      customFoodStore.createIndex('by_userId', 'userId', { unique: false });
    };

    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(['weight_entries', 'custom_foods'], 'readwrite');
      tx.objectStore('weight_entries').put({
        id: 'w-v3',
        userId: 'user-v3',
        date: '2026-12-07',
        weightKg: 76.2,
        notes: 'Registro v3',
        createdAt: '2026-12-07T08:00:00.000Z',
        updatedAt: '2026-12-07T08:00:00.000Z',
      });
      tx.objectStore('custom_foods').put({
        id: 'custom-v3',
        userId: 'user-v3',
        name: 'Whey v3',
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
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };

    req.onerror = () => reject(req.error);
  });
}

describe('IndexedDB migrations (v1 -> v4 e v3 -> v4)', () => {
  it('migra banco v1 preservando registros legados e adicionando weight_entries, custom_foods e saved_meals', async () => {
    const dbName = `nutryon_migration_v1_v4_${crypto.randomUUID()}`;
    await seedLegacyV1Database(dbName);

    const bundle = createLocalPersistence(dbName);
    try {
      const legacyHabit = await bundle.repositories.dailyHabits.getByUserAndDate(
        'user-v1',
        '2026-12-06',
      );
      expect(legacyHabit?.waterMl).toBe(2250);

      await bundle.repositories.savedMeals.save({
        id: 'saved-meal-1',
        userId: 'user-v1',
        name: 'Café padrão',
        notes: null,
        items: [
          {
            id: 'item-1',
            foodId: 'taco-1',
            foodSource: 'taco',
            foodName: 'Arroz, integral, cozido',
            grams: 100,
            snapshotPer100g: { kcal: 124, proteinG: 2.6, carbsG: 25.8, fatG: 1 },
          },
        ],
        createdAt: '2026-12-07T10:00:00.000Z',
        updatedAt: '2026-12-07T10:00:00.000Z',
      });
      expect((await bundle.repositories.savedMeals.listByUser('user-v1')).length).toBe(1);
    } finally {
      await bundle.dbClient.close();
    }
  });

  it('migra banco v3 preservando peso e alimentos personalizados e adicionando saved_meals', async () => {
    const dbName = `nutryon_migration_v3_v4_${crypto.randomUUID()}`;
    await seedLegacyV3Database(dbName);

    const bundle = createLocalPersistence(dbName);
    try {
      const legacyWeight = await bundle.repositories.weightEntries.getByUserAndDate(
        'user-v3',
        '2026-12-07',
      );
      expect(legacyWeight?.weightKg).toBe(76.2);

      const legacyFoods = await bundle.repositories.customFoods.listByUser('user-v3');
      expect(legacyFoods).toHaveLength(1);
      expect(legacyFoods[0].name).toBe('Whey v3');

      expect(await bundle.repositories.savedMeals.listByUser('user-v3')).toEqual([]);
    } finally {
      await bundle.dbClient.close();
    }
  });
});
