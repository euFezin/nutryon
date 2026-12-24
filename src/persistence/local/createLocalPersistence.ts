import type { PersistenceRepositories } from '@/persistence/contracts';
import { AiFoodRepository } from './AiFoodRepository';
import { IndexedDbClient, NUTRYON_DB_NAME } from './indexedDbClient';
import { LocalCustomExerciseRepository } from './LocalCustomExerciseRepository';
import { LocalCustomFoodRepository } from './LocalCustomFoodRepository';
import { LocalDailyHabitRepository } from './LocalDailyHabitRepository';
import { LocalExerciseRepository } from './LocalExerciseRepository';
import { LocalMealLogRepository } from './LocalMealLogRepository';
import { LocalPreferencesRepository } from './LocalPreferencesRepository';
import { LocalProfilePlanRepository } from './LocalProfilePlanRepository';
import { LocalSavedMealRepository } from './LocalSavedMealRepository';
import { LocalSessionRepository } from './LocalSessionRepository';
import { LocalUserDataBackupRepository } from './LocalUserDataBackupRepository';
import { LocalUserRepository } from './LocalUserRepository';
import { LocalWeightRepository } from './LocalWeightRepository';
import { TacoFoodRepository } from './TacoFoodRepository';
import { TbcaFoodRepository } from './TbcaFoodRepository';
import { TnibFoodRepository } from './TnibFoodRepository';

export interface LocalPersistenceBundle {
  repositories: PersistenceRepositories;
  dbClient: IndexedDbClient;
}

/**
 * Fábrica única da camada de persistência local (v1).
 * Na evolução futura para API + SQL, basta criar uma fábrica `createHttpPersistence`
 * implementando o mesmo contrato `PersistenceRepositories`.
 */
export function createLocalPersistence(dbName: string = NUTRYON_DB_NAME): LocalPersistenceBundle {
  const dbClient = new IndexedDbClient(dbName);

  const repositories: PersistenceRepositories = {
    users: new LocalUserRepository(dbClient),
    profilePlans: new LocalProfilePlanRepository(dbClient),
    dailyHabits: new LocalDailyHabitRepository(dbClient),
    mealLogs: new LocalMealLogRepository(dbClient),
    weightEntries: new LocalWeightRepository(dbClient),
    customFoods: new LocalCustomFoodRepository(dbClient),
    savedMeals: new LocalSavedMealRepository(dbClient),
    exerciseEntries: new LocalExerciseRepository(dbClient),
    customExercises: new LocalCustomExerciseRepository(dbClient),
    userDataBackup: new LocalUserDataBackupRepository(dbClient),
    session: new LocalSessionRepository(),
    preferences: new LocalPreferencesRepository(),
    foodCatalog: new TacoFoodRepository(),
    tbcaCatalog: new TbcaFoodRepository(),
    aiCatalog: new AiFoodRepository(),
    tnibCatalog: new TnibFoodRepository(),
  };

  return { repositories, dbClient };
}
