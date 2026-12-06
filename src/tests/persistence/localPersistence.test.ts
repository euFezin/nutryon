import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DailyHabitRecord, DailyMealLog, NutritionPlan, PhysicalProfile, User } from '@/domain/types';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';
import { hashPasswordPbkdf2 } from '@/persistence/local/passwordCrypto';

async function makeUser(id: string, email: string): Promise<User> {
  const now = new Date().toISOString();
  return {
    id,
    name: `Usuário ${id}`,
    email,
    password: await hashPasswordPbkdf2('Senha123!', 1_000),
    termsAcceptedAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

describe('LocalPersistence (IndexedDB)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    bundle = createLocalPersistence(`nutryon_test_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('cria, consulta por e-mail normalizado e impede duplicidade de e-mail', async () => {
    const user = await makeUser('user-1', 'Alice@Example.com');
    await bundle.repositories.users.create(user);

    const byEmail = await bundle.repositories.users.findByEmail('  alice@example.com ');
    expect(byEmail?.id).toBe('user-1');
    expect(byEmail?.email).toBe('alice@example.com');

    const duplicate = await makeUser('user-2', 'ALICE@example.com');
    await expect(bundle.repositories.users.create(duplicate)).rejects.toThrow();
  });

  it('isola perfis, planos, hábitos e refeições entre usuários distintos', async () => {
    const { profilePlans, dailyHabits, mealLogs } = bundle.repositories;

    const profileA: PhysicalProfile = {
      id: 'prof-a',
      userId: 'user-a',
      sex: 'male',
      ageYears: 28,
      weightKg: 78,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'cutting',
      targetWeightKg: 72,
      waterGoalMl: 2750,
      updatedAt: '2026-12-05T10:00:00.000Z',
    };

    const profileB: PhysicalProfile = {
      id: 'prof-b',
      userId: 'user-b',
      sex: 'female',
      ageYears: 25,
      weightKg: 60,
      heightCm: 165,
      activityLevel: 'light',
      goal: 'maintenance',
      targetWeightKg: null,
      waterGoalMl: 2100,
      updatedAt: '2026-12-05T10:00:00.000Z',
    };

    await profilePlans.saveProfile(profileA);
    await profilePlans.saveProfile(profileB);

    const planOld: NutritionPlan = {
      id: 'plan-1',
      userId: 'user-a',
      name: 'Manutenção',
      goal: 'maintenance',
      strategyKey: 'maintenance',
      bmrKcal: 1758,
      tdeeKcal: 2725,
      targetCalories: 2725,
      proteinG: 140,
      carbsG: 390,
      fatG: 67,
      explanation: 'Plano inicial',
      createdAt: '2026-12-01T10:00:00.000Z',
    };

    const planNew: NutritionPlan = {
      ...planOld,
      id: 'plan-2',
      name: 'Cutting Controlado',
      goal: 'cutting',
      strategyKey: 'cutting_controlled',
      targetCalories: 2316,
      createdAt: '2026-12-05T10:00:00.000Z',
    };

    await profilePlans.savePlan(planOld);
    await profilePlans.savePlan(planNew);

    const habitA: DailyHabitRecord = {
      id: 'habit-a-1',
      userId: 'user-a',
      date: '2026-12-05',
      waterMl: 2000,
      sleepHours: 7.5,
      steps: 8500,
      updatedAt: '2026-12-05T12:00:00.000Z',
    };

    const habitB: DailyHabitRecord = {
      id: 'habit-b-1',
      userId: 'user-b',
      date: '2026-12-05',
      waterMl: 1250,
      sleepHours: 8,
      steps: 4200,
      updatedAt: '2026-12-05T12:00:00.000Z',
    };

    await dailyHabits.save(habitA);
    await dailyHabits.save(habitB);

    const mealA: DailyMealLog = {
      id: 'meal-a-1',
      userId: 'user-a',
      date: '2026-12-05',
      meals: [{ id: 'm1', name: 'Café da manhã', slot: 'breakfast', items: [] }],
      updatedAt: '2026-12-05T12:00:00.000Z',
    };

    const mealB: DailyMealLog = {
      id: 'meal-b-1',
      userId: 'user-b',
      date: '2026-12-05',
      meals: [{ id: 'm2', name: 'Almoço', slot: 'lunch', items: [] }],
      updatedAt: '2026-12-05T12:00:00.000Z',
    };

    await mealLogs.save(mealA);
    await mealLogs.save(mealB);

    expect((await profilePlans.getActivePlanByUserId('user-a'))?.id).toBe('plan-2');
    expect(await profilePlans.getActivePlanByUserId('user-b')).toBeNull();
    expect((await dailyHabits.getByUserAndDate('user-a', '2026-12-05'))?.steps).toBe(8500);
    expect((await dailyHabits.getByUserAndDate('user-b', '2026-12-05'))?.steps).toBe(4200);
    expect((await mealLogs.getByUserAndDate('user-a', '2026-12-05'))?.meals[0].name).toBe(
      'Café da manhã',
    );

    // Exclusão em cascata do usuário A não afeta o usuário B
    await profilePlans.deleteAllByUserId('user-a');
    await dailyHabits.deleteAllByUserId('user-a');
    await mealLogs.deleteAllByUserId('user-a');

    expect(await profilePlans.getProfileByUserId('user-a')).toBeNull();
    expect(await profilePlans.listPlansByUserId('user-a')).toEqual([]);
    expect(await dailyHabits.listByUser('user-a')).toEqual([]);
    expect(await mealLogs.listByUser('user-a')).toEqual([]);

    expect((await profilePlans.getProfileByUserId('user-b'))?.weightKg).toBe(60);
    expect((await dailyHabits.listByUser('user-b')).length).toBe(1);
    expect((await mealLogs.listByUser('user-b')).length).toBe(1);
  });
});
