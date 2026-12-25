import type { FastingProtocolId, FastingState } from '@/domain/types';

export interface FastingProtocolMeta {
  id: FastingProtocolId;
  label: string;
  shortLabel: string;
  defaultTargetHours: number;
  windowSummary: string;
  description: string;
}

export interface FastingPhaseMeta {
  id: 'digestion' | 'stabilization' | 'lipolysis' | 'ketosis' | 'autophagy';
  label: string;
  description: string;
  minHours: number;
  accentColor: string;
}

export interface ActiveFastProgress {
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

export const FASTING_PROTOCOLS: readonly FastingProtocolMeta[] = [
  {
    id: '12:12',
    label: '12:12',
    shortLabel: '12h jejum',
    defaultTargetHours: 12,
    windowSummary: '12h de jejum · 12h alimentação',
    description: 'Porta de entrada suave para organizar horários das refeições.',
  },
  {
    id: '14:10',
    label: '14:10',
    shortLabel: '14h jejum',
    defaultTargetHours: 14,
    windowSummary: '14h de jejum · 10h alimentação',
    description: 'Equilíbrio prático para manter constância durante a semana.',
  },
  {
    id: '16:8',
    label: '16:8',
    shortLabel: '16h jejum',
    defaultTargetHours: 16,
    windowSummary: '16h de jejum · 8h alimentação',
    description: 'Protocolo clássico de jejum diário.',
  },
  {
    id: '18:6',
    label: '18:6',
    shortLabel: '18h jejum',
    defaultTargetHours: 18,
    windowSummary: '18h de jejum · 6h alimentação',
    description: 'Janela reduzida para maior período pós-absortivo.',
  },
  {
    id: '20:4',
    label: '20:4',
    shortLabel: '20h jejum',
    defaultTargetHours: 20,
    windowSummary: '20h de jejum · 4h alimentação',
    description: 'Jejum avançado com janela concentrada.',
  },
  {
    id: 'omad',
    label: 'OMAD 23:1',
    shortLabel: '23h jejum',
    defaultTargetHours: 23,
    windowSummary: '23h de jejum · 1h alimentação',
    description: 'Uma refeição principal por dia.',
  },
  {
    id: 'custom',
    label: 'Personalizado',
    shortLabel: 'Livre',
    defaultTargetHours: 16,
    windowSummary: 'Duração configurada por você',
    description: 'Escolha livremente entre 8h e 48h.',
  },
] as const;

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
  const elapsedMs = Math.max(0, nowMs - safeStartMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const elapsedHours = elapsedMs / 3_600_000;
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const overtimeMs = Math.max(0, elapsedMs - targetMs);
  const progressPct = Math.min(100, Math.round((elapsedMs / targetMs) * 100));
  const completedTarget = elapsedMs >= targetMs;
  const estimatedEndMs = safeStartMs + targetMs;
  const phase = getFastingPhaseMeta(elapsedHours);

  return {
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
