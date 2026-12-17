import { calculateSuggestedWaterMl } from '@/domain/metabolic/calculator';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import {
  validateSleepHours,
  validateSteps,
  validateWaterMl,
  validateWaterSuggestionMl,
} from '@/domain/tracker/habitValidators';
import type { DailyHabitRecord, ISODateString } from '@/domain/types';
import type {
  DailyHabitRepository,
  PreferencesRepository,
  ProfilePlanRepository,
} from '@/persistence/contracts';

export class HabitValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HabitValidationError';
  }
}

const DEFAULT_WATER_SUGGESTION_ML = 2000;

export interface WaterSuggestionInfo {
  ml: number;
  source: 'custom' | 'weight_estimate' | 'default';
}

export class DailyHabitService {
  private readonly habits: DailyHabitRepository;
  private readonly profilePlans: ProfilePlanRepository;
  private readonly preferences: PreferencesRepository;
  private readonly pendingMutations = new Map<string, Promise<unknown>>();

  constructor(
    habits: DailyHabitRepository,
    profilePlans: ProfilePlanRepository,
    preferences: PreferencesRepository,
  ) {
    this.habits = habits;
    this.profilePlans = profilePlans;
    this.preferences = preferences;
  }

  private enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.pendingMutations.get(key) ?? Promise.resolve();
    const run = previous.catch(() => undefined).then(task);
    const tracker = run.finally(() => {
      if (this.pendingMutations.get(key) === tracker) {
        this.pendingMutations.delete(key);
      }
    });
    this.pendingMutations.set(key, tracker);
    return run;
  }

  private assertValidDate(date: ISODateString): void {
    if (!isValidISODate(date)) {
      throw new HabitValidationError('Data inválida. Use o formato AAAA-MM-DD.');
    }
  }

  async getByDate(userId: string, date: ISODateString): Promise<DailyHabitRecord> {
    this.assertValidDate(date);
    const existing = await this.habits.getByUserAndDate(userId, date);
    if (existing) {
      return existing;
    }

    return {
      id: `${userId}:${date}`,
      userId,
      date,
      waterMl: 0,
      sleepHours: null,
      steps: 0,
      updatedAt: new Date().toISOString(),
    };
  }

  async listHistory(userId: string, limit: number = 30): Promise<DailyHabitRecord[]> {
    const all = await this.habits.listByUser(userId);
    return all.slice(0, limit);
  }

  async setWaterMl(
    userId: string,
    date: ISODateString,
    waterMl: number,
  ): Promise<DailyHabitRecord> {
    this.assertValidDate(date);
    const rounded = Math.round(waterMl);
    const error = validateWaterMl(rounded);
    if (error) throw new HabitValidationError(error);

    return this.enqueue(`${userId}:${date}`, async () => {
      const current = await this.getByDate(userId, date);
      return this.habits.save({
        ...current,
        waterMl: rounded,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  async addWaterMl(
    userId: string,
    date: ISODateString,
    deltaMl: number,
  ): Promise<DailyHabitRecord> {
    this.assertValidDate(date);
    return this.enqueue(`${userId}:${date}`, async () => {
      const current = await this.getByDate(userId, date);
      const nextValue = Math.max(0, current.waterMl + Math.round(deltaMl));
      const error = validateWaterMl(nextValue);
      if (error) throw new HabitValidationError(error);

      return this.habits.save({
        ...current,
        waterMl: nextValue,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  async setSleepHours(
    userId: string,
    date: ISODateString,
    sleepHours: number | null,
  ): Promise<DailyHabitRecord> {
    this.assertValidDate(date);
    const normalized =
      sleepHours === null ? null : Math.round((Math.round(sleepHours * 60) / 60) * 10000) / 10000;
    const error = validateSleepHours(normalized);
    if (error) throw new HabitValidationError(error);

    return this.enqueue(`${userId}:${date}`, async () => {
      const current = await this.getByDate(userId, date);
      return this.habits.save({
        ...current,
        sleepHours: normalized,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  async setSteps(userId: string, date: ISODateString, steps: number): Promise<DailyHabitRecord> {
    this.assertValidDate(date);
    const rounded = Math.round(steps);
    const error = validateSteps(rounded);
    if (error) throw new HabitValidationError(error);

    return this.enqueue(`${userId}:${date}`, async () => {
      const current = await this.getByDate(userId, date);
      return this.habits.save({
        ...current,
        steps: rounded,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  async addSteps(
    userId: string,
    date: ISODateString,
    deltaSteps: number,
  ): Promise<DailyHabitRecord> {
    this.assertValidDate(date);
    return this.enqueue(`${userId}:${date}`, async () => {
      const current = await this.getByDate(userId, date);
      const nextValue = Math.max(0, current.steps + Math.round(deltaSteps));
      const error = validateSteps(nextValue);
      if (error) throw new HabitValidationError(error);

      return this.habits.save({
        ...current,
        steps: nextValue,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  async getWaterSuggestion(userId: string): Promise<WaterSuggestionInfo> {
    const [prefs, profile] = await Promise.all([
      this.preferences.getPreferences(),
      this.profilePlans.getProfileByUserId(userId),
    ]);

    const customFromPrefs = prefs.waterSuggestionByUser?.[userId];
    if (typeof customFromPrefs === 'number' && validateWaterSuggestionMl(customFromPrefs) === null) {
      return { ml: customFromPrefs, source: 'custom' };
    }

    if (profile?.waterGoalMl && validateWaterSuggestionMl(profile.waterGoalMl) === null) {
      return { ml: profile.waterGoalMl, source: 'weight_estimate' };
    }

    if (profile?.weightKg) {
      return { ml: calculateSuggestedWaterMl(profile.weightKg), source: 'weight_estimate' };
    }

    return { ml: DEFAULT_WATER_SUGGESTION_ML, source: 'default' };
  }

  async setWaterSuggestion(userId: string, suggestionMl: number): Promise<WaterSuggestionInfo> {
    const rounded = Math.round(suggestionMl);
    const error = validateWaterSuggestionMl(rounded);
    if (error) throw new HabitValidationError(error);

    const prefs = await this.preferences.getPreferences();
    await this.preferences.savePreferences({
      ...prefs,
      waterSuggestionByUser: {
        ...(prefs.waterSuggestionByUser ?? {}),
        [userId]: rounded,
      },
    });

    const profile = await this.profilePlans.getProfileByUserId(userId);
    if (profile) {
      await this.profilePlans.saveProfile({
        ...profile,
        waterGoalMl: rounded,
        updatedAt: new Date().toISOString(),
      });
    }

    return { ml: rounded, source: 'custom' };
  }
}
