import type { User } from '@/domain/types';
import type { UserRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalUserRepository implements UserRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async findById(id: string): Promise<User | null> {
    return this.db.runTransaction(STORES.USERS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.USERS);
      const user = await requestToPromise<User | undefined>(store.get(id));
      return user ?? null;
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    return this.db.runTransaction(STORES.USERS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.USERS);
      const index = store.index('by_email');
      const user = await requestToPromise<User | undefined>(index.get(normalized));
      return user ?? null;
    });
  }

  async create(user: User): Promise<User> {
    const normalizedUser: User = {
      ...user,
      email: user.email.trim().toLowerCase(),
    };

    return this.db.runTransaction(STORES.USERS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.USERS);
      await requestToPromise(store.add(normalizedUser));
      return normalizedUser;
    });
  }

  async update(user: User): Promise<User> {
    const normalizedUser: User = {
      ...user,
      email: user.email.trim().toLowerCase(),
    };

    return this.db.runTransaction(STORES.USERS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.USERS);
      await requestToPromise(store.put(normalizedUser));
      return normalizedUser;
    });
  }

  async delete(id: string): Promise<void> {
    await this.db.runTransaction(STORES.USERS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.USERS);
      await requestToPromise(store.delete(id));
    });
  }
}
