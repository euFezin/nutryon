import type { AuthSession } from '@/domain/types';

export interface SessionRepository {
  getSession(): Promise<AuthSession | null>;
  saveSession(session: AuthSession): Promise<void>;
  clearSession(): Promise<void>;
}
