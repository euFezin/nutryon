import type { NutritionPlan, PhysicalProfile } from '@/domain/types';
import type { ProfilePlanRepository } from '@/persistence/contracts';
import { IndexedDbClient, STORES, requestToPromise } from './indexedDbClient';

export class LocalProfilePlanRepository implements ProfilePlanRepository {
  private readonly db: IndexedDbClient;

  constructor(db: IndexedDbClient) {
    this.db = db;
  }

  async getProfileByUserId(userId: string): Promise<PhysicalProfile | null> {
    return this.db.runTransaction(STORES.PROFILES, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.PROFILES);
      const profile = await requestToPromise<PhysicalProfile | undefined>(store.get(userId));
      return profile ?? null;
    });
  }

  async saveProfile(profile: PhysicalProfile): Promise<PhysicalProfile> {
    return this.db.runTransaction(STORES.PROFILES, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.PROFILES);
      await requestToPromise(store.put(profile));
      return profile;
    });
  }

  async listPlansByUserId(userId: string): Promise<NutritionPlan[]> {
    return this.db.runTransaction(STORES.PLANS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.PLANS);
      const index = store.index('by_userId');
      const plans = await requestToPromise<NutritionPlan[]>(index.getAll(userId));
      return plans.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }

  async getActivePlanByUserId(userId: string): Promise<NutritionPlan | null> {
    const plans = await this.listPlansByUserId(userId);
    return plans[0] ?? null;
  }

  async savePlan(plan: NutritionPlan): Promise<NutritionPlan> {
    return this.db.runTransaction(STORES.PLANS, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORES.PLANS);
      await requestToPromise(store.put(plan));
      return plan;
    });
  }

  async deleteAllByUserId(userId: string): Promise<void> {
    await this.db.runTransaction([STORES.PROFILES, STORES.PLANS], 'readwrite', async (tx) => {
      const profileStore = tx.objectStore(STORES.PROFILES);
      await requestToPromise(profileStore.delete(userId));

      const planStore = tx.objectStore(STORES.PLANS);
      const index = planStore.index('by_userId');
      const plans = await requestToPromise<NutritionPlan[]>(index.getAll(userId));
      for (const plan of plans) {
        await requestToPromise(planStore.delete(plan.id));
      }
    });
  }
}
