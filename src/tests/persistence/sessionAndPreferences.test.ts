import { beforeEach, describe, expect, it } from 'vitest';
import { LocalPreferencesRepository } from '@/persistence/local/LocalPreferencesRepository';
import { LocalSessionRepository } from '@/persistence/local/LocalSessionRepository';

describe('LocalSessionRepository & LocalPreferencesRepository', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('persiste sessão em localStorage quando persistAcrossRestarts = true', async () => {
    const repo = new LocalSessionRepository();

    await repo.saveSession({
      userId: 'user-1',
      persistAcrossRestarts: true,
      createdAt: '2026-12-05T12:00:00.000Z',
    });

    expect(window.localStorage.getItem('nutryon:v1:session')).not.toBeNull();
    expect(window.sessionStorage.getItem('nutryon:v1:session')).toBeNull();

    const loaded = await repo.getSession();
    expect(loaded?.userId).toBe('user-1');
    expect(loaded?.persistAcrossRestarts).toBe(true);
  });

  it('persiste sessão apenas em sessionStorage quando persistAcrossRestarts = false', async () => {
    const repo = new LocalSessionRepository();

    await repo.saveSession({
      userId: 'user-1',
      persistAcrossRestarts: true,
      createdAt: '2026-12-05T12:00:00.000Z',
    });

    await repo.saveSession({
      userId: 'user-2',
      persistAcrossRestarts: false,
      createdAt: '2026-12-05T13:00:00.000Z',
    });

    expect(window.localStorage.getItem('nutryon:v1:session')).toBeNull();
    expect(window.sessionStorage.getItem('nutryon:v1:session')).not.toBeNull();

    const loaded = await repo.getSession();
    expect(loaded?.userId).toBe('user-2');
    expect(loaded?.persistAcrossRestarts).toBe(false);
  });

  it('limpa ambos os storages ao encerrar sessão e tolera JSON corrompido', async () => {
    const repo = new LocalSessionRepository();
    window.localStorage.setItem('nutryon:v1:session', '{corrompido');

    await expect(repo.getSession()).resolves.toBeNull();

    await repo.saveSession({
      userId: 'user-3',
      persistAcrossRestarts: true,
      createdAt: '2026-12-05T14:00:00.000Z',
    });
    await repo.clearSession();

    await expect(repo.getSession()).resolves.toBeNull();
  });

  it('lê preferências padrão e salva alterações em localStorage', async () => {
    const repo = new LocalPreferencesRepository();

    await expect(repo.getPreferences()).resolves.toEqual({ rememberSessionDefault: true });

    await repo.savePreferences({ rememberSessionDefault: false });
    await expect(repo.getPreferences()).resolves.toEqual({ rememberSessionDefault: false });
  });
});
