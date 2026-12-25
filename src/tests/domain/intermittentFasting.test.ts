import { describe, expect, it } from 'vitest';
import {
  FASTING_PROTOCOL_GROUPS,
  FASTING_PROTOCOLS,
  cancelFastingSessionState,
  computeActiveFastProgress,
  finishFastingSessionState,
  formatFastingClock,
  formatRemainingFirstMealBanner,
  getFastingPhaseMeta,
  recommendFastingProtocol,
  startFastingSessionState,
} from '@/domain/habits/intermittentFasting';

describe('intermittentFasting (v1.33.0)', () => {
  it('inclui os protocolos 12:12, 14:10, 16:8, 18:6, 20:4, OMAD 23:1 e Personalizado', () => {
    const ids = FASTING_PROTOCOLS.map((p) => p.id);
    expect(ids).toEqual(['12:12', '14:10', '16:8', '18:6', '20:4', 'omad', 'custom']);
  });

  it('calcula tempo decorrido, restante, progresso e fase corretamente', () => {
    const startMs = Date.parse('2026-12-25T00:00:00.000Z');
    const nowMs = startMs + 13 * 3_600_000; // 13h depois em protocolo 16:8

    const progress = computeActiveFastProgress('2026-12-25T00:00:00.000Z', 16, nowMs);
    expect(progress.progressPct).toBe(81);
    expect(progress.completedTarget).toBe(false);
    expect(progress.phase.id).toBe('lipolysis');
    expect(formatFastingClock(progress.remainingMs)).toBe('03:00:00');
  });

  it('inicia, conclui registrando no histórico e permite cancelar sem poluir histórico', () => {
    const started = startFastingSessionState(null, {
      protocolId: '16:8',
      startedAtIso: '2026-12-24T20:00:00.000Z',
      sessionId: 'fast-1',
    });
    expect(started.activeSession?.targetHours).toBe(16);

    const finished = finishFastingSessionState(started, '2026-12-25T13:00:00.000Z'); // 17h -> bateu 16h
    expect(finished.activeSession).toBeNull();
    expect(finished.history).toHaveLength(1);
    expect(finished.history[0].completedTarget).toBe(true);
    expect(finished.history[0].durationMinutes).toBe(1020);

    const started2 = startFastingSessionState(finished, {
      protocolId: 'custom',
      customTargetHours: 20,
      startedAtIso: '2026-12-25T14:00:00.000Z',
      sessionId: 'fast-2',
    });
    const canceled = cancelFastingSessionState(started2);
    expect(canceled.activeSession).toBeNull();
    expect(canceled.history).toHaveLength(1);
    expect(getFastingPhaseMeta(26).id).toBe('autophagy');
  });

  it('categoriza os protocolos por nível e recomenda conforme questionário guiado (v1.34.0)', () => {
    const groupTiers = FASTING_PROTOCOL_GROUPS.map((g) => g.tier);
    expect(groupTiers).toEqual([
      'Iniciante',
      'Intermediário',
      'Avançado',
      'Experiente',
      'Personalizado',
    ]);

    const beginnerRec = recommendFastingProtocol({
      firstMealTime: '08:00',
      lastMealTime: '20:00',
      comfortBand: 'up_to_4h',
      experienceLevel: 'beginner',
      primaryGoal: 'routine',
    });
    expect(beginnerRec.protocolId).toBe('12:12');
    expect(beginnerRec.difficultyTier).toBe('Iniciante');

    const advancedRec = recommendFastingProtocol({
      firstMealTime: '12:00',
      lastMealTime: '20:00',
      comfortBand: '9_to_12h',
      experienceLevel: 'intermediate',
      primaryGoal: 'appetite_control',
    });
    expect(advancedRec.protocolId).toBe('16:8');
    expect(advancedRec.difficultyTier).toBe('Avançado');

    const banner = formatRemainingFirstMealBanner(4 * 3_600_000 + 15 * 60_000, 0, 16);
    expect(banner.completed).toBe(false);
    expect(banner.scheduled).toBe(false);
    expect(banner.headline).toBe('Faltam 4h 15min para sua primeira refeição');

    const futureStartIso = '2026-12-25T20:00:00.000Z';
    const scheduledNowMs = Date.parse('2026-12-25T18:00:00.000Z');
    const scheduledProgress = computeActiveFastProgress(futureStartIso, 16, scheduledNowMs);
    expect(scheduledProgress.isScheduled).toBe(true);
    expect(scheduledProgress.elapsedMs).toBe(0);
    expect(scheduledProgress.startsInMs).toBe(2 * 3_600_000);
    const scheduledBanner = formatRemainingFirstMealBanner(
      scheduledProgress.remainingMs,
      scheduledProgress.overtimeMs,
      16,
      scheduledProgress.startsInMs,
    );
    expect(scheduledBanner.scheduled).toBe(true);
    expect(scheduledBanner.headline).toBe('Jejum agendado · começa em 2h');

    const completedBanner = formatRemainingFirstMealBanner(0, 30 * 60_000, 16);
    expect(completedBanner.completed).toBe(true);
    expect(completedBanner.headline).toMatch(/Meta de 16h concluída/i);
  });
});
