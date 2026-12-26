import type {
  FastingOnboardingAnswers,
  FastingProtocolId,
  FastingRoutine,
  FastingState,
  WeekdayIndex,
} from '@/domain/types';

export const FASTING_PRE_START_WINDOW_MS = 60 * 60_000;
export const ALL_FASTING_WEEKDAYS: readonly WeekdayIndex[] = [0, 1, 2, 3, 4, 5, 6];

export type FastingCyclePhase = 'pre_fast' | 'active' | 'window_open' | 'scheduled_later';

export interface ResolvedFastingCycle {
  cycleKey: string;
  source: 'routine' | 'session';
  protocolId: FastingProtocolId;
  targetHours: number;
  startedAtIso: string;
  startMs: number;
  endMs: number;
  phase: FastingCyclePhase;
  showOnDashboard: boolean;
  startsInMs: number;
  elapsedMs: number;
  remainingMs: number;
  progressPct: number;
  phaseMeta: FastingPhaseMeta;
  routineWeekdays?: readonly WeekdayIndex[];
}

export type FastingDifficultyTier =
  | 'Iniciante'
  | 'Intermediário'
  | 'Avançado'
  | 'Experiente'
  | 'Personalizado';

export interface FastingProtocolMeta {
  id: FastingProtocolId;
  label: string;
  shortLabel: string;
  defaultTargetHours: number;
  difficultyTier: FastingDifficultyTier;
  windowSummary: string;
  description: string;
}

export interface FastingProtocolRecommendation {
  protocolId: FastingProtocolId;
  difficultyTier: FastingDifficultyTier;
  naturalFastHours: number;
  suggestedWindowLabel: string;
  reason: string;
}

export interface FastingPhaseMeta {
  id: 'digestion' | 'stabilization' | 'lipolysis' | 'ketosis' | 'autophagy';
  label: string;
  description: string;
  minHours: number;
  accentColor: string;
}

export interface ActiveFastProgress {
  isScheduled: boolean;
  startsInMs: number;
  elapsedMs: number;
  elapsedSeconds: number;
  elapsedHours: number;
  targetMs: number;
  remainingMs: number;
  overtimeMs: number;
  progressPct: number;
  completedTarget: boolean;
  estimatedEndMs: number;
  phase: FastingPhaseMeta;
}

export interface FeedingWindowSummary {
  fastStartMs: number;
  fastEndMs: number;
  feedingHours: number;
  feedingEndMs: number;
}

export const FASTING_PROTOCOLS: readonly FastingProtocolMeta[] = [
  {
    id: '12:12',
    label: '12:12',
    shortLabel: '12h jejum',
    defaultTargetHours: 12,
    difficultyTier: 'Iniciante',
    windowSummary: '12h de jejum · 12h alimentação',
    description: 'Porta de entrada suave para organizar horários das refeições.',
  },
  {
    id: '14:10',
    label: '14:10',
    shortLabel: '14h jejum',
    defaultTargetHours: 14,
    difficultyTier: 'Intermediário',
    windowSummary: '14h de jejum · 10h alimentação',
    description: 'Equilíbrio prático para manter constância durante a semana.',
  },
  {
    id: '16:8',
    label: '16:8',
    shortLabel: '16h jejum',
    defaultTargetHours: 16,
    difficultyTier: 'Avançado',
    windowSummary: '16h de jejum · 8h alimentação',
    description: 'Protocolo clássico de jejum diário.',
  },
  {
    id: '18:6',
    label: '18:6',
    shortLabel: '18h jejum',
    defaultTargetHours: 18,
    difficultyTier: 'Avançado',
    windowSummary: '18h de jejum · 6h alimentação',
    description: 'Janela reduzida para maior período pós-absortivo.',
  },
  {
    id: '20:4',
    label: '20:4',
    shortLabel: '20h jejum',
    defaultTargetHours: 20,
    difficultyTier: 'Experiente',
    windowSummary: '20h de jejum · 4h alimentação',
    description: 'Jejum avançado com janela concentrada.',
  },
  {
    id: 'omad',
    label: 'OMAD 23:1',
    shortLabel: '23h jejum',
    defaultTargetHours: 23,
    difficultyTier: 'Experiente',
    windowSummary: '23h de jejum · 1h alimentação',
    description: 'Uma refeição principal por dia.',
  },
  {
    id: 'custom',
    label: 'Personalizado',
    shortLabel: 'Livre',
    defaultTargetHours: 16,
    difficultyTier: 'Personalizado',
    windowSummary: 'Duração configurada por você',
    description: 'Escolha livremente entre 8h e 48h.',
  },
] as const;

export const FASTING_PROTOCOL_GROUPS: ReadonlyArray<{
  tier: FastingDifficultyTier;
  protocols: readonly FastingProtocolMeta[];
}> = [
  { tier: 'Iniciante', protocols: FASTING_PROTOCOLS.filter((p) => p.difficultyTier === 'Iniciante') },
  {
    tier: 'Intermediário',
    protocols: FASTING_PROTOCOLS.filter((p) => p.difficultyTier === 'Intermediário'),
  },
  { tier: 'Avançado', protocols: FASTING_PROTOCOLS.filter((p) => p.difficultyTier === 'Avançado') },
  { tier: 'Experiente', protocols: FASTING_PROTOCOLS.filter((p) => p.difficultyTier === 'Experiente') },
  {
    tier: 'Personalizado',
    protocols: FASTING_PROTOCOLS.filter((p) => p.difficultyTier === 'Personalizado'),
  },
];

export const FASTING_PHASES: readonly FastingPhaseMeta[] = [
  {
    id: 'digestion',
    label: 'Digestão e absorção',
    description: 'Energia vinda principalmente da última refeição.',
    minHours: 0,
    accentColor: '#38bdf8',
  },
  {
    id: 'stabilization',
    label: 'Estabilização glicêmica',
    description: 'Insulina em queda gradual e transição energética.',
    minHours: 4,
    accentColor: '#34d399',
  },
  {
    id: 'lipolysis',
    label: 'Ativação da lipólise',
    description: 'Maior mobilização de reservas de gordura.',
    minHours: 12,
    accentColor: '#22c55e',
  },
  {
    id: 'ketosis',
    label: 'Cetose leve e renovação',
    description: 'Produção crescente de corpos cetônicos.',
    minHours: 16,
    accentColor: '#a78bfa',
  },
  {
    id: 'autophagy',
    label: 'Jejum prolongado',
    description: 'Fase avançada de economia metabólica.',
    minHours: 24,
    accentColor: '#f59e0b',
  },
] as const;

export function getFastingProtocolMeta(id: FastingProtocolId): FastingProtocolMeta {
  return FASTING_PROTOCOLS.find((p) => p.id === id) ?? FASTING_PROTOCOLS[2];
}

export function resolveProtocolTargetHours(
  protocolId: FastingProtocolId,
  customTargetHours: number,
): number {
  if (protocolId === 'custom') {
    const clamped = Math.round(Math.min(48, Math.max(8, customTargetHours || 16)));
    return clamped;
  }
  return getFastingProtocolMeta(protocolId).defaultTargetHours;
}

export function getFastingPhaseMeta(elapsedHours: number): FastingPhaseMeta {
  let matched = FASTING_PHASES[0];
  for (const phase of FASTING_PHASES) {
    if (elapsedHours >= phase.minHours) {
      matched = phase;
    }
  }
  return matched;
}

export function computeActiveFastProgress(
  startedAtIso: string,
  targetHours: number,
  nowMs: number = Date.now(),
): ActiveFastProgress {
  const startMs = Date.parse(startedAtIso);
  const safeStartMs = Number.isFinite(startMs) ? startMs : nowMs;
  const safeTargetHours = Math.min(48, Math.max(8, targetHours || 16));
  const targetMs = safeTargetHours * 3_600_000;
  const isScheduled = safeStartMs > nowMs;
  const startsInMs = isScheduled ? safeStartMs - nowMs : 0;
  const elapsedMs = isScheduled ? 0 : Math.max(0, nowMs - safeStartMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const elapsedHours = elapsedMs / 3_600_000;
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const overtimeMs = isScheduled ? 0 : Math.max(0, elapsedMs - targetMs);
  const progressPct = isScheduled ? 0 : Math.min(100, Math.round((elapsedMs / targetMs) * 100));
  const completedTarget = !isScheduled && elapsedMs >= targetMs;
  const estimatedEndMs = safeStartMs + targetMs;
  const phase = getFastingPhaseMeta(elapsedHours);

  return {
    isScheduled,
    startsInMs,
    elapsedMs,
    elapsedSeconds,
    elapsedHours,
    targetMs,
    remainingMs,
    overtimeMs,
    progressPct,
    completedTarget,
    estimatedEndMs,
    phase,
  };
}

export function computeFeedingWindowSummary(
  startedAtIso: string,
  targetHours: number,
  nowMs: number = Date.now(),
): FeedingWindowSummary {
  const startMs = Date.parse(startedAtIso);
  const safeStartMs = Number.isFinite(startMs) ? startMs : nowMs;
  const safeTargetHours = Math.min(48, Math.max(8, targetHours || 16));
  const fastEndMs = safeStartMs + safeTargetHours * 3_600_000;
  const feedingHours = safeTargetHours >= 24 ? 0 : 24 - safeTargetHours;
  const feedingEndMs = fastEndMs + feedingHours * 3_600_000;
  return {
    fastStartMs: safeStartMs,
    fastEndMs,
    feedingHours,
    feedingEndMs,
  };
}

export function formatFastingClock(totalMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ].join(':');
}

export function formatFastingDurationShort(durationMinutes: number): string {
  const safe = Math.max(0, Math.round(durationMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}min`;
}

export function createDefaultFastingState(): FastingState {
  return {
    selectedProtocolId: '16:8',
    customTargetHours: 16,
    activeSession: null,
    history: [],
  };
}

export function parseTimeToMinutes(hhmm: string, fallbackMinutes: number): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return fallbackMinutes;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeNightlyNaturalFastHours(
  firstMealTime: string,
  lastMealTime: string,
): number {
  const firstMin = parseTimeToMinutes(firstMealTime, 8 * 60);
  const lastMin = parseTimeToMinutes(lastMealTime, 20 * 60);
  const diff = (firstMin - lastMin + 1440) % 1440;
  const hours = diff === 0 ? 12 : diff / 60;
  return Math.round(hours * 10) / 10;
}

export function recommendFastingProtocol(
  answers: FastingOnboardingAnswers,
): FastingProtocolRecommendation {
  const naturalFastHours = computeNightlyNaturalFastHours(
    answers.firstMealTime,
    answers.lastMealTime,
  );

  let protocolId: FastingProtocolId = '12:12';

  if (answers.experienceLevel === 'beginner') {
    if (answers.comfortBand === 'up_to_4h' && naturalFastHours < 13) {
      protocolId = '12:12';
    } else if (
      answers.comfortBand === '9_to_12h' ||
      answers.comfortBand === '12h_plus' ||
      (answers.primaryGoal === 'appetite_control' && naturalFastHours >= 14.5)
    ) {
      protocolId = naturalFastHours >= 14 ? '16:8' : '14:10';
    } else {
      protocolId = '14:10';
    }
  } else if (answers.experienceLevel === 'intermediate') {
    if (answers.comfortBand === 'up_to_4h') {
      protocolId = '12:12';
    } else if (answers.comfortBand === '5_to_8h') {
      protocolId = '14:10';
    } else if (answers.comfortBand === '12h_plus' && answers.primaryGoal === 'compact_window') {
      protocolId = '18:6';
    } else {
      protocolId = answers.primaryGoal === 'compact_window' && naturalFastHours >= 16 ? '18:6' : '16:8';
    }
  } else {
    if (answers.comfortBand === 'up_to_4h') {
      protocolId = '14:10';
    } else if (answers.comfortBand === '5_to_8h') {
      protocolId = '16:8';
    } else if (answers.comfortBand === '9_to_12h') {
      protocolId = answers.primaryGoal === 'compact_window' ? '18:6' : '16:8';
    } else {
      protocolId = answers.primaryGoal === 'compact_window' ? 'omad' : '20:4';
    }
  }

  const meta = getFastingProtocolMeta(protocolId);
  const lastMin = parseTimeToMinutes(answers.lastMealTime, 20 * 60);
  const suggestedFirstMin = lastMin + meta.defaultTargetHours * 60;
  const suggestedWindowLabel = `${formatMinutesToHHMM(suggestedFirstMin)} às ${formatMinutesToHHMM(lastMin)}`;

  const reason =
    protocolId === '12:12'
      ? `Com ${naturalFastHours}h de pausa noturna atual, o 12:12 organiza sua rotina sem desconforto.`
      : protocolId === '14:10'
        ? `Equilibra adaptação gradual com sua rotina atual (${naturalFastHours}h noturnas) e foco em constância.`
        : protocolId === '16:8'
          ? `Seu conforto e experiência combinam com o clássico 16:8 mantendo uma janela de 8h para refeições.`
          : protocolId === '18:6'
            ? `Indicado para quem já tolera períodos longos e prefere concentrar as refeições em 6h.`
            : protocolId === '20:4'
              ? `Protocolo avançado com janela de 4h alinhado à sua alta tolerância e experiência.`
              : `Uma refeição principal estruturada por dia (23h de jejum), indicado para perfil experiente.`;

  return {
    protocolId,
    difficultyTier: meta.difficultyTier,
    naturalFastHours,
    suggestedWindowLabel,
    reason,
  };
}

function formatCountdownPhrase(ms: number): string {
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours >= 1) {
    return minutes > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}min` : `${hours}h`;
  }
  if (minutes >= 1) {
    return `${minutes}min ${String(seconds).padStart(2, '0')}s`;
  }
  return 'menos de 1 min';
}

export function formatRemainingFirstMealBanner(
  remainingMs: number,
  overtimeMs: number,
  targetHours: number,
  startsInMs: number = 0,
): { headline: string; subline: string; completed: boolean; scheduled: boolean } {
  if (startsInMs > 0) {
    const phrase = formatCountdownPhrase(startsInMs);
    return {
      completed: false,
      scheduled: true,
      headline:
        phrase === 'menos de 1 min'
          ? 'Seu jejum começa em menos de 1 min'
          : `Jejum agendado · começa em ${phrase}`,
      subline: `Plano de ${targetHours}h aguardando horário de início`,
    };
  }

  if (remainingMs <= 0) {
    const extraMinutes = Math.floor(overtimeMs / 60_000);
    return {
      completed: true,
      scheduled: false,
      headline: `Meta de ${targetHours}h concluída · janela aberta`,
      subline:
        extraMinutes > 0
          ? `Você já superou a meta em ${formatFastingDurationShort(extraMinutes)}`
          : 'Você já pode fazer sua primeira refeição quando quiser',
    };
  }

  const phrase = formatCountdownPhrase(remainingMs);
  if (phrase === 'menos de 1 min') {
    return {
      completed: false,
      scheduled: false,
      headline: 'Falta menos de 1 min para sua primeira refeição',
      subline: 'Quase lá — janela alimentar prestes a abrir',
    };
  }

  return {
    completed: false,
    scheduled: false,
    headline: `Faltam ${phrase} para sua primeira refeição`,
    subline: `Protocolo de ${targetHours}h em andamento`,
  };
}

export function startFastingSessionState(
  current: FastingState | null,
  options: {
    protocolId: FastingProtocolId;
    customTargetHours?: number;
    startedAtIso?: string;
    sessionId?: string;
  },
): FastingState {
  const base = current ?? createDefaultFastingState();
  const customHours =
    options.customTargetHours !== undefined
      ? Math.round(Math.min(48, Math.max(8, options.customTargetHours)))
      : base.customTargetHours;
  const targetHours = resolveProtocolTargetHours(options.protocolId, customHours);
  const startedAtIso = options.startedAtIso ?? new Date().toISOString();
  const id =
    options.sessionId ??
    `fast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    ...base,
    selectedProtocolId: options.protocolId,
    customTargetHours: customHours,
    activeSession: {
      id,
      protocolId: options.protocolId,
      targetHours,
      startedAtIso,
    },
    history: base.history,
  };
}

export function finishFastingSessionState(
  current: FastingState | null,
  endedAtIso: string = new Date().toISOString(),
): FastingState {
  const base = current ?? createDefaultFastingState();
  if (!base.activeSession) return base;

  const startMs = Date.parse(base.activeSession.startedAtIso);
  const endMs = Date.parse(endedAtIso);
  const durationMinutes =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
      ? Math.round((endMs - startMs) / 60_000)
      : 0;

  if (durationMinutes < 1) {
    return {
      ...base,
      activeSession: null,
    };
  }

  const completedTarget = durationMinutes >= base.activeSession.targetHours * 60;
  const nextEntry = {
    id: base.activeSession.id,
    protocolId: base.activeSession.protocolId,
    targetHours: base.activeSession.targetHours,
    startedAtIso: base.activeSession.startedAtIso,
    endedAtIso,
    durationMinutes,
    completedTarget,
  };

  return {
    ...base,
    activeSession: null,
    history: [nextEntry, ...base.history].slice(0, 30),
  };
}

export function cancelFastingSessionState(current: FastingState | null): FastingState {
  const base = current ?? createDefaultFastingState();
  return {
    ...base,
    activeSession: null,
  };
}

const WEEKDAY_SHORT_PT: Readonly<Record<WeekdayIndex, string>> = {
  0: 'Dom',
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
};

export function formatRoutineWeekdaysSummary(weekdays: readonly WeekdayIndex[]): string {
  const unique = Array.from(new Set(weekdays)).sort((a, b) => a - b);
  if (unique.length === 0 || unique.length === 7) return 'Todos os dias';
  if (unique.length === 5 && unique.every((d, i) => d === i + 1)) return 'Seg a Sex';
  if (unique.length === 2 && unique[0] === 0 && unique[1] === 6) return 'Fins de semana';
  return unique.map((d) => WEEKDAY_SHORT_PT[d]).join(', ');
}

function buildLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildCycleObject(
  params: {
    cycleKey: string;
    source: 'routine' | 'session';
    protocolId: FastingProtocolId;
    targetHours: number;
    startMs: number;
    routineWeekdays?: readonly WeekdayIndex[];
  },
  nowMs: number,
): ResolvedFastingCycle {
  const safeTargetHours = Math.min(48, Math.max(8, params.targetHours || 16));
  const targetMs = safeTargetHours * 3_600_000;
  const endMs = params.startMs + targetMs;
  const startedAtIso = new Date(params.startMs).toISOString();

  if (nowMs < params.startMs) {
    const startsInMs = params.startMs - nowMs;
    const isPreFast = startsInMs <= FASTING_PRE_START_WINDOW_MS;
    const preFastPct = isPreFast
      ? Math.max(0, Math.min(100, Math.round(((FASTING_PRE_START_WINDOW_MS - startsInMs) / FASTING_PRE_START_WINDOW_MS) * 100)))
      : 0;
    return {
      cycleKey: params.cycleKey,
      source: params.source,
      protocolId: params.protocolId,
      targetHours: safeTargetHours,
      startedAtIso,
      startMs: params.startMs,
      endMs,
      phase: isPreFast ? 'pre_fast' : 'scheduled_later',
      showOnDashboard: isPreFast,
      startsInMs,
      elapsedMs: 0,
      remainingMs: targetMs,
      progressPct: preFastPct,
      phaseMeta: getFastingPhaseMeta(0),
      routineWeekdays: params.routineWeekdays,
    };
  }

  if (nowMs < endMs) {
    const elapsedMs = Math.max(0, nowMs - params.startMs);
    const remainingMs = Math.max(0, endMs - nowMs);
    const progressPct = Math.min(100, Math.round((elapsedMs / targetMs) * 100));
    return {
      cycleKey: params.cycleKey,
      source: params.source,
      protocolId: params.protocolId,
      targetHours: safeTargetHours,
      startedAtIso,
      startMs: params.startMs,
      endMs,
      phase: 'active',
      showOnDashboard: true,
      startsInMs: 0,
      elapsedMs,
      remainingMs,
      progressPct,
      phaseMeta: getFastingPhaseMeta(elapsedMs / 3_600_000),
      routineWeekdays: params.routineWeekdays,
    };
  }

  // Janela de refeição aberta (aguardando confirmação do usuário: Cumpri / Quebrei)
  return {
    cycleKey: params.cycleKey,
    source: params.source,
    protocolId: params.protocolId,
    targetHours: safeTargetHours,
    startedAtIso,
    startMs: params.startMs,
    endMs,
    phase: 'window_open',
    showOnDashboard: true,
    startsInMs: 0,
    elapsedMs: targetMs,
    remainingMs: 0,
    progressPct: 100,
    phaseMeta: getFastingPhaseMeta(safeTargetHours),
    routineWeekdays: params.routineWeekdays,
  };
}

/**
 * Resolve o ciclo de jejum mais relevante no instante `nowMs`, unificando sessão avulsa e rotina recorrente.
 * Regras de visibilidade na Dashboard:
 * - `pre_fast` (faltando <= 1h para começar): visível com cronômetro regressivo;
 * - `active` (durante o jejum): visível com barra e tempo restante;
 * - `window_open` (horário de liberação): visível até o usuário confirmar Cumpri ou Quebrei;
 * - `scheduled_later` (mais de 1h antes do início): oculto na Dashboard.
 */
export function resolveCurrentFastingCycle(
  state: FastingState | null | undefined,
  nowMs: number = Date.now(),
): ResolvedFastingCycle | null {
  if (!state) return null;

  if (state.activeSession) {
    const startMs = Date.parse(state.activeSession.startedAtIso);
    const safeStartMs = Number.isFinite(startMs) ? startMs : nowMs;
    return buildCycleObject(
      {
        cycleKey: `session:${state.activeSession.id}`,
        source: 'session',
        protocolId: state.activeSession.protocolId,
        targetHours: state.activeSession.targetHours,
        startMs: safeStartMs,
      },
      nowMs,
    );
  }

  const routine = state.routine;
  if (!routine || !routine.enabled || routine.weekdays.length === 0) {
    return null;
  }

  const resolvedSet = new Set(state.resolvedCycleKeys ?? []);
  for (const h of state.history) {
    if (h.cycleKey) resolvedSet.add(h.cycleKey);
  }

  const startMinutes = parseTimeToMinutes(routine.startTime, 20 * 60);
  const startHour = Math.floor(startMinutes / 60);
  const startMin = startMinutes % 60;
  const effectiveFromMs = Date.parse(routine.effectiveFromIso ?? routine.updatedAtIso);
  const safeEffectiveFromMs = Number.isFinite(effectiveFromMs) ? effectiveFromMs : 0;
  const weekdaySet = new Set(routine.weekdays);
  const baseDate = new Date(nowMs);
  baseDate.setHours(0, 0, 0, 0);

  const candidates: ResolvedFastingCycle[] = [];

  for (let offset = -2; offset <= 7; offset += 1) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + offset);
    const wd = d.getDay() as WeekdayIndex;
    if (!weekdaySet.has(wd)) continue;

    const cycleDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), startHour, startMin, 0, 0);
    const startMs = cycleDate.getTime();
    const cycleKey = `routine:${buildLocalDateKey(cycleDate)}|${routine.startTime}`;

    if (resolvedSet.has(cycleKey)) continue;
    // Ignora ciclos cujo início é anterior à criação/ativação da rotina (tolerância de 1 min para "Agora")
    if (startMs < safeEffectiveFromMs - 60_000) continue;

    candidates.push(
      buildCycleObject(
        {
          cycleKey,
          source: 'routine',
          protocolId: routine.protocolId,
          targetHours: routine.targetHours,
          startMs,
          routineWeekdays: routine.weekdays,
        },
        nowMs,
      ),
    );
  }

  // 1. Ciclo atualmente em jejum
  const active = candidates.find((c) => c.phase === 'active');
  if (active) return active;

  // 2. Ciclo mais recente com janela aberta aguardando confirmação (Cumpri / Quebrei)
  const openWindows = candidates
    .filter((c) => c.phase === 'window_open')
    .sort((a, b) => b.endMs - a.endMs);
  if (openWindows.length > 0) return openWindows[0];

  // 3. Próximo ciclo futuro (pre_fast <= 1h ou scheduled_later > 1h)
  const upcoming = candidates
    .filter((c) => c.phase === 'pre_fast' || c.phase === 'scheduled_later')
    .sort((a, b) => a.startMs - b.startMs);
  return upcoming[0] ?? null;
}

export function formatFastingCycleBannerCopy(cycle: ResolvedFastingCycle): {
  headline: string;
  subline: string;
} {
  if (cycle.phase === 'pre_fast') {
    const phrase = formatCountdownPhrase(cycle.startsInMs);
    return {
      headline:
        phrase === 'menos de 1 min'
          ? 'Seu jejum começa em menos de 1 min'
          : `Seu jejum começa em ${phrase}`,
      subline: `Protocolo de ${cycle.targetHours}h pronto para iniciar`,
    };
  }

  if (cycle.phase === 'window_open') {
    return {
      headline: 'Janela de refeição aberta',
      subline: `Você cumpriu seu jejum de ${cycle.targetHours}h? (+10 NutryCoins)`,
    };
  }

  if (cycle.phase === 'active') {
    const phrase = formatCountdownPhrase(cycle.remainingMs);
    return {
      headline:
        phrase === 'menos de 1 min'
          ? 'Falta menos de 1 min para sua primeira refeição'
          : `Faltam ${phrase} para sua primeira refeição`,
      subline: `Protocolo de ${cycle.targetHours}h em andamento`,
    };
  }

  const phrase = formatCountdownPhrase(cycle.startsInMs);
  return {
    headline: `Próximo jejum em ${phrase}`,
    subline: `Protocolo de ${cycle.targetHours}h agendado`,
  };
}

export function getCompletedFastsCount(state: FastingState | null | undefined): number {
  if (!state) return 0;
  const fromHistory = state.history.filter((entry) => entry.completedTarget).length;
  const storedTotal =
    typeof state.completedFastsTotal === 'number' && Number.isFinite(state.completedFastsTotal)
      ? Math.max(0, Math.round(state.completedFastsTotal))
      : 0;
  return Math.max(fromHistory, storedTotal);
}

function appendResolvedCycleKey(existing: readonly string[] | undefined, cycleKey: string): string[] {
  const next = [cycleKey, ...(existing ?? []).filter((k) => k !== cycleKey)];
  return next.slice(0, 30);
}

export function confirmFastingCycleCompleted(
  current: FastingState | null,
  cycle: ResolvedFastingCycle,
  confirmedAtIso: string = new Date().toISOString(),
): FastingState {
  const base = current ?? createDefaultFastingState();
  const alreadyRecorded =
    (base.resolvedCycleKeys ?? []).includes(cycle.cycleKey) ||
    base.history.some((h) => h.cycleKey === cycle.cycleKey);
  if (alreadyRecorded) {
    return {
      ...base,
      activeSession: cycle.source === 'session' ? null : base.activeSession,
    };
  }

  const nextCompletedTotal = getCompletedFastsCount(base) + 1;
  const entry = {
    id: `fast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    protocolId: cycle.protocolId,
    targetHours: cycle.targetHours,
    startedAtIso: cycle.startedAtIso,
    endedAtIso: new Date(cycle.endMs).toISOString(),
    durationMinutes: cycle.targetHours * 60,
    completedTarget: true,
    status: 'completed' as const,
    cycleKey: cycle.cycleKey,
  };
  void confirmedAtIso;

  return {
    ...base,
    activeSession: cycle.source === 'session' ? null : base.activeSession,
    history: [entry, ...base.history].slice(0, 30),
    resolvedCycleKeys: appendResolvedCycleKey(base.resolvedCycleKeys, cycle.cycleKey),
    completedFastsTotal: nextCompletedTotal,
  };
}

export function confirmFastingCycleBroken(
  current: FastingState | null,
  cycle: ResolvedFastingCycle,
  brokenAtIso: string = new Date().toISOString(),
  customDurationMinutes?: number,
): FastingState {
  const base = current ?? createDefaultFastingState();
  const nowMs = Date.parse(brokenAtIso);
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const targetMinutes = cycle.targetHours * 60;
  const computedMinutes =
    typeof customDurationMinutes === 'number' && Number.isFinite(customDurationMinutes)
      ? Math.max(0, Math.min(targetMinutes - 1, Math.round(customDurationMinutes)))
      : cycle.phase === 'active'
        ? Math.max(0, Math.min(targetMinutes - 1, Math.round((safeNowMs - cycle.startMs) / 60_000)))
        : 0;

  const entry = {
    id: `fast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    protocolId: cycle.protocolId,
    targetHours: cycle.targetHours,
    startedAtIso: cycle.startedAtIso,
    endedAtIso: brokenAtIso,
    durationMinutes: computedMinutes,
    completedTarget: false,
    status: 'broken' as const,
    cycleKey: cycle.cycleKey,
  };

  return {
    ...base,
    activeSession: cycle.source === 'session' ? null : base.activeSession,
    history: [entry, ...base.history].slice(0, 30),
    resolvedCycleKeys: appendResolvedCycleKey(base.resolvedCycleKeys, cycle.cycleKey),
  };
}

export function skipFastingCycleState(
  current: FastingState | null,
  cycle: ResolvedFastingCycle,
): FastingState {
  const base = current ?? createDefaultFastingState();
  return {
    ...base,
    activeSession: cycle.source === 'session' ? null : base.activeSession,
    resolvedCycleKeys: appendResolvedCycleKey(base.resolvedCycleKeys, cycle.cycleKey),
  };
}

export function saveFastingRoutineState(
  current: FastingState | null,
  options: {
    protocolId: FastingProtocolId;
    customTargetHours?: number;
    startTime: string;
    weekdays: readonly WeekdayIndex[];
    nowIso?: string;
    onboardingAnswers?: FastingOnboardingAnswers;
    recommendedProtocolId?: FastingProtocolId;
  },
): FastingState {
  const base = current ?? createDefaultFastingState();
  const customHours =
    options.customTargetHours !== undefined
      ? Math.round(Math.min(48, Math.max(8, options.customTargetHours)))
      : base.customTargetHours;
  const targetHours = resolveProtocolTargetHours(options.protocolId, customHours);
  const nowIso = options.nowIso ?? new Date().toISOString();
  const weekdays =
    options.weekdays.length > 0
      ? (Array.from(new Set(options.weekdays)).sort((a, b) => a - b) as WeekdayIndex[])
      : [...ALL_FASTING_WEEKDAYS];

  const routine: FastingRoutine = {
    enabled: true,
    protocolId: options.protocolId,
    targetHours,
    startTime: options.startTime,
    weekdays,
    effectiveFromIso: nowIso,
    updatedAtIso: nowIso,
  };

  return {
    ...base,
    selectedProtocolId: options.protocolId,
    customTargetHours: customHours,
    activeSession: null,
    routine,
    onboardingCompleted: true,
    ...(options.recommendedProtocolId ? { recommendedProtocolId: options.recommendedProtocolId } : {}),
    ...(options.onboardingAnswers ? { onboardingAnswers: options.onboardingAnswers } : {}),
  };
}

export function toggleFastingRoutineEnabledState(
  current: FastingState | null,
  enabled: boolean,
  nowIso: string = new Date().toISOString(),
): FastingState {
  const base = current ?? createDefaultFastingState();
  if (!base.routine) return base;
  return {
    ...base,
    routine: {
      ...base.routine,
      enabled,
      ...(enabled ? { effectiveFromIso: nowIso } : {}),
      updatedAtIso: nowIso,
    },
  };
}
