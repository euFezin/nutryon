import { normalizeMuscleGroups } from '@/domain/exercises/exerciseCalculator';
import {
  DETAILED_MUSCLE_GROUPS,
  DETAILED_TO_LEGACY,
  LEGACY_MUSCLE_GROUPS,
  MUSCLE_LABELS,
  SIMPLIFIED_MUSCLE_GROUPS,
  collapseMuscleGroupsToLegacy,
  collapseMuscleGroupsToSimplified,
  expandMuscleGroupsToDetailed,
  getMuscleDisplayLabel,
} from '@/domain/exercises/muscleGroups';
import { diffISODays, shiftISODate } from '@/domain/tracker/dateUtils';
import type {
  DetailedMuscleGroup,
  ExerciseEntry,
  ExerciseIntensity,
  ISODateString,
  LegacyMuscleGroup,
  MuscleBalanceSummary,
  MuscleGroup,
  MuscleGroupBalanceItem,
  MuscleRecoveryStatus,
  SimplifiedMuscleGroup,
} from '@/domain/types';

const FATIGUE_WINDOW_HOURS = 24;
const RECOVERY_WINDOW_HOURS = 48;

const INTENSITY_RANK: Readonly<Record<ExerciseIntensity, number>> = {
  light: 1,
  moderate: 2,
  vigorous: 3,
};

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const LEGACY_NOTE_PATTERNS: ReadonlyArray<{ pattern: RegExp; groups: readonly MuscleGroup[] }> = [
  {
    pattern: /\bfull\s*body\b/i,
    groups: ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes', 'abs'],
  },
  { pattern: /\bupper\b/i, groups: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
  { pattern: /\blower\b/i, groups: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { pattern: /\bpernas?\b/i, groups: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { pattern: /\bpeito\b/i, groups: ['chest'] },
  { pattern: /\bcostas?\b|\bdorsal\b/i, groups: ['back'] },
  { pattern: /\bombros?\b|\bdeltoide\b/i, groups: ['shoulders'] },
  { pattern: /\bbiceps\b/i, groups: ['biceps'] },
  { pattern: /\btriceps\b/i, groups: ['triceps'] },
  { pattern: /\bquadriceps\b/i, groups: ['quads'] },
  { pattern: /\bposterior\b|\bisquiotibiais\b/i, groups: ['hamstrings'] },
  { pattern: /\bgluteos?\b/i, groups: ['glutes'] },
  { pattern: /\bpanturrilhas?\b/i, groups: ['calves'] },
  { pattern: /\babdomen\b|\babdominal\b|\bcore\b/i, groups: ['abs'] },
];

export interface DetailedMusclePerformanceItem {
  group: DetailedMuscleGroup;
  legacyRegion: LegacyMuscleGroup;
  label: string;
  sessionsLast7Days: number;
  activityIntensity: ExerciseIntensity | null;
  lastTrainedDate: ISODateString | null;
  hoursSinceLastTrained: number | null;
  recoveryStatus: MuscleRecoveryStatus;
  statusLabel: string;
}

export interface LegacyMusclePerformanceItem {
  group: LegacyMuscleGroup;
  label: string;
  sessionsLast7Days: number;
  activityIntensity: ExerciseIntensity | null;
  activityScore: number;
  lastTrainedDate: ISODateString | null;
  hoursSinceLastTrained: number | null;
  recoveryStatus: MuscleRecoveryStatus;
  recoveryScore: number;
  statusLabel: string;
}

export interface SimplifiedMusclePerformanceItem {
  group: SimplifiedMuscleGroup;
  label: string;
  sessionsLast7Days: number;
  activityIntensity: ExerciseIntensity | null;
  lastTrainedDate: ISODateString | null;
  hoursSinceLastTrained: number | null;
  recoveryStatus: MuscleRecoveryStatus;
  statusLabel: string;
}

export interface MusclePerformanceSummary {
  windowStart: ISODateString;
  windowEnd: ISODateString;
  totalDetailedGroups: number;
  detailedTrainedLast7Days: number;
  totalSimplifiedGroups: number;
  simplifiedTrainedLast7Days: number;
  totalLegacyGroups: number;
  legacyTrainedLast7Days: number;
  totalStrengthSessionsLast7Days: number;
  fatiguedCount: number;
  recoveringCount: number;
  readyCount: number;
  untrainedCount: number;
  hasMuscularData7d: boolean;
  hasAnyMuscularHistory: boolean;
  cardioSummary7d: {
    sessionsCount: number;
    totalMinutes: number;
    totalKcal: number;
  };
  detailedItems: DetailedMusclePerformanceItem[];
  simplifiedItems: SimplifiedMusclePerformanceItem[];
  legacyItems: LegacyMusclePerformanceItem[];
}

/**
 * Resolve os grupos musculares de uma sessão:
 * 1) Usa `entry.muscleGroups` quando presente (suportando os 21 subgrupos, 6 regiões-mãe e 'quads' legado).
 * 2) Faz leitura retroativa segura de tags antigas em `entry.notes` (ex.: "Peito / Tríceps", "Pernas", "Upper").
 */
export function resolveEntryMuscleGroups(
  entry: Pick<ExerciseEntry, 'muscleGroups'> & { notes?: string },
): MuscleGroup[] {
  const explicit = normalizeMuscleGroups(entry.muscleGroups);
  if (explicit.length > 0) {
    return explicit;
  }

  const normalizedNotes = stripAccents(entry.notes ?? '').trim();
  if (!normalizedNotes) {
    return [];
  }

  const matched: MuscleGroup[] = [];
  for (const rule of LEGACY_NOTE_PATTERNS) {
    if (rule.pattern.test(normalizedNotes)) {
      matched.push(...rule.groups);
    }
  }
  return normalizeMuscleGroups(matched);
}

function estimateHoursSinceSession(
  entry: Pick<ExerciseEntry, 'date' | 'createdAt'>,
  todayIso: ISODateString,
  nowMs: number,
): { hours: number; exactHours: boolean } {
  const daysAgo = diffISODays(entry.date, todayIso);
  if (daysAgo <= 0) {
    const createdMs = Date.parse(entry.createdAt);
    if (Number.isFinite(createdMs) && createdMs <= nowMs) {
      const diffHours = Math.max(0, Math.round((nowMs - createdMs) / 3_600_000));
      if (diffHours < 36) {
        return { hours: diffHours, exactHours: true };
      }
    }
    return { hours: 0, exactHours: false };
  }

  if (daysAgo === 1) {
    const createdMs = Date.parse(entry.createdAt);
    if (Number.isFinite(createdMs) && createdMs <= nowMs) {
      const diffHours = Math.round((nowMs - createdMs) / 3_600_000);
      if (diffHours >= 1 && diffHours <= 47) {
        return { hours: diffHours, exactHours: true };
      }
    }
    return { hours: 24, exactHours: false };
  }

  return { hours: daysAgo * 24, exactHours: false };
}

function classifyRecovery(
  latest: ExerciseEntry | null,
  todayIso: ISODateString,
  nowMs: number,
): {
  status: MuscleRecoveryStatus;
  hours: number | null;
  statusLabel: string;
} {
  if (!latest) {
    return {
      status: 'untrained',
      hours: null,
      statusLabel: 'Sem registro',
    };
  }

  const { hours, exactHours } = estimateHoursSinceSession(latest, todayIso, nowMs);

  if (hours < FATIGUE_WINDOW_HOURS) {
    const prefix = exactHours && hours >= 1 ? `Há ${hours}h` : 'Treinado hoje';
    return {
      status: 'fatigued',
      hours,
      statusLabel: `${prefix} · Fadiga recente`,
    };
  }

  if (hours <= RECOVERY_WINDOW_HOURS) {
    const prefix = exactHours ? `Há ${hours}h` : hours < 36 ? 'Treinado ontem' : 'Há ~2 dias';
    return {
      status: 'recovering',
      hours,
      statusLabel: `${prefix} · Em recuperação`,
    };
  }

  const days = Math.max(2, Math.round(hours / 24));
  return {
    status: 'ready',
    hours,
    statusLabel: `Há ${days} dias · Recuperado`,
  };
}

function pickHigherIntensity(
  current: ExerciseIntensity | null,
  candidate: ExerciseIntensity,
): ExerciseIntensity {
  if (!current) return candidate;
  return INTENSITY_RANK[candidate] > INTENSITY_RANK[current] ? candidate : current;
}

function computeActivityScore(sessionsLast7Days: number, maxIntensity: ExerciseIntensity | null): number {
  if (sessionsLast7Days <= 0 || !maxIntensity) return 0;
  const freqBase = Math.min(3, sessionsLast7Days) * 26; // até 78
  const intensityBonus = maxIntensity === 'vigorous' ? 22 : maxIntensity === 'moderate' ? 14 : 8;
  return Math.min(100, freqBase + intensityBonus);
}

function computeRecoveryScore(status: MuscleRecoveryStatus): number {
  if (status === 'ready') return 100;
  if (status === 'recovering') return 58;
  if (status === 'fatigued') return 25;
  return 0;
}

/**
 * Calcula métricas completas dos 21 subgrupos anatômicos e das 6 regiões-mãe
 * para o card Performance (Radar + Barras) e aviso de fadiga.
 */
export function buildMusclePerformanceSummary(
  entries: readonly ExerciseEntry[],
  todayIso: ISODateString,
  nowMs: number = Date.now(),
): MusclePerformanceSummary {
  const windowStart = shiftISODate(todayIso, -6);

  const detailedSessions7d = new Map<DetailedMuscleGroup, number>();
  const detailedIntensity7d = new Map<DetailedMuscleGroup, ExerciseIntensity>();
  const detailedLatest = new Map<DetailedMuscleGroup, ExerciseEntry>();

  const simplifiedSessions7d = new Map<SimplifiedMuscleGroup, number>();
  const simplifiedIntensity7d = new Map<SimplifiedMuscleGroup, ExerciseIntensity>();
  const simplifiedLatest = new Map<SimplifiedMuscleGroup, ExerciseEntry>();

  const legacySessions7d = new Map<LegacyMuscleGroup, number>();
  const legacyIntensity7d = new Map<LegacyMuscleGroup, ExerciseIntensity>();
  const legacyLatest = new Map<LegacyMuscleGroup, ExerciseEntry>();

  let totalStrengthSessionsLast7Days = 0;
  let hasAnyMuscularHistory = false;
  let cardioSessions7d = 0;
  let cardioMinutes7d = 0;
  let cardioKcal7d = 0;

  for (const entry of entries) {
    if (entry.date > todayIso) continue;

    const resolvedRaw = resolveEntryMuscleGroups(entry);
    const detailed = expandMuscleGroupsToDetailed(resolvedRaw);
    const simplified = collapseMuscleGroupsToSimplified(resolvedRaw);
    const legacy = collapseMuscleGroupsToLegacy(resolvedRaw);
    const inWindow = entry.date >= windowStart && entry.date <= todayIso;

    if (detailed.length > 0) {
      hasAnyMuscularHistory = true;
    }

    if (inWindow) {
      if (entry.category === 'strength' || detailed.length > 0) {
        totalStrengthSessionsLast7Days += 1;
      }
      if (entry.category !== 'strength') {
        cardioSessions7d += 1;
        cardioMinutes7d += entry.durationMinutes;
        cardioKcal7d += entry.estimatedKcal ?? 0;
      }
    }

    const isLaterEntry = (prev: ExerciseEntry | undefined): boolean =>
      !prev ||
      entry.date > prev.date ||
      (entry.date === prev.date && entry.createdAt > prev.createdAt);

    for (const sub of detailed) {
      if (inWindow) {
        detailedSessions7d.set(sub, (detailedSessions7d.get(sub) ?? 0) + 1);
        detailedIntensity7d.set(sub, pickHigherIntensity(detailedIntensity7d.get(sub) ?? null, entry.intensity));
      }
      if (isLaterEntry(detailedLatest.get(sub))) {
        detailedLatest.set(sub, entry);
      }
    }

    for (const simp of simplified) {
      if (inWindow) {
        simplifiedSessions7d.set(simp, (simplifiedSessions7d.get(simp) ?? 0) + 1);
        simplifiedIntensity7d.set(
          simp,
          pickHigherIntensity(simplifiedIntensity7d.get(simp) ?? null, entry.intensity),
        );
      }
      if (isLaterEntry(simplifiedLatest.get(simp))) {
        simplifiedLatest.set(simp, entry);
      }
    }

    for (const region of legacy) {
      if (inWindow) {
        legacySessions7d.set(region, (legacySessions7d.get(region) ?? 0) + 1);
        legacyIntensity7d.set(region, pickHigherIntensity(legacyIntensity7d.get(region) ?? null, entry.intensity));
      }
      if (isLaterEntry(legacyLatest.get(region))) {
        legacyLatest.set(region, entry);
      }
    }
  }

  let detailedTrainedLast7Days = 0;
  let fatiguedCount = 0;
  let recoveringCount = 0;
  let readyCount = 0;
  let untrainedCount = 0;

  const detailedItems: DetailedMusclePerformanceItem[] = DETAILED_MUSCLE_GROUPS.map((group) => {
    const sessionsLast7Days = detailedSessions7d.get(group) ?? 0;
    if (sessionsLast7Days > 0) {
      detailedTrainedLast7Days += 1;
    }
    const activityIntensity = detailedIntensity7d.get(group) ?? null;
    const latest = detailedLatest.get(group) ?? null;
    const recovery = classifyRecovery(latest, todayIso, nowMs);

    if (recovery.status === 'fatigued') fatiguedCount += 1;
    else if (recovery.status === 'recovering') recoveringCount += 1;
    else if (recovery.status === 'ready') readyCount += 1;
    else untrainedCount += 1;

    return {
      group,
      legacyRegion: DETAILED_TO_LEGACY[group],
      label: MUSCLE_LABELS[group],
      sessionsLast7Days,
      activityIntensity,
      lastTrainedDate: latest?.date ?? null,
      hoursSinceLastTrained: recovery.hours,
      recoveryStatus: recovery.status,
      statusLabel: recovery.statusLabel,
    };
  });

  let simplifiedTrainedLast7Days = 0;
  const simplifiedItems: SimplifiedMusclePerformanceItem[] = SIMPLIFIED_MUSCLE_GROUPS.map((group) => {
    const sessionsLast7Days = simplifiedSessions7d.get(group) ?? 0;
    if (sessionsLast7Days > 0) {
      simplifiedTrainedLast7Days += 1;
    }
    const activityIntensity = simplifiedIntensity7d.get(group) ?? null;
    const latest = simplifiedLatest.get(group) ?? null;
    const recovery = classifyRecovery(latest, todayIso, nowMs);

    return {
      group,
      label: getMuscleDisplayLabel(group, true),
      sessionsLast7Days,
      activityIntensity,
      lastTrainedDate: latest?.date ?? null,
      hoursSinceLastTrained: recovery.hours,
      recoveryStatus: recovery.status,
      statusLabel: recovery.statusLabel,
    };
  });

  let legacyTrainedLast7Days = 0;
  const legacyItems: LegacyMusclePerformanceItem[] = LEGACY_MUSCLE_GROUPS.map((group) => {
    const sessionsLast7Days = legacySessions7d.get(group) ?? 0;
    if (sessionsLast7Days > 0) {
      legacyTrainedLast7Days += 1;
    }
    const activityIntensity = legacyIntensity7d.get(group) ?? null;
    const latest = legacyLatest.get(group) ?? null;
    const recovery = classifyRecovery(latest, todayIso, nowMs);

    return {
      group,
      label: MUSCLE_LABELS[group],
      sessionsLast7Days,
      activityIntensity,
      activityScore: computeActivityScore(sessionsLast7Days, activityIntensity),
      lastTrainedDate: latest?.date ?? null,
      hoursSinceLastTrained: recovery.hours,
      recoveryStatus: recovery.status,
      recoveryScore: computeRecoveryScore(recovery.status),
      statusLabel: recovery.statusLabel,
    };
  });

  return {
    windowStart,
    windowEnd: todayIso,
    totalDetailedGroups: DETAILED_MUSCLE_GROUPS.length,
    detailedTrainedLast7Days,
    totalSimplifiedGroups: SIMPLIFIED_MUSCLE_GROUPS.length,
    simplifiedTrainedLast7Days,
    totalLegacyGroups: LEGACY_MUSCLE_GROUPS.length,
    legacyTrainedLast7Days,
    totalStrengthSessionsLast7Days,
    fatiguedCount,
    recoveringCount,
    readyCount,
    untrainedCount,
    hasMuscularData7d: legacyTrainedLast7Days > 0,
    hasAnyMuscularHistory,
    cardioSummary7d: {
      sessionsCount: cardioSessions7d,
      totalMinutes: cardioMinutes7d,
      totalKcal: Math.round(cardioKcal7d),
    },
    detailedItems,
    simplifiedItems,
    legacyItems,
  };
}

/**
 * Resumo compatível com `MuscleBalanceSummary` baseado nos 21 subgrupos anatômicos.
 */
export function buildMuscleBalanceSummary(
  entries: readonly ExerciseEntry[],
  todayIso: ISODateString,
  nowMs: number = Date.now(),
): MuscleBalanceSummary {
  const perf = buildMusclePerformanceSummary(entries, todayIso, nowMs);
  const items: MuscleGroupBalanceItem[] = perf.detailedItems.map((item) => ({
    group: item.group,
    label: item.label,
    sessionsLast7Days: item.sessionsLast7Days,
    lastTrainedDate: item.lastTrainedDate,
    hoursSinceLastTrained: item.hoursSinceLastTrained,
    status: item.recoveryStatus,
    statusLabel: item.statusLabel,
  }));

  return {
    windowStart: perf.windowStart,
    windowEnd: perf.windowEnd,
    totalGroups: perf.totalDetailedGroups,
    groupsTrainedLast7Days: perf.detailedTrainedLast7Days,
    totalStrengthSessionsLast7Days: perf.totalStrengthSessionsLast7Days,
    recoveringCount: perf.recoveringCount + perf.fatiguedCount,
    readyCount: perf.readyCount,
    neglectedCount: perf.untrainedCount,
    items,
  };
}

/**
 * Retorna os rótulos dos subgrupos que entrarão em fadiga recente (< 24h)
 * após registrar o treino com os músculos selecionados no Modo Padrão.
 */
export function estimateRecoveryImpactLabels(selectedMuscles: readonly MuscleGroup[]): string[] {
  const detailed = expandMuscleGroupsToDetailed(selectedMuscles);
  return detailed.map((group) => MUSCLE_LABELS[group]);
}
