import { describe, expect, it } from 'vitest';
import {
  ALL_FASTING_WEEKDAYS,
  FASTING_PROTOCOL_GROUPS,
  FASTING_PROTOCOLS,
  cancelFastingSessionState,
  computeActiveFastProgress,
  confirmFastingCycleBroken,
  confirmFastingCycleCompleted,
  finishFastingSessionState,
  formatFastingClock,
  formatFastingCycleBannerCopy,
  formatRemainingFirstMealBanner,
  getCompletedFastsCount,
  getFastingPhaseMeta,
  recommendFastingProtocol,
  resolveCurrentFastingCycle,
  saveFastingRoutineState,
  startFastingSessionState,
} from '@/domain/habits/intermittentFasting';
import {
  FASTING_COMPLETED_REWARD_COINS,
  calculateEarnedNutryCoins,
} from '@/domain/shop/streakShop';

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

  it('resolve rotina recorrente nas 3 janelas exatas da Dash e premia +10 NutryCoins ao cumprir (v1.37.0)', () => {
    const createdAt = new Date(2026, 11, 25, 10, 0, 0, 0);
    const state = saveFastingRoutineState(null, {
      protocolId: '16:8',
      startTime: '20:00',
      weekdays: ALL_FASTING_WEEKDAYS,
      nowIso: createdAt.toISOString(),
    });

    // 1. 18:00 (faltando 2h) -> scheduled_later, oculto na Dashboard
    const at1800 = new Date(2026, 11, 25, 18, 0, 0, 0).getTime();
    const cycle1800 = resolveCurrentFastingCycle(state, at1800);
    expect(cycle1800?.phase).toBe('scheduled_later');
    expect(cycle1800?.showOnDashboard).toBe(false);

    // 2. 19:20 (faltando 40min <= 1h) -> pre_fast, visível na Dashboard
    const at1920 = new Date(2026, 11, 25, 19, 20, 0, 0).getTime();
    const cycle1920 = resolveCurrentFastingCycle(state, at1920);
    expect(cycle1920?.phase).toBe('pre_fast');
    expect(cycle1920?.showOnDashboard).toBe(true);
    expect(formatFastingCycleBannerCopy(cycle1920!).headline).toMatch(/Seu jejum começa em/i);

    // 3. 23:00 (durante o jejum) -> active, visível na Dashboard
    const at2300 = new Date(2026, 11, 25, 23, 0, 0, 0).getTime();
    const cycle2300 = resolveCurrentFastingCycle(state, at2300);
    expect(cycle2300?.phase).toBe('active');
    expect(cycle2300?.showOnDashboard).toBe(true);

    // 4. Dia seguinte 14:30 (2h30 após liberação às 12:00 sem confirmar) -> window_open permanece visível até confirmar
    const at1430Next = new Date(2026, 11, 26, 14, 30, 0, 0).getTime();
    const cycleOpen = resolveCurrentFastingCycle(state, at1430Next);
    expect(cycleOpen?.phase).toBe('window_open');
    expect(cycleOpen?.showOnDashboard).toBe(true);
    expect(formatFastingCycleBannerCopy(cycleOpen!).headline).toBe('Janela de refeição aberta');

    // 5. Confirma cumprimento -> grava +10 NutryCoins e avança para próximo ciclo (oculto na Dash às 14:30)
    const afterComplete = confirmFastingCycleCompleted(state, cycleOpen!);
    expect(getCompletedFastsCount(afterComplete)).toBe(1);
    expect(afterComplete.history[0].status).toBe('completed');
    expect(afterComplete.history[0].durationMinutes).toBe(16 * 60);

    const nextCycle = resolveCurrentFastingCycle(afterComplete, at1430Next);
    expect(nextCycle?.phase).toBe('scheduled_later');
    expect(nextCycle?.showOnDashboard).toBe(false);

    const coins = calculateEarnedNutryCoins({
      mealLogs: [],
      dailyHabits: [],
      exerciseEntries: [],
      completedFastsCount: getCompletedFastsCount(afterComplete),
    });
    expect(coins.fastingCoins).toBe(FASTING_COMPLETED_REWARD_COINS);
    expect(coins.totalCoins).toBe(10);

    // 6. Confirma quebra no ciclo seguinte -> status 'broken' e não adiciona moedas
    const nextDayOpenMs = new Date(2026, 11, 27, 12, 15, 0, 0).getTime();
    const nextDayOpen = resolveCurrentFastingCycle(afterComplete, nextDayOpenMs);
    expect(nextDayOpen?.phase).toBe('window_open');
    const afterBreak = confirmFastingCycleBroken(afterComplete, nextDayOpen!);
    expect(afterBreak.history[0].status).toBe('broken');
    expect(afterBreak.history[0].completedTarget).toBe(false);
    expect(getCompletedFastsCount(afterBreak)).toBe(1);
  });
});
