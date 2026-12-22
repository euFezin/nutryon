import { describe, expect, it } from 'vitest';
import { isNightlySummaryWindow } from '@/domain/summary/summarySchedule';

describe('summarySchedule (janela noturna 21:00–23:59)', () => {
  it('retorna true apenas entre 21:00 e 23:59 no horário local', () => {
    expect(isNightlySummaryWindow(new Date(2026, 11, 22, 0, 0, 0))).toBe(false);
    expect(isNightlySummaryWindow(new Date(2026, 11, 22, 14, 30, 0))).toBe(false);
    expect(isNightlySummaryWindow(new Date(2026, 11, 22, 20, 59, 59))).toBe(false);
    expect(isNightlySummaryWindow(new Date(2026, 11, 22, 21, 0, 0))).toBe(true);
    expect(isNightlySummaryWindow(new Date(2026, 11, 22, 22, 15, 0))).toBe(true);
    expect(isNightlySummaryWindow(new Date(2026, 11, 22, 23, 59, 59))).toBe(true);
  });
});
