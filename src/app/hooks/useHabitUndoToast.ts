import { useCallback, useMemo } from 'react';
import { DailyHabitService } from '@/application/DailyHabitService';
import { useRepositories } from '@/app/providers/useRepositories';
import { useToast } from '@/components/ui';
import { formatSleepDuration } from '@/domain/habits/habitMetricsCalculator';
import {
  popSleepUndo,
  popStepsUndo,
  popWaterUndo,
} from '@/domain/habits/habitUndoHistory';
import type { ISODateString } from '@/domain/types';

export type HabitUndoKind = 'water' | 'steps' | 'sleep';

export const HABIT_UNDO_APPLIED_EVENT = 'nutryon:habit-undo-applied';

export interface HabitUndoAppliedDetail {
  kind: HabitUndoKind;
  date: ISODateString;
  userId: string;
}

export interface ShowHabitUndoToastInput {
  kind: HabitUndoKind;
  userId: string;
  date: ISODateString;
  message: string;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/**
 * Hook compartilhado para exibir toast com ação "Desfazer" integrada à pilha
 * unificada (`sessionStorage`) entre Dashboard e `/habitos`.
 */
export function useHabitUndoToast() {
  const { dailyHabits, profilePlans, preferences } = useRepositories();
  const { showToast } = useToast();

  const habitService = useMemo(
    () => new DailyHabitService(dailyHabits, profilePlans, preferences),
    [dailyHabits, profilePlans, preferences],
  );

  const showHabitUndoToast = useCallback(
    ({ kind, userId, date, message }: ShowHabitUndoToastInput) => {
      showToast({
        message,
        tone: 'success',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            if (kind === 'water') {
              const popped = popWaterUndo(userId, date);
              if (popped.value === undefined) return;
              const restored = await habitService.addWaterMl(userId, date, -popped.value);
              showToast({
                message: `Água restaurada para ${restored.waterMl} ml.`,
                tone: 'info',
              });
            } else if (kind === 'steps') {
              const popped = popStepsUndo(userId, date);
              if (popped.value === undefined) return;
              const restored = await habitService.addSteps(userId, date, -popped.value);
              showToast({
                message: `Passos restaurados para ${integerFormatter.format(restored.steps)}.`,
                tone: 'info',
              });
            } else {
              const popped = popSleepUndo(userId, date);
              if (!popped.hasValue) return;
              await habitService.setSleepHours(userId, date, popped.value);
              showToast({
                message:
                  popped.value !== null
                    ? `Sono restaurado para ${formatSleepDuration(popped.value)}.`
                    : 'Registro de sono desfeito.',
                tone: 'info',
              });
            }

            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent<HabitUndoAppliedDetail>(HABIT_UNDO_APPLIED_EVENT, {
                  detail: { kind, date, userId },
                }),
              );
            }
          },
        },
      });
    },
    [habitService, showToast],
  );

  return { showHabitUndoToast };
}
