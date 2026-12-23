import {
  CUSTOM_INTENSITY_REFERENCE_MET,
  DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL,
  EXERCISE_CATEGORY_SET,
  EXERCISE_INTENSITY_SET,
  calculateExerciseKcal,
  formatExercisePickerDisplayName,
  getCompendiumCatalog,
  getCompendiumExerciseByCode,
  normalizeMuscleGroups,
  resolveAdjustedExerciseMet,
  resolveExerciseWeight,
  searchCompendiumExercises,
  validateExerciseDate,
  validateExerciseDistance,
  validateExerciseDuration,
  validateExerciseManualWeight,
  validateExerciseMet,
  validateExerciseName,
  validateExerciseNotes,
  validateExerciseWeeklyDaysGoal,
  validateMuscleGroups,
} from '@/domain/exercises/exerciseCalculator';
import type {
  CompendiumExerciseItem,
  CustomExercise,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseIntensity,
  ISODateString,
  MuscleGroup,
  ResolvedExerciseWeight,
} from '@/domain/types';
import type {
  CustomExerciseRepository,
  ExerciseRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  WeightRepository,
} from '@/persistence/contracts';

export class ExerciseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExerciseValidationError';
  }
}

export interface CreateCustomExerciseInput {
  userId: string;
  name: string;
  category: ExerciseCategory;
  intensity: ExerciseIntensity;
  /** MET explícito informado pelo usuário ou `null` para registrar sem estimativa calórica. */
  defaultMet?: number | null;
  /** Quando true e `defaultMet` ausente, usa a referência opcional da intensidade escolhida. */
  useIntensityReferenceMet?: boolean;
  supportsDistance?: boolean;
}

export interface UpdateCustomExerciseInput extends CreateCustomExerciseInput {
  id: string;
}

export interface LogCompendiumExerciseInput {
  userId: string;
  date: ISODateString;
  compendiumCode: string;
  durationMinutes: number;
  distanceKm?: number | null;
  intensityOverride?: ExerciseIntensity;
  manualKcalOverride?: number | null;
  manualWeightKg?: number | null;
  muscleGroups?: MuscleGroup[];
  notes?: string;
}

export interface LogCustomExerciseInput {
  userId: string;
  date: ISODateString;
  customExerciseId: string;
  durationMinutes: number;
  distanceKm?: number | null;
  intensityOverride?: ExerciseIntensity;
  metOverride?: number | null;
  manualKcalOverride?: number | null;
  manualWeightKg?: number | null;
  muscleGroups?: MuscleGroup[];
  notes?: string;
}

export interface UpdateExerciseEntryInput {
  userId: string;
  id: string;
  date?: ISODateString;
  durationMinutes: number;
  distanceKm?: number | null;
  intensity?: ExerciseIntensity;
  manualKcalOverride?: number | null;
  manualWeightKg?: number | null;
  muscleGroups?: MuscleGroup[];
  notes?: string;
}

export interface DailyExerciseSummary {
  date: ISODateString;
  entries: ExerciseEntry[];
  sessionsCount: number;
  totalDurationMinutes: number;
  totalDistanceKm: number;
  /** Soma estritamente informativa das sessões que possuem estimativa calculável. */
  totalEstimatedKcal: number;
  sessionsWithEstimate: number;
  sessionsWithoutEstimate: number;
}

export interface ExerciseServiceRepositories {
  exerciseEntries: ExerciseRepository;
  customExercises: CustomExerciseRepository;
  weightEntries: WeightRepository;
  profilePlans: ProfilePlanRepository;
  preferences?: PreferencesRepository;
}

/**
 * Serviço de aplicação para registro de exercícios (Compendium 2024 e personalizados).
 *
 * Regra de produto inviolável:
 * - As calorias estimadas aqui são estritamente informativas.
 * - Este serviço jamais escreve em metas alimentares, planos nutricionais, refeições ou streak.
 */
export class ExerciseService {
  private readonly repos: ExerciseServiceRepositories;

  constructor(repos: ExerciseServiceRepositories) {
    this.repos = repos;
  }

  listCompendiumCatalog(): readonly CompendiumExerciseItem[] {
    return getCompendiumCatalog();
  }

  searchCompendium(options?: {
    query?: string;
    category?: ExerciseCategory | 'all';
  }): CompendiumExerciseItem[] {
    return searchCompendiumExercises(options);
  }

  async resolveWeightForDate(
    userId: string,
    exerciseDate: ISODateString,
    manualWeightKg?: number | null,
  ): Promise<ResolvedExerciseWeight> {
    const manualError = validateExerciseManualWeight(manualWeightKg);
    if (manualError) {
      throw new ExerciseValidationError(manualError);
    }

    const [weightEntries, profile] = await Promise.all([
      this.repos.weightEntries.listByUser(userId),
      this.repos.profilePlans.getProfileByUserId(userId),
    ]);

    return resolveExerciseWeight({
      exerciseDate,
      weightEntries,
      profile,
      manualWeightKg,
    });
  }

  async listCustomExercises(userId: string): Promise<CustomExercise[]> {
    return this.repos.customExercises.listByUser(userId);
  }

  async createCustomExercise(input: CreateCustomExerciseInput): Promise<CustomExercise> {
    this.assertValidCustomExerciseInput(input);

    const resolvedMet =
      input.defaultMet !== undefined && input.defaultMet !== null
        ? input.defaultMet
        : input.useIntensityReferenceMet
          ? CUSTOM_INTENSITY_REFERENCE_MET[input.intensity]
          : null;

    const now = new Date().toISOString();
    const exercise: CustomExercise = {
      id: `custom-ex-${crypto.randomUUID()}`,
      userId: input.userId,
      name: input.name.trim(),
      category: input.category,
      intensity: input.intensity,
      defaultMet: resolvedMet,
      supportsDistance: Boolean(input.supportsDistance),
      createdAt: now,
      updatedAt: now,
    };

    return this.repos.customExercises.save(exercise);
  }

  async updateCustomExercise(input: UpdateCustomExerciseInput): Promise<CustomExercise> {
    this.assertValidCustomExerciseInput(input);

    const existing = await this.repos.customExercises.getById(input.id);
    if (!existing || existing.userId !== input.userId) {
      throw new ExerciseValidationError('Exercício personalizado não encontrado para esta conta.');
    }

    const resolvedMet =
      input.defaultMet !== undefined && input.defaultMet !== null
        ? input.defaultMet
        : input.useIntensityReferenceMet
          ? CUSTOM_INTENSITY_REFERENCE_MET[input.intensity]
          : null;

    const updated: CustomExercise = {
      ...existing,
      name: input.name.trim(),
      category: input.category,
      intensity: input.intensity,
      defaultMet: resolvedMet,
      supportsDistance: Boolean(input.supportsDistance),
      updatedAt: new Date().toISOString(),
    };

    return this.repos.customExercises.save(updated);
  }

  async deleteCustomExercise(userId: string, customExerciseId: string): Promise<void> {
    const existing = await this.repos.customExercises.getById(customExerciseId);
    if (!existing || existing.userId !== userId) {
      throw new ExerciseValidationError('Exercício personalizado não encontrado para esta conta.');
    }
    await this.repos.customExercises.deleteById(customExerciseId);
  }

  async logCompendiumExercise(input: LogCompendiumExerciseInput): Promise<ExerciseEntry> {
    this.assertValidSessionFields({
      date: input.date,
      durationMinutes: input.durationMinutes,
      distanceKm: input.distanceKm ?? null,
      manualWeightKg: input.manualWeightKg ?? null,
      notes: input.notes ?? '',
    });

    const item = getCompendiumExerciseByCode(input.compendiumCode);
    if (!item) {
      throw new ExerciseValidationError(
        `Atividade do Compendium 2024 não encontrada para o código ${input.compendiumCode}.`,
      );
    }

    const effectiveIntensity = input.intensityOverride ?? item.intensity;
    if (!EXERCISE_INTENSITY_SET.has(effectiveIntensity)) {
      throw new ExerciseValidationError('Intensidade inválida para o exercício.');
    }
    const effectiveMet =
      resolveAdjustedExerciseMet(item.met, item.intensity, effectiveIntensity) ?? item.met;

    if (
      input.manualKcalOverride !== undefined &&
      input.manualKcalOverride !== null &&
      (!Number.isFinite(input.manualKcalOverride) ||
        input.manualKcalOverride < 1 ||
        input.manualKcalOverride > 10_000)
    ) {
      throw new ExerciseValidationError('Informe um gasto calórico manual entre 1 e 10.000 kcal.');
    }

    const resolvedWeight = await this.resolveWeightForDate(
      input.userId,
      input.date,
      input.manualWeightKg,
    );
    const estimatedKcal =
      input.manualKcalOverride !== undefined && input.manualKcalOverride !== null
        ? Math.round(input.manualKcalOverride)
        : calculateExerciseKcal(effectiveMet, resolvedWeight.weightKg, input.durationMinutes);

    const muscleError = validateMuscleGroups(input.muscleGroups);
    if (muscleError) {
      throw new ExerciseValidationError(muscleError);
    }
    const normalizedMuscleGroups = normalizeMuscleGroups(input.muscleGroups);

    const now = new Date().toISOString();
    const entry: ExerciseEntry = {
      id: `ex-${crypto.randomUUID()}`,
      userId: input.userId,
      date: input.date,
      source: 'compendium_2024',
      compendiumCode: item.compendiumCode,
      customExerciseId: null,
      name: formatExercisePickerDisplayName(item.namePtBr),
      category: item.category,
      intensity: effectiveIntensity,
      met: effectiveMet,
      durationMinutes: input.durationMinutes,
      distanceKm: item.supportsDistance ? (input.distanceKm ?? null) : null,
      weightKgUsed: resolvedWeight.weightKg,
      weightSource: resolvedWeight.source,
      estimatedKcal,
      ...(normalizedMuscleGroups.length > 0 ? { muscleGroups: normalizedMuscleGroups } : {}),
      notes: (input.notes ?? '').trim(),
      createdAt: now,
      updatedAt: now,
    };

    return this.repos.exerciseEntries.save(entry);
  }

  async logCustomExercise(input: LogCustomExerciseInput): Promise<ExerciseEntry> {
    this.assertValidSessionFields({
      date: input.date,
      durationMinutes: input.durationMinutes,
      distanceKm: input.distanceKm ?? null,
      manualWeightKg: input.manualWeightKg ?? null,
      notes: input.notes ?? '',
    });

    const custom = await this.repos.customExercises.getById(input.customExerciseId);
    if (!custom || custom.userId !== input.userId) {
      throw new ExerciseValidationError('Exercício personalizado não encontrado para esta conta.');
    }

    const intensity = input.intensityOverride ?? custom.intensity;
    if (!EXERCISE_INTENSITY_SET.has(intensity)) {
      throw new ExerciseValidationError('Intensidade inválida para o exercício.');
    }

    const baseMet = input.metOverride !== undefined ? input.metOverride : custom.defaultMet;
    const met =
      input.metOverride !== undefined
        ? baseMet
        : resolveAdjustedExerciseMet(baseMet, custom.intensity, intensity);
    const metError = validateExerciseMet(met);
    if (metError) {
      throw new ExerciseValidationError(metError);
    }

    if (
      input.manualKcalOverride !== undefined &&
      input.manualKcalOverride !== null &&
      (!Number.isFinite(input.manualKcalOverride) ||
        input.manualKcalOverride < 1 ||
        input.manualKcalOverride > 10_000)
    ) {
      throw new ExerciseValidationError('Informe um gasto calórico manual entre 1 e 10.000 kcal.');
    }

    const resolvedWeight = await this.resolveWeightForDate(
      input.userId,
      input.date,
      input.manualWeightKg,
    );
    const estimatedKcal =
      input.manualKcalOverride !== undefined && input.manualKcalOverride !== null
        ? Math.round(input.manualKcalOverride)
        : calculateExerciseKcal(met, resolvedWeight.weightKg, input.durationMinutes);

    const muscleError = validateMuscleGroups(input.muscleGroups);
    if (muscleError) {
      throw new ExerciseValidationError(muscleError);
    }
    const normalizedMuscleGroups = normalizeMuscleGroups(input.muscleGroups);

    const now = new Date().toISOString();
    const entry: ExerciseEntry = {
      id: `ex-${crypto.randomUUID()}`,
      userId: input.userId,
      date: input.date,
      source: 'custom',
      compendiumCode: null,
      customExerciseId: custom.id,
      name: custom.name,
      category: custom.category,
      intensity,
      met,
      durationMinutes: input.durationMinutes,
      distanceKm: custom.supportsDistance ? (input.distanceKm ?? null) : null,
      weightKgUsed: resolvedWeight.weightKg,
      weightSource: resolvedWeight.source,
      estimatedKcal,
      ...(normalizedMuscleGroups.length > 0 ? { muscleGroups: normalizedMuscleGroups } : {}),
      notes: (input.notes ?? '').trim(),
      createdAt: now,
      updatedAt: now,
    };

    return this.repos.exerciseEntries.save(entry);
  }

  async updateExerciseEntry(input: UpdateExerciseEntryInput): Promise<ExerciseEntry> {
    const existing = await this.repos.exerciseEntries.getById(input.id);
    if (!existing || existing.userId !== input.userId) {
      throw new ExerciseValidationError('Registro de exercício não encontrado para esta conta.');
    }

    const nextDate = input.date ?? existing.date;
    const nextNotes = input.notes !== undefined ? input.notes : existing.notes;
    const nextDistance = input.distanceKm !== undefined ? input.distanceKm : existing.distanceKm;

    this.assertValidSessionFields({
      date: nextDate,
      durationMinutes: input.durationMinutes,
      distanceKm: nextDistance,
      manualWeightKg: input.manualWeightKg ?? null,
      notes: nextNotes,
    });

    const nextIntensity = input.intensity ?? existing.intensity;
    if (!EXERCISE_INTENSITY_SET.has(nextIntensity)) {
      throw new ExerciseValidationError('Intensidade inválida para o exercício.');
    }

    let nextWeightKg = existing.weightKgUsed;
    let nextWeightSource = existing.weightSource;

    if (input.manualWeightKg !== undefined) {
      const resolved = await this.resolveWeightForDate(
        input.userId,
        nextDate,
        input.manualWeightKg,
      );
      nextWeightKg = resolved.weightKg;
      nextWeightSource = resolved.source;
    } else if (nextDate !== existing.date || nextWeightKg === null) {
      const resolved = await this.resolveWeightForDate(input.userId, nextDate);
      nextWeightKg = resolved.weightKg;
      nextWeightSource = resolved.source;
    }

    if (
      input.manualKcalOverride !== undefined &&
      input.manualKcalOverride !== null &&
      (!Number.isFinite(input.manualKcalOverride) ||
        input.manualKcalOverride < 1 ||
        input.manualKcalOverride > 10_000)
    ) {
      throw new ExerciseValidationError('Informe um gasto calórico manual entre 1 e 10.000 kcal.');
    }

    const nextMet = resolveAdjustedExerciseMet(existing.met, existing.intensity, nextIntensity);

    const estimatedKcal =
      input.manualKcalOverride !== undefined && input.manualKcalOverride !== null
        ? Math.round(input.manualKcalOverride)
        : calculateExerciseKcal(nextMet, nextWeightKg, input.durationMinutes);

    const muscleError = validateMuscleGroups(input.muscleGroups);
    if (muscleError) {
      throw new ExerciseValidationError(muscleError);
    }
    const nextMuscleGroups =
      input.muscleGroups !== undefined
        ? normalizeMuscleGroups(input.muscleGroups)
        : existing.muscleGroups;

    const updated: ExerciseEntry = {
      ...existing,
      date: nextDate,
      intensity: nextIntensity,
      met: nextMet,
      durationMinutes: input.durationMinutes,
      distanceKm: nextDistance,
      weightKgUsed: nextWeightKg,
      weightSource: nextWeightSource,
      estimatedKcal,
      muscleGroups: nextMuscleGroups && nextMuscleGroups.length > 0 ? nextMuscleGroups : undefined,
      notes: nextNotes.trim(),
      updatedAt: new Date().toISOString(),
    };

    return this.repos.exerciseEntries.save(updated);
  }

  /**
   * Duplica um registro de exercício existente (rotinas repetidas), preservando o snapshot
   * (atividade, categoria, código Compendium, MET, duração, distância, grupos musculares e notas).
   * Funciona mesmo que a atividade personalizada de origem já tenha sido excluída.
   * Quando a data de destino difere da original, o peso e o gasto estimado são recalculados
   * para a nova data; caso contrário, o snapshot de peso/kcal é mantido.
   */
  async duplicateExerciseEntry(
    userId: string,
    entryId: string,
    targetDate?: ISODateString,
  ): Promise<ExerciseEntry> {
    const existing = await this.repos.exerciseEntries.getById(entryId);
    if (!existing || existing.userId !== userId) {
      throw new ExerciseValidationError('Registro de exercício não encontrado para esta conta.');
    }

    const nextDate = targetDate ?? existing.date;
    const dateError = validateExerciseDate(nextDate);
    if (dateError) {
      throw new ExerciseValidationError(dateError);
    }

    let weightKgUsed = existing.weightKgUsed;
    let weightSource = existing.weightSource;
    let estimatedKcal = existing.estimatedKcal;
    if (nextDate !== existing.date) {
      const resolved = await this.resolveWeightForDate(userId, nextDate);
      weightKgUsed = resolved.weightKg;
      weightSource = resolved.source;
      estimatedKcal = calculateExerciseKcal(existing.met, weightKgUsed, existing.durationMinutes);
    }

    const now = new Date().toISOString();
    const duplicated: ExerciseEntry = {
      ...existing,
      id: `ex-${crypto.randomUUID()}`,
      date: nextDate,
      weightKgUsed,
      weightSource,
      estimatedKcal,
      ...(existing.muscleGroups && existing.muscleGroups.length > 0
        ? { muscleGroups: [...existing.muscleGroups] }
        : {}),
      createdAt: now,
      updatedAt: now,
    };

    return this.repos.exerciseEntries.save(duplicated);
  }

  async deleteExerciseEntry(userId: string, entryId: string): Promise<void> {
    const existing = await this.repos.exerciseEntries.getById(entryId);
    if (!existing || existing.userId !== userId) {
      throw new ExerciseValidationError('Registro de exercício não encontrado para esta conta.');
    }
    await this.repos.exerciseEntries.deleteById(entryId);
  }

  async restoreExerciseEntry(userId: string, entry: ExerciseEntry): Promise<ExerciseEntry> {
    if (entry.userId !== userId) {
      throw new ExerciseValidationError('Registro de exercício não pertence a esta conta.');
    }
    return this.repos.exerciseEntries.save({
      ...entry,
      updatedAt: new Date().toISOString(),
    });
  }

  async listByDate(userId: string, date: ISODateString): Promise<DailyExerciseSummary> {
    const dateError = validateExerciseDate(date);
    if (dateError) {
      throw new ExerciseValidationError(dateError);
    }

    const entries = await this.repos.exerciseEntries.listByUserAndDate(userId, date);
    let totalDurationMinutes = 0;
    let totalDistanceKm = 0;
    let totalEstimatedKcal = 0;
    let sessionsWithEstimate = 0;
    let sessionsWithoutEstimate = 0;

    for (const entry of entries) {
      totalDurationMinutes += entry.durationMinutes;
      if (entry.distanceKm !== null) {
        totalDistanceKm += entry.distanceKm;
      }
      if (entry.estimatedKcal !== null) {
        totalEstimatedKcal += entry.estimatedKcal;
        sessionsWithEstimate += 1;
      } else {
        sessionsWithoutEstimate += 1;
      }
    }

    return {
      date,
      entries,
      sessionsCount: entries.length,
      totalDurationMinutes,
      totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
      totalEstimatedKcal,
      sessionsWithEstimate,
      sessionsWithoutEstimate,
    };
  }

  async listAllByUser(userId: string): Promise<ExerciseEntry[]> {
    return this.repos.exerciseEntries.listByUser(userId);
  }

  /**
   * Retorna as atividades distintas mais recentes do usuário para pré-preenchimento em 1 clique.
   */
  async listRecentDistinctWorkouts(userId: string, limit = 5): Promise<ExerciseEntry[]> {
    const entries = await this.repos.exerciseEntries.listByUser(userId);
    const seenKeys = new Set<string>();
    const recent: ExerciseEntry[] = [];

    for (const entry of entries) {
      const key =
        entry.source === 'compendium_2024'
          ? `comp:${entry.compendiumCode ?? entry.name}`
          : `custom:${entry.customExerciseId ?? entry.name}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      recent.push(entry);
      if (recent.length >= limit) break;
    }

    return recent;
  }

  async getWeeklyDaysGoal(userId: string): Promise<{ days: number; isCustom: boolean }> {
    if (!this.repos.preferences) {
      return { days: DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL, isCustom: false };
    }
    const prefs = await this.repos.preferences.getPreferences();
    const custom = prefs.exerciseWeeklyDaysByUser?.[userId];
    if (typeof custom === 'number' && validateExerciseWeeklyDaysGoal(custom) === null) {
      return { days: custom, isCustom: true };
    }
    return { days: DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL, isCustom: false };
  }

  async setWeeklyDaysGoal(userId: string, days: number): Promise<number> {
    const err = validateExerciseWeeklyDaysGoal(days);
    if (err) throw new ExerciseValidationError(err);
    if (!this.repos.preferences) return days;

    const prefs = await this.repos.preferences.getPreferences();
    await this.repos.preferences.savePreferences({
      ...prefs,
      exerciseWeeklyDaysByUser: {
        ...(prefs.exerciseWeeklyDaysByUser ?? {}),
        [userId]: days,
      },
    });
    return days;
  }

  private assertValidCustomExerciseInput(input: CreateCustomExerciseInput): void {
    const nameError = validateExerciseName(input.name);
    if (nameError) throw new ExerciseValidationError(nameError);

    if (!EXERCISE_CATEGORY_SET.has(input.category)) {
      throw new ExerciseValidationError('Categoria de exercício inválida.');
    }

    if (!EXERCISE_INTENSITY_SET.has(input.intensity)) {
      throw new ExerciseValidationError('Intensidade de exercício inválida.');
    }

    if (input.defaultMet !== undefined && input.defaultMet !== null) {
      const metError = validateExerciseMet(input.defaultMet);
      if (metError) throw new ExerciseValidationError(metError);
    }
  }

  private assertValidSessionFields(fields: {
    date: string;
    durationMinutes: number;
    distanceKm: number | null;
    manualWeightKg: number | null;
    notes: string;
  }): void {
    const dateError = validateExerciseDate(fields.date);
    if (dateError) throw new ExerciseValidationError(dateError);

    const durationError = validateExerciseDuration(fields.durationMinutes);
    if (durationError) throw new ExerciseValidationError(durationError);

    const distanceError = validateExerciseDistance(fields.distanceKm);
    if (distanceError) throw new ExerciseValidationError(distanceError);

    const weightError = validateExerciseManualWeight(fields.manualWeightKg);
    if (weightError) throw new ExerciseValidationError(weightError);

    const notesError = validateExerciseNotes(fields.notes);
    if (notesError) throw new ExerciseValidationError(notesError);
  }
}
