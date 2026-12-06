import type { AuthSession } from '@/domain/types';
import type { SessionRepository } from '@/persistence/contracts';

const SESSION_KEY = 'nutryon:v1:session';

function parseSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.userId === 'string' &&
      typeof parsed.persistAcrossRestarts === 'boolean' &&
      typeof parsed.createdAt === 'string'
    ) {
      return {
        userId: parsed.userId,
        persistAcrossRestarts: parsed.persistAcrossRestarts,
        createdAt: parsed.createdAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Gerencia a sessão local do Nutryon:
 * - persistAcrossRestarts = true: salva em localStorage (mantém login entre recarregamentos e reinicializações do navegador).
 * - persistAcrossRestarts = false: salva em sessionStorage (mantém login entre recarregamentos da aba, limpa ao encerrar o navegador).
 */
export class LocalSessionRepository implements SessionRepository {
  async getSession(): Promise<AuthSession | null> {
    const volatile = parseSession(window.sessionStorage.getItem(SESSION_KEY));
    if (volatile) return volatile;
    return parseSession(window.localStorage.getItem(SESSION_KEY));
  }

  async saveSession(session: AuthSession): Promise<void> {
    const serialized = JSON.stringify(session);
    if (session.persistAcrossRestarts) {
      window.sessionStorage.removeItem(SESSION_KEY);
      window.localStorage.setItem(SESSION_KEY, serialized);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
      window.sessionStorage.setItem(SESSION_KEY, serialized);
    }
  }

  async clearSession(): Promise<void> {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
  }
}
