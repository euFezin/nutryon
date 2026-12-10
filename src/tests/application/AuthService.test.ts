import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthError, AuthService } from '@/application/AuthService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('AuthService', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_auth_test_${crypto.randomUUID()}`);
    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('registra usuário, deriva senha com PBKDF2 e restaura sessão persistente', async () => {
    const user = await authService.register({
      name: '  Fernando   Lima ',
      email: 'Fernando@Example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    expect(user.name).toBe('Fernando Lima');
    expect(user.email).toBe('fernando@example.com');
    expect('password' in user).toBe(false);

    // Sessão persistente gravada em localStorage
    expect(window.localStorage.getItem('nutryon:v1:session')).not.toBeNull();
    expect(window.sessionStorage.getItem('nutryon:v1:session')).toBeNull();

    // Nova instância do serviço restaura o mesmo usuário (simula reload / restart)
    const freshService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const restored = await freshService.getCurrentUser();
    expect(restored?.id).toBe(user.id);
  });

  it('impede cadastro duplicado de e-mail', async () => {
    await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await expect(
      authService.register({
        name: 'Outra Alice',
        email: 'ALICE@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        acceptTerms: true,
        persistAcrossRestarts: false,
      }),
    ).rejects.toMatchObject({ code: 'EMAIL_IN_USE' } satisfies Partial<AuthError>);
  });

  it('autentica com sessão temporária (sessionStorage) e limpa ao fazer logout', async () => {
    await authService.register({
      name: 'Bruno',
      email: 'bruno@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    await authService.logout();

    await expect(authService.getCurrentUser()).resolves.toBeNull();

    await expect(
      authService.login({
        email: 'bruno@example.com',
        password: 'WrongPassword',
        persistAcrossRestarts: false,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

    const logged = await authService.login({
      email: 'BRUNO@example.com',
      password: 'Password123',
      persistAcrossRestarts: false,
    });

    expect(logged.email).toBe('bruno@example.com');
    expect(window.sessionStorage.getItem('nutryon:v1:session')).not.toBeNull();
    expect(window.localStorage.getItem('nutryon:v1:session')).toBeNull();
  });

  it('atualiza conta, bloqueia conflito de e-mail e troca senha com novo salt', async () => {
    const userA = await authService.register({
      name: 'Carla',
      email: 'carla@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await authService.register({
      name: 'Diego',
      email: 'diego@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await expect(
      authService.updateAccount({
        userId: userA.id,
        name: 'Carla Souza',
        email: 'diego@example.com',
      }),
    ).rejects.toMatchObject({ code: 'EMAIL_IN_USE' });

    const updated = await authService.updateAccount({
      userId: userA.id,
      name: 'Carla Souza',
      email: 'carla.souza@example.com',
    });
    expect(updated.name).toBe('Carla Souza');
    expect(updated.email).toBe('carla.souza@example.com');

    const storedBefore = await bundle.repositories.users.findById(userA.id);
    await authService.changePassword({
      userId: userA.id,
      currentPassword: 'Password123',
      newPassword: 'NewPassword456',
      confirmNewPassword: 'NewPassword456',
    });
    const storedAfter = await bundle.repositories.users.findById(userA.id);

    expect(storedAfter?.password.saltBase64).not.toBe(storedBefore?.password.saltBase64);

    await expect(
      authService.login({
        email: 'carla.souza@example.com',
        password: 'Password123',
        persistAcrossRestarts: true,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

    await expect(
      authService.login({
        email: 'carla.souza@example.com',
        password: 'NewPassword456',
        persistAcrossRestarts: true,
      }),
    ).resolves.toMatchObject({ id: userA.id });
  });

  it('exclui conta em cascata removendo apenas os dados do usuário excluído', async () => {
    const userA = await authService.register({
      name: 'Usuário A',
      email: 'a@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const userB = await authService.register({
      name: 'Usuário B',
      email: 'b@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await bundle.repositories.dailyHabits.save({
      id: 'h-a',
      userId: userA.id,
      date: '2026-12-05',
      waterMl: 2000,
      sleepHours: 7,
      steps: 6000,
      updatedAt: '2026-12-05T10:00:00.000Z',
    });
    await bundle.repositories.dailyHabits.save({
      id: 'h-b',
      userId: userB.id,
      date: '2026-12-05',
      waterMl: 1500,
      sleepHours: 8,
      steps: 9000,
      updatedAt: '2026-12-05T10:00:00.000Z',
    });

    await expect(
      authService.deleteAccount({ userId: userA.id, currentPassword: 'WrongPassword' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

    await authService.deleteAccount({ userId: userA.id, currentPassword: 'Password123' });

    expect(await bundle.repositories.users.findById(userA.id)).toBeNull();
    expect(await bundle.repositories.dailyHabits.listByUser(userA.id)).toEqual([]);
    expect(await bundle.repositories.users.findById(userB.id)).not.toBeNull();
    expect((await bundle.repositories.dailyHabits.listByUser(userB.id)).length).toBe(1);
    expect(await authService.getCurrentUser()).toBeNull();
  });

  it('preserva preferências existentes (água e metas de peso) ao realizar login e novo cadastro', async () => {
    const userA = await authService.register({
      name: 'Helena',
      email: 'helena@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await bundle.repositories.preferences.savePreferences({
      rememberSessionDefault: true,
      waterSuggestionByUser: { [userA.id]: 2850 },
      weightGoalsByUser: {
        [userA.id]: { initialWeightKg: 74, targetWeightKg: 68 },
      },
    });

    await authService.logout();
    await authService.login({
      email: 'helena@example.com',
      password: 'Password123',
      persistAcrossRestarts: false,
    });

    const prefsAfterLogin = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfterLogin.rememberSessionDefault).toBe(false);
    expect(prefsAfterLogin.waterSuggestionByUser?.[userA.id]).toBe(2850);
    expect(prefsAfterLogin.weightGoalsByUser?.[userA.id]).toEqual({
      initialWeightKg: 74,
      targetWeightKg: 68,
    });

    // Cadastrar outra conta no mesmo navegador também não pode sobrescrever preferências de userA
    await authService.logout();
    await authService.register({
      name: 'Igor',
      email: 'igor@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const prefsAfterSecondRegister = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfterSecondRegister.rememberSessionDefault).toBe(true);
    expect(prefsAfterSecondRegister.waterSuggestionByUser?.[userA.id]).toBe(2850);
    expect(prefsAfterSecondRegister.weightGoalsByUser?.[userA.id]).toEqual({
      initialWeightKg: 74,
      targetWeightKg: 68,
    });
  });
});
