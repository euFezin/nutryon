import type { CustomFoodRepository } from './CustomFoodRepository';
import type { DailyHabitRepository } from './DailyHabitRepository';
import type { FoodCatalogRepository, FoodSearchOptions } from './FoodCatalogRepository';
import type { MealLogRepository } from './MealLogRepository';
import type { PreferencesRepository, UserPreferences } from './PreferencesRepository';
import type { ProfilePlanRepository } from './ProfilePlanRepository';
import type { SavedMealRepository } from './SavedMealRepository';
import type { SessionRepository } from './SessionRepository';
import type { UserRepository } from './UserRepository';
import type { WeightRepository } from './WeightRepository';

export type {
  CustomFoodRepository,
  DailyHabitRepository,
  FoodCatalogRepository,
  FoodSearchOptions,
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  SavedMealRepository,
  SessionRepository,
  UserPreferences,
  UserRepository,
  WeightRepository,
};

export interface PersistenceRepositories {
  users: UserRepository;
  profilePlans: ProfilePlanRepository;
  dailyHabits: DailyHabitRepository;
  mealLogs: MealLogRepository;
  weightEntries: WeightRepository;
  customFoods: CustomFoodRepository;
  savedMeals: SavedMealRepository;
  session: SessionRepository;
  preferences: PreferencesRepository;
  foodCatalog: FoodCatalogRepository;
}
