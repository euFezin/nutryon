import { useContext } from 'react';
import type { PersistenceRepositories } from '@/persistence/contracts';
import { PersistenceContext } from './persistenceContext';

export function useRepositories(): PersistenceRepositories {
  const ctx = useContext(PersistenceContext);
  if (!ctx) {
    throw new Error('useRepositories deve ser usado dentro de PersistenceProvider.');
  }
  return ctx;
}
