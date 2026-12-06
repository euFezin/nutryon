import type { NutritionPlan, PhysicalProfile } from '@/domain/types';

export interface ProfilePlanRepository {
  getProfileByUserId(userId: string): Promise<PhysicalProfile | null>;
  saveProfile(profile: PhysicalProfile): Promise<PhysicalProfile>;
  getActivePlanByUserId(userId: string): Promise<NutritionPlan | null>;
  listPlansByUserId(userId: string): Promise<NutritionPlan[]>;
  savePlan(plan: NutritionPlan): Promise<NutritionPlan>;
  deleteAllByUserId(userId: string): Promise<void>;
}
