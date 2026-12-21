import type { PersistenceRepositories } from '@/persistence/contracts';

export const ONBOARDING_STATUS_UPDATED_EVENT = 'nutryon:onboarding-updated';

export function notifyOnboardingStatusUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(ONBOARDING_STATUS_UPDATED_EVENT));
}

export type OnboardingRepositories = Pick<
  PersistenceRepositories,
  | 'preferences'
  | 'profilePlans'
  | 'mealLogs'
  | 'dailyHabits'
  | 'exerciseEntries'
  | 'weightEntries'
>;

/**
 * Determina se uma conta autenticada deve passar pelo fluxo guiado de onboarding.
 * Contas existentes com `onboardingCompleted === true` ou qualquer registro prévio
 * de perfil, plano, refeições, hábitos, exercícios ou peso são liberadas direto ao Painel.
 */
export class OnboardingStatusService {
  private readonly repos: OnboardingRepositories;

  constructor(repos: OnboardingRepositories) {
    this.repos = repos;
  }

  async resolveOnboardingRequired(userId: string): Promise<boolean> {
    const prefs = await this.repos.preferences.getPreferences();
    if (prefs.uiPreferencesByUser?.[userId]?.onboardingCompleted === true) {
      return false;
    }

    const [profile, activePlan, meals, habits, exercises, weights] = await Promise.all([
      this.repos.profilePlans.getProfileByUserId(userId),
      this.repos.profilePlans.getActivePlanByUserId(userId),
      this.repos.mealLogs.listByUser(userId),
      this.repos.dailyHabits.listByUser(userId),
      this.repos.exerciseEntries.listByUser(userId),
      this.repos.weightEntries.listByUser(userId),
    ]);

    const hasPriorData =
      profile !== null ||
      activePlan !== null ||
      meals.length > 0 ||
      habits.length > 0 ||
      exercises.length > 0 ||
      weights.length > 0;

    if (hasPriorData) {
      await this.repos.preferences.savePreferences({
        ...prefs,
        uiPreferencesByUser: {
          ...(prefs.uiPreferencesByUser ?? {}),
          [userId]: {
            ...(prefs.uiPreferencesByUser?.[userId] ?? {}),
            onboardingCompleted: true,
          },
        },
      });
      return false;
    }

    return true;
  }
}
