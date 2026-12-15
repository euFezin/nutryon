import type {
  UserBackupDomainSnapshot,
  UserDataBackupRepository,
} from '@/persistence/contracts';
import {
  IndexedDbClient,
  STORES,
  requestToPromise,
  type StoreName,
} from './indexedDbClient';

/**
 * Stores de domínio do usuário abrangidas pela transação atômica multi-store.
 * A store `users` (credenciais, hashes PBKDF2 e salts) é explicitamente excluída.
 */
export const BACKUP_TRANSACTION_STORES: readonly StoreName[] = [
  STORES.PROFILES,
  STORES.PLANS,
  STORES.MEAL_LOGS,
  STORES.DAILY_HABITS,
  STORES.WEIGHT_ENTRIES,
  STORES.CUSTOM_FOODS,
  STORES.SAVED_MEALS,
  STORES.EXERCISE_ENTRIES,
  STORES.CUSTOM_EXERCISES,
];

interface OwnedRecord {
  id: string;
  userId: string;
}

async function deleteAllOwnedFromStore(store: IDBObjectStore, userId: string): Promise<void> {
  const index = store.index('by_userId');
  const existing = await requestToPromise<OwnedRecord[]>(index.getAll(userId));
  for (const record of existing) {
    await requestToPromise(store.delete(record.id));
  }
}

async function putOwnedRecordsSafely<T extends OwnedRecord>(
  store: IDBObjectStore,
  userId: string,
  records: readonly T[],
  storeLabel: string,
): Promise<void> {
  for (const record of records) {
    if (record.userId !== userId) {
      throw new Error(
        `Violação de isolamento de usuário ao restaurar "${storeLabel}": registro não pertence à conta ativa.`,
      );
    }

    // Guarda defensiva contra colisão com registros de outra conta no mesmo navegador
    const existing = await requestToPromise<OwnedRecord | undefined>(store.get(record.id));
    if (existing && existing.userId !== userId) {
      throw new Error(
        `Conflito de identificador (${record.id}) em "${storeLabel}" pertencente a outra conta local.`,
      );
    }

    await requestToPromise(store.put(record));
  }
}

/**
 * Implementação local da restauração atômica de backup em uma única transação
 * multi-store `readwrite` do IndexedDB v4 (sem alterar o schema do banco).
 */
export class LocalUserDataBackupRepository implements UserDataBackupRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async replaceAllForUserAtomically(
    userId: string,
    snapshot: UserBackupDomainSnapshot,
  ): Promise<void> {
    await this.db.runTransaction([...BACKUP_TRANSACTION_STORES], 'readwrite', async (tx) => {
      try {
        const profilesStore = tx.objectStore(STORES.PROFILES);
        const plansStore = tx.objectStore(STORES.PLANS);
        const mealLogsStore = tx.objectStore(STORES.MEAL_LOGS);
        const habitsStore = tx.objectStore(STORES.DAILY_HABITS);
        const weightStore = tx.objectStore(STORES.WEIGHT_ENTRIES);
        const customFoodsStore = tx.objectStore(STORES.CUSTOM_FOODS);
        const savedMealsStore = tx.objectStore(STORES.SAVED_MEALS);
        const exerciseEntriesStore = tx.objectStore(STORES.EXERCISE_ENTRIES);
        const customExercisesStore = tx.objectStore(STORES.CUSTOM_EXERCISES);

        // 1. Remove exclusivamente os registros anteriores do `userId` nas 9 stores
        await requestToPromise(profilesStore.delete(userId));
        await deleteAllOwnedFromStore(plansStore, userId);
        await deleteAllOwnedFromStore(mealLogsStore, userId);
        await deleteAllOwnedFromStore(habitsStore, userId);
        await deleteAllOwnedFromStore(weightStore, userId);
        await deleteAllOwnedFromStore(customFoodsStore, userId);
        await deleteAllOwnedFromStore(savedMealsStore, userId);
        await deleteAllOwnedFromStore(exerciseEntriesStore, userId);
        await deleteAllOwnedFromStore(customExercisesStore, userId);

        // 2. Grava todos os registros restaurados dentro da mesma transação atômica
        if (snapshot.profile) {
          if (snapshot.profile.userId !== userId) {
            throw new Error(
              'Violação de isolamento de usuário ao restaurar perfil físico: userId divergente.',
            );
          }
          await requestToPromise(profilesStore.put(snapshot.profile));
        }

        await putOwnedRecordsSafely(plansStore, userId, snapshot.plans, STORES.PLANS);
        await putOwnedRecordsSafely(mealLogsStore, userId, snapshot.mealLogs, STORES.MEAL_LOGS);
        await putOwnedRecordsSafely(habitsStore, userId, snapshot.dailyHabits, STORES.DAILY_HABITS);
        await putOwnedRecordsSafely(
          weightStore,
          userId,
          snapshot.weightEntries,
          STORES.WEIGHT_ENTRIES,
        );
        await putOwnedRecordsSafely(
          customFoodsStore,
          userId,
          snapshot.customFoods,
          STORES.CUSTOM_FOODS,
        );
        await putOwnedRecordsSafely(
          savedMealsStore,
          userId,
          snapshot.savedMeals,
          STORES.SAVED_MEALS,
        );
        await putOwnedRecordsSafely(
          exerciseEntriesStore,
          userId,
          snapshot.exerciseEntries ?? [],
          STORES.EXERCISE_ENTRIES,
        );
        await putOwnedRecordsSafely(
          customExercisesStore,
          userId,
          snapshot.customExercises ?? [],
          STORES.CUSTOM_EXERCISES,
        );
      } catch (err) {
        // Garante rollback integral de todas as 9 stores em caso de qualquer erro na transação
        try {
          tx.abort();
        } catch {
          // A transação pode já ter sido abortada pelo próprio IndexedDB
        }
        throw err;
      }
    });
  }
}
