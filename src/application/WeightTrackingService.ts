import { isValidISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString, WeightEntry, WeightGoals } from '@/domain/types';
import {
  buildWeightSeries,
  calculateWeightSummary,
  normalizeWeightNotes,
  validateWeightKg,
  validateWeightNotes,
  type WeightChartPoint,
  type WeightSummary,
} from '@/domain/weight/weightAnalytics';
import type {
  PreferencesRepository,
  ProfilePlanRepository,
  WeightRepository,
} from '@/persistence/contracts';

export class WeightTrackingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WeightTrackingError';
  }
}

export interface RecordWeightInput {
  date: ISODateString;
  weightKg: number;
  notes?: string | null;
}

export interface WeightOverview {
  entries: WeightEntry[];
  series: WeightChartPoint[];
  goals: WeightGoals;
  summary: WeightSummary;
}

export class WeightTrackingService {
  private readonly weights: WeightRepository;
  private readonly profilePlans: ProfilePlanRepository;
  private readonly preferences: PreferencesRepository;

  constructor(
    weights: WeightRepository,
    profilePlans: ProfilePlanRepository,
    preferences: PreferencesRepository,
  ) {
    this.weights = weights;
    this.profilePlans = profilePlans;
    this.preferences = preferences;
  }

  async listEntries(userId: string): Promise<WeightEntry[]> {
    return this.weights.listByUser(userId);
  }

  async getGoals(userId: string): Promise<WeightGoals> {
    const [prefs, profile] = await Promise.all([
      this.preferences.getPreferences(),
      this.profilePlans.getProfileByUserId(userId),
    ]);

    const fromPrefs = prefs.weightGoalsByUser?.[userId];

    return {
      initialWeightKg: fromPrefs?.initialWeightKg ?? profile?.initialWeightKg ?? null,
      targetWeightKg: fromPrefs?.targetWeightKg ?? profile?.targetWeightKg ?? null,
    };
  }

  async saveGoals(userId: string, goals: WeightGoals): Promise<WeightGoals> {
    if (goals.initialWeightKg !== null) {
      const err = validateWeightKg(goals.initialWeightKg);
      if (err) throw new WeightTrackingError(`Peso inicial inválido: ${err}`);
    }
    if (goals.targetWeightKg !== null) {
      const err = validateWeightKg(goals.targetWeightKg);
      if (err) throw new WeightTrackingError(`Peso desejado inválido: ${err}`);
    }

    const normalized: WeightGoals = {
      initialWeightKg:
        goals.initialWeightKg !== null ? Math.round(goals.initialWeightKg * 10) / 10 : null,
      targetWeightKg:
        goals.targetWeightKg !== null ? Math.round(goals.targetWeightKg * 10) / 10 : null,
    };

    const prefs = await this.preferences.getPreferences();
    await this.preferences.savePreferences({
      ...prefs,
      weightGoalsByUser: {
        ...(prefs.weightGoalsByUser ?? {}),
        [userId]: normalized,
      },
    });

    const profile = await this.profilePlans.getProfileByUserId(userId);
    if (profile) {
      await this.profilePlans.saveProfile({
        ...profile,
        initialWeightKg: normalized.initialWeightKg,
        targetWeightKg: normalized.targetWeightKg,
        updatedAt: new Date().toISOString(),
      });
    }

    return normalized;
  }

  async recordWeight(userId: string, input: RecordWeightInput): Promise<WeightEntry> {
    if (!isValidISODate(input.date)) {
      throw new WeightTrackingError('Data inválida. Use o formato AAAA-MM-DD.');
    }

    const roundedWeight = Math.round(input.weightKg * 10) / 10;
    const weightError = validateWeightKg(roundedWeight);
    if (weightError) {
      throw new WeightTrackingError(weightError);
    }

    const notesError = validateWeightNotes(input.notes);
    if (notesError) {
      throw new WeightTrackingError(notesError);
    }

    const existing = await this.weights.getByUserAndDate(userId, input.date);
    const now = new Date().toISOString();

    const entry: WeightEntry = {
      id: existing?.id ?? crypto.randomUUID(),
      userId,
      date: input.date,
      weightKg: roundedWeight,
      notes: normalizeWeightNotes(input.notes),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    return this.weights.save(entry);
  }

  async deleteEntry(userId: string, entryId: string): Promise<void> {
    const existing = await this.weights.getById(entryId);
    if (!existing || existing.userId !== userId) {
      throw new WeightTrackingError('Registro de peso não encontrado.');
    }
    await this.weights.deleteById(entryId);
  }

  async getOverview(userId: string): Promise<WeightOverview> {
    const [entries, goals] = await Promise.all([
      this.listEntries(userId),
      this.getGoals(userId),
    ]);

    const series = buildWeightSeries(entries);
    const summary = calculateWeightSummary(entries, goals);

    return { entries, series, goals, summary };
  }
}
