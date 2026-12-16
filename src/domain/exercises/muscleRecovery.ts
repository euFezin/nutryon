import { MUSCLE_GROUPS, normalizeMuscleGroups } from '@/domain/exercises/exerciseCalculator';
import { diffISODays, shiftISODate } from '@/domain/tracker/dateUtils';
import type {
  ExerciseEntry,
  ISODateString,
  MuscleBalanceSummary,
  MuscleGroup,
  MuscleGroupBalanceItem,
  MuscleRecoveryStatus,
} from '@/domain/types';

const RECOVERY_WINDOW_HOURS = 48;
const READY_MAX_HOURS = 168; // 7 dias

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const LEGACY_NOTE_PATTERNS: ReadonlyArray<{ pattern: RegExp; groups: readonly MuscleGroup[] }> = [
  { pattern: /\bfull\s*body\b/i, groups: ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes', 'abs'] },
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

/**
 * Resolve os grupos musculares de uma sessão:
 * 1) Usa `entry.muscleGroups` quando presente (v1.16.0+).
 * 2) Faz leitura retroativa segura de tags antigas em `entry.notes` (ex.: "Peito / Tríceps", "Pernas", "Upper").
 */
export function resolveEntryMuscleGroups(entry: Pick<ExerciseEntry, 'muscleGroups' | 'notes'>): MuscleGroup[] {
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

function buildStatusLabel(
  status: MuscleRecoveryStatus,
  hours: number | null,
  exactHours: boolean,
  lastTrainedDate: ISODateString | null,
): string {
  if (status === 'neglected') {
    return lastTrainedDate ? 'Sem estímulo há +7 dias' : 'Sem estímulo nos últimos 7 dias';
  }

  if (status === 'recovering') {
    if (hours === null || hours < 1) {
      return 'Treinado hoje · Em recuperação';
    }
    if (exactHours) {
      return `Treinado há ${hours}h · Em recuperação`;
    }
    return hours < 24 ? 'Treinado hoje · Em recuperação' : 'Treinado ontem · Em recuperação';
  }

  const days = Math.max(2, Math.round((hours ?? 48) / 24));
  return `Há ${days} dias · Pronto para treinar`;
}

/**
 * Calcula o equilíbrio muscular dos últimos 7 dias e o status de recuperação de cada grupo
 * a partir do histórico de treinos do usuário (ignorando registros de datas futuras).
 */
export function buildMuscleBalanceSummary(
  entries: readonly ExerciseEntry[],
  todayIso: ISODateString,
  nowMs: number = Date.now(),
): MuscleBalanceSummary {
  const windowStart = shiftISODate(todayIso, -6);

  const sessionsCountByGroup = new Map<MuscleGroup, number>();
  const latestByGroup = new Map<MuscleGroup, ExerciseEntry>();
  let totalStrengthSessionsLast7Days = 0;

  for (const entry of entries) {
    if (entry.date > todayIso) continue;

    const groups = resolveEntryMuscleGroups(entry);
    const inWindow = entry.date >= windowStart && entry.date <= todayIso;

    if (inWindow && (entry.category === 'strength' || groups.length > 0)) {
      totalStrengthSessionsLast7Days += 1;
    }

    if (groups.length === 0) continue;

    for (const group of groups) {
      if (inWindow) {
        sessionsCountByGroup.set(group, (sessionsCountByGroup.get(group) ?? 0) + 1);
      }

      const prevLatest = latestByGroup.get(group);
      if (
        !prevLatest ||
        entry.date > prevLatest.date ||
        (entry.date === prevLatest.date && entry.createdAt > prevLatest.createdAt)
      ) {
        latestByGroup.set(group, entry);
      }
    }
  }

  let groupsTrainedLast7Days = 0;
  let recoveringCount = 0;
  let readyCount = 0;
  let neglectedCount = 0;

  const items: MuscleGroupBalanceItem[] = MUSCLE_GROUPS.map(({ key, label }) => {
    const sessionsLast7Days = sessionsCountByGroup.get(key) ?? 0;
    if (sessionsLast7Days > 0) {
      groupsTrainedLast7Days += 1;
    }

    const latest = latestByGroup.get(key) ?? null;
    if (!latest) {
      neglectedCount += 1;
      return {
        group: key,
        label,
        sessionsLast7Days,
        lastTrainedDate: null,
        hoursSinceLastTrained: null,
        status: 'neglected',
        statusLabel: buildStatusLabel('neglected', null, false, null),
      };
    }

    const { hours, exactHours } = estimateHoursSinceSession(latest, todayIso, nowMs);
    let status: MuscleRecoveryStatus;
    if (hours < RECOVERY_WINDOW_HOURS) {
      status = 'recovering';
      recoveringCount += 1;
    } else if (hours <= READY_MAX_HOURS) {
      status = 'ready';
      readyCount += 1;
    } else {
      status = 'neglected';
      neglectedCount += 1;
    }

    return {
      group: key,
      label,
      sessionsLast7Days,
      lastTrainedDate: latest.date,
      hoursSinceLastTrained: hours,
      status,
      statusLabel: buildStatusLabel(status, hours, exactHours, latest.date),
    };
  });

  return {
    windowStart,
    windowEnd: todayIso,
    totalGroups: MUSCLE_GROUPS.length,
    groupsTrainedLast7Days,
    totalStrengthSessionsLast7Days,
    recoveringCount,
    readyCount,
    neglectedCount,
    items,
  };
}
