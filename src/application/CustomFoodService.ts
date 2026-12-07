import {
  validateAndNormalizeCustomFood,
  type CustomFoodDraftInput,
} from '@/domain/tracker/customFoodValidators';
import { normalizeSearchText } from '@/domain/tracker/tacoCalculator';
import type { CustomFood } from '@/domain/types';
import type { CustomFoodRepository } from '@/persistence/contracts';

export class CustomFoodError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CustomFoodError';
  }
}

export class CustomFoodService {
  private readonly repository: CustomFoodRepository;

  constructor(repository: CustomFoodRepository) {
    this.repository = repository;
  }

  async listByUser(userId: string): Promise<CustomFood[]> {
    return this.repository.listByUser(userId);
  }

  async searchByUser(userId: string, query?: string, category?: string): Promise<CustomFood[]> {
    const all = await this.repository.listByUser(userId);
    const normalizedQuery = query ? normalizeSearchText(query) : '';
    const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
    const targetCategory = category?.trim() || '';

    return all.filter((food) => {
      if (targetCategory && food.category !== targetCategory) {
        return false;
      }
      if (tokens.length === 0) return true;

      const blob = normalizeSearchText(
        `${food.name} ${food.brandOrNotes ?? ''} ${food.category} ${food.servingLabel ?? ''}`,
      );
      return tokens.every((token) => blob.includes(token));
    });
  }

  async create(userId: string, input: CustomFoodDraftInput): Promise<CustomFood> {
    const validated = validateAndNormalizeCustomFood(input);
    if (validated.error || !validated.data) {
      throw new CustomFoodError(validated.error ?? 'Dados do alimento personalizados inválidos.');
    }

    const now = new Date().toISOString();
    const food: CustomFood = {
      id: `custom-${crypto.randomUUID()}`,
      userId,
      ...validated.data,
      createdAt: now,
      updatedAt: now,
    };

    return this.repository.save(food);
  }

  async update(userId: string, foodId: string, input: CustomFoodDraftInput): Promise<CustomFood> {
    const existing = await this.repository.getById(foodId);
    if (!existing || existing.userId !== userId) {
      throw new CustomFoodError('Alimento personalizado não encontrado.');
    }

    const validated = validateAndNormalizeCustomFood(input);
    if (validated.error || !validated.data) {
      throw new CustomFoodError(validated.error ?? 'Dados do alimento personalizados inválidos.');
    }

    const updated: CustomFood = {
      ...existing,
      ...validated.data,
      updatedAt: new Date().toISOString(),
    };

    return this.repository.save(updated);
  }

  async delete(userId: string, foodId: string): Promise<void> {
    const existing = await this.repository.getById(foodId);
    if (!existing || existing.userId !== userId) {
      throw new CustomFoodError('Alimento personalizado não encontrado.');
    }

    await this.repository.deleteById(foodId);
  }
}
