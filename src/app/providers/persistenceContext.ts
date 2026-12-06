import { createContext } from 'react';
import type { PersistenceRepositories } from '@/persistence/contracts';

export const PersistenceContext = createContext<PersistenceRepositories | null>(null);
