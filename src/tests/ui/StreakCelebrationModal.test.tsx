import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StreakCelebrationModal } from '@/components/StreakCelebrationModal/StreakCelebrationModal';
import type { DailyStreakSummary } from '@/domain/types';

const SUMMARY: DailyStreakSummary = {
  evaluatedDate: '2026-12-24',
  currentStreak: 10,
  bestStreak: 10,
  totalActiveDays: 10,
  isTodayCompleted: true,
  todayCriteria: {
    meal: true,
    secondaryCategories: [],
    secondaryMet: false,
    isValidDay: true,
  },
  lastCompletedDate: '2026-12-24',
};

describe('StreakCelebrationModal — cor dinâmica do fogo', () => {
  it('aplica variáveis CSS da cor da chama equipada no pop-up comemorativo', () => {
    render(
      <StreakCelebrationModal
        summary={SUMMARY}
        flame={{
          tier: 'flame_cosmic',
          imagePath: '/assets/loja/flame-cosmic.png',
          label: 'Chama Cósmica (Lendária)',
        }}
        streakGoalDays={30}
        onContinue={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.style.getPropertyValue('--celebration-glow-rgb')).toBe('192, 132, 252');
    expect(dialog.style.getPropertyValue('--celebration-accent')).toBe('#c084fc');
  });
});
