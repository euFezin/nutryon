import { useEffect, useState } from 'react';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString } from '@/domain/types';

function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0,
  );
  return Math.max(1_000, nextMidnight.getTime() - now.getTime());
}

/**
 * Mantém a data local atual (`YYYY-MM-DD`) sincronizada durante a virada do dia
 * sem polling contínuo, usando um único agendamento para a próxima meia-noite local
 * combinado com revalidação ao retornar o foco ou visibilidade da aba.
 */
export function useLocalDate(): ISODateString {
  const [today, setToday] = useState<ISODateString>(() => toLocalISODate());

  useEffect(() => {
    const syncDate = () => {
      const current = toLocalISODate();
      setToday((prev) => (prev === current ? prev : current));
    };

    const timerId = window.setTimeout(syncDate, msUntilNextLocalMidnight());

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        syncDate();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', syncDate);

    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', syncDate);
    };
  }, [today]);

  return today;
}
