import { useMemo, type ReactNode } from 'react';
import type { PersistenceRepositories } from '@/persistence/contracts';
import { createLocalPersistence } from '@/persistence/local/createLocalPersistence';
import { PersistenceContext } from './persistenceContext';

export interface PersistenceProviderProps {
  children: ReactNode;
  repositories?: PersistenceRepositories;
}

export function PersistenceProvider({ children, repositories }: PersistenceProviderProps) {
  const value = useMemo(() => {
    if (repositories) return repositories;
    return createLocalPersistence().repositories;
  }, [repositories]);

  return <PersistenceContext.Provider value={value}>{children}</PersistenceContext.Provider>;
}
