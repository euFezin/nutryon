import {
  resolveNutritionQualityGoals,
  validateNutritionQualityGoals,
} from '@/domain/tracker/nutritionQualityValidators';
import type {
  NutritionQualityGoals,
  ResolvedNutritionQualityGoals,
} from '@/domain/types';
import type { PreferencesRepository } from '@/persistence/contracts';

export class NutritionQualityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NutritionQualityError';
  }
}

/**
 * Serviço leve para gerenciar referências informativas de qualidade nutricional
 * (fibras e sódio) isoladas por `userId` em `PreferencesRepository`.
 */
export class NutritionQualityService {
  private readonly preferences: PreferencesRepository;

  constructor(preferences: PreferencesRepository) {
    this.preferences = preferences;
  }

  async getGoals(userId: string): Promise<ResolvedNutritionQualityGoals> {
    const prefs = await this.preferences.getPreferences();
    return resolveNutritionQualityGoals(prefs.nutritionQualityGoalsByUser?.[userId]);
  }

  async saveGoals(
    userId: string,
    input: NutritionQualityGoals,
  ): Promise<ResolvedNutritionQualityGoals> {
    if (!userId.trim()) {
      throw new NutritionQualityError('Usuário inválido para salvar referências nutricionais.');
    }

    const validated = validateNutritionQualityGoals(input);
    if (validated.error || !validated.value) {
      throw new NutritionQualityError(
        validated.error ?? 'Referências nutricionais inválidas.',
      );
    }

    const prefs = await this.preferences.getPreferences();
    const nextMap = { ...(prefs.nutritionQualityGoalsByUser ?? {}) };

    if (validated.value.fiberTargetG === null && validated.value.sodiumLimitMg === null) {
      delete nextMap[userId];
    } else {
      nextMap[userId] = validated.value;
    }

    await this.preferences.savePreferences({
      ...prefs,
      nutritionQualityGoalsByUser: nextMap,
    });

    return resolveNutritionQualityGoals(nextMap[userId]);
  }

  async resetGoals(userId: string): Promise<ResolvedNutritionQualityGoals> {
    return this.saveGoals(userId, { fiberTargetG: null, sodiumLimitMg: null });
  }
}
