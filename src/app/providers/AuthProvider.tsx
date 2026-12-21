import { startTransition, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AuthService,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type LoginInput,
  type RegisterInput,
  type UpdateAccountInput,
} from '@/application/AuthService';
import type { PublicUser } from '@/domain/types';
import { AuthContext, type AuthContextValue } from './authContext';
import { useRepositories } from './useRepositories';

export interface AuthProviderProps {
  children: ReactNode;
  pbkdf2Iterations?: number;
}

export function AuthProvider({ children, pbkdf2Iterations }: AuthProviderProps) {
  const repositories = useRepositories();
  const authService = useMemo(
    () => new AuthService(repositories, { pbkdf2Iterations }),
    [repositories, pbkdf2Iterations],
  );

  const [user, setUser] = useState<PublicUser | null>(null);
  const [persistAcrossRestarts, setPersistAcrossRestarts] = useState(true);
  const [rememberSessionDefault, setRememberSessionDefault] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const [currentUser, sessionInfo, rememberDefault] = await Promise.all([
          authService.getCurrentUser(),
          authService.getSessionInfo(),
          authService.getRememberSessionDefault(),
        ]);

        if (!active) return;

        setUser(currentUser);
        setRememberSessionDefault(rememberDefault);
        setPersistAcrossRestarts(sessionInfo?.persistAcrossRestarts ?? rememberDefault);
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [authService]);

  const register = useCallback(
    async (input: RegisterInput) => {
      const created = await authService.register(input);
      setUser(created);
      setPersistAcrossRestarts(input.persistAcrossRestarts);
      setRememberSessionDefault(input.persistAcrossRestarts);
      return created;
    },
    [authService],
  );

  const login = useCallback(
    async (input: LoginInput) => {
      const authenticated = await authService.login(input);
      setUser(authenticated);
      setPersistAcrossRestarts(input.persistAcrossRestarts);
      setRememberSessionDefault(input.persistAcrossRestarts);
      return authenticated;
    },
    [authService],
  );

  const logout = useCallback(
    async (onAfterClear?: () => void) => {
      await authService.logout();
      startTransition(() => {
        if (typeof onAfterClear === 'function') {
          onAfterClear();
        }
        setUser(null);
      });
    },
    [authService],
  );

  const updateAccount = useCallback(
    async (input: Omit<UpdateAccountInput, 'userId'>) => {
      if (!user) {
        throw new Error('Usuário não autenticado.');
      }
      const updated = await authService.updateAccount({ ...input, userId: user.id });
      setUser(updated);
      return updated;
    },
    [authService, user],
  );

  const changePassword = useCallback(
    async (input: Omit<ChangePasswordInput, 'userId'>) => {
      if (!user) {
        throw new Error('Usuário não autenticado.');
      }
      await authService.changePassword({ ...input, userId: user.id });
    },
    [authService, user],
  );

  const deleteAccount = useCallback(
    async (input: Omit<DeleteAccountInput, 'userId'>) => {
      if (!user) {
        throw new Error('Usuário não autenticado.');
      }
      await authService.deleteAccount({ ...input, userId: user.id });
      setUser(null);
    },
    [authService, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      persistAcrossRestarts,
      rememberSessionDefault,
      register,
      login,
      logout,
      updateAccount,
      changePassword,
      deleteAccount,
    }),
    [
      user,
      isLoading,
      persistAcrossRestarts,
      rememberSessionDefault,
      register,
      login,
      logout,
      updateAccount,
      changePassword,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
