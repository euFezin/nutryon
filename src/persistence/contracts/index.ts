import type { DailyHabitRepository } from './DailyHabitRepository';
import type { FoodCatalogRepository, FoodSearchOptions } from './FoodCatalogRepository';
import type { MealLogRepository } from './MealLogRepository';
import type { PreferencesRepository, UserPreferences } from './PreferencesRepository';
import type { ProfilePlanRepository } from './ProfilePlanRepository';
import type { SessionRepository } from './SessionRepository';
import type { UserRepository } from './UserRepository';

export type {
  DailyHabitRepository,
  FoodCatalogRepository,
  FoodSearchOptions,
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  SessionRepository,
  UserPreferences,
  UserRepository,
};

export interface PersistenceRepositories {
  users: UserRepository;
  profilePlans: ProfilePlanRepository;
  dailyHabits: DailyHabitRepository;
  mealLogs: MealLogRepository;
  session: SessionRepository;
  preferences: PreferencesRepository;
  foodCatalog: FoodCatalogRepository;
}
