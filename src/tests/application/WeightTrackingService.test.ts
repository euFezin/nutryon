import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import {
  WeightTrackingError,
  WeightTrackingService,
} from '@/application/WeightTrackingService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('WeightTrackingService', () => {
  let bundle: LocalPersistenceBundle;
  let service: WeightTrackingService;
  let authService: AuthService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_weight_test_${crypto.randomUUID()}`);
    service = new WeightTrackingService(
      bundle.repositories.weightEntries,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('registra, atualiza mesma data sem duplicar, salva metas e isola entre usuários', async () => {
    const first = await service.recordWeight('user-1', {
      date: '2026-12-05',
      weightKg: 79.4,
      notes: 'Manhã',
    });
    const updated = await service.recordWeight('user-1', {
      date: '2026-12-05',
      weightKg: 79.1,
      notes: 'Corrigido',
    });

    expect(updated.id).toBe(first.id);
    expect(updated.weightKg).toBe(79.1);
    expect((await service.listEntries('user-1')).length).toBe(1);
    expect((await service.listEntries('user-2')).length).toBe(0);

    await service.saveGoals('user-1', { initialWeightKg: 82.0, targetWeightKg: 75.0 });
    const overview = await service.getOverview('user-1');

    expect(overview.goals).toEqual({ initialWeightKg: 82.0, targetWeightKg: 75.0 });
    expect(overview.summary.differenceToGoalKg).toBe(4.1);
    expect((await service.getGoals('user-2')).targetWeightKg).toBeNull();
  });

  it('impede exclusão de registro de outro usuário e remove tudo em cascata ao excluir conta', async () => {
    const userA = await authService.register({
      name: 'User A',
      email: 'a@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'User B',
      email: 'b@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const entryA = await service.recordWeight(userA.id, {
      date: '2026-12-07',
      weightKg: 74.5,
    });
    await service.recordWeight(userB.id, {
      date: '2026-12-07',
      weightKg: 63.0,
    });
    await service.saveGoals(userA.id, { initialWeightKg: 78, targetWeightKg: 72 });

    await expect(service.deleteEntry(userB.id, entryA.id)).rejects.toBeInstanceOf(
      WeightTrackingError,
    );

    await authService.deleteAccount({ userId: userA.id, currentPassword: 'Password123' });

    expect(await service.listEntries(userA.id)).toEqual([]);
    expect((await service.getGoals(userA.id)).targetWeightKg).toBeNull();
    expect((await service.listEntries(userB.id)).length).toBe(1);
  });
});
