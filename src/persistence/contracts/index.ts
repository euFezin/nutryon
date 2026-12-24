import type { AiFoodCatalogRepository, AiSearchResult } from './AiFoodCatalogRepository';
import type { CustomExerciseRepository } from './CustomExerciseRepository';
import type { CustomFoodRepository } from './CustomFoodRepository';
import type { DailyHabitRepository } from './DailyHabitRepository';
import type { ExerciseRepository } from './ExerciseRepository';
import type { FoodCatalogRepository, FoodSearchOptions, TacoSearchResult } from './FoodCatalogRepository';
import type { MealLogRepository } from './MealLogRepository';
import type {
  PreferencesRepository,
  ToastPreferenceMode,
  UserPreferences,
  UserUiPreferences,
} from './PreferencesRepository';
import type { ProfilePlanRepository } from './ProfilePlanRepository';
import type { SavedMealRepository } from './SavedMealRepository';
import type { SessionRepository } from './SessionRepository';
import type { TbcaCatalogRepository, TbcaSearchResult } from './TbcaCatalogRepository';
import type { TnibFoodCatalogRepository, TnibSearchResult } from './TnibFoodCatalogRepository';
import type {
  UserBackupDomainSnapshot,
  UserDataBackupRepository,
} from './UserDataBackupRepository';
import type { UserRepository } from './UserRepository';
import type { WeightRepository } from './WeightRepository';

export type {
  AiFoodCatalogRepository,
  AiSearchResult,
  CustomExerciseRepository,
  CustomFoodRepository,
  DailyHabitRepository,
  ExerciseRepository,
  FoodCatalogRepository,
  FoodSearchOptions,
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  SavedMealRepository,
  SessionRepository,
  TacoSearchResult,
  TbcaCatalogRepository,
  TbcaSearchResult,
  TnibFoodCatalogRepository,
  TnibSearchResult,
  ToastPreferenceMode,
  UserBackupDomainSnapshot,
  UserDataBackupRepository,
  UserPreferences,
  UserRepository,
  UserUiPreferences,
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
  exerciseEntries: ExerciseRepository;
  customExercises: CustomExerciseRepository;
  userDataBackup: UserDataBackupRepository;
  session: SessionRepository;
  preferences: PreferencesRepository;
  foodCatalog: FoodCatalogRepository;
  tbcaCatalog: TbcaCatalogRepository;
  aiCatalog?: AiFoodCatalogRepository;
  tnibCatalog?: TnibFoodCatalogRepository;
}
