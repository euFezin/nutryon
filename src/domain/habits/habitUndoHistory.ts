import type { ISODateString } from '@/domain/types';

export interface HabitUndoState {
  water: number[];
  steps: number[];
  sleep: Array<number | null>;
}

const MAX_UNDO_ITEMS = 20;

const EMPTY_UNDO_STATE: HabitUndoState = {
  water: [],
  steps: [],
  sleep: [],
};

function buildStorageKey(userId: string, date: ISODateString): string {
  return `nutryon:habit-undo:${userId}:${date}`;
}

function getSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0)
    .slice(-MAX_UNDO_ITEMS);
}

function sanitizeSleepArray(raw: unknown): Array<number | null> {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (v): v is number | null =>
        v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 24),
    )
    .slice(-MAX_UNDO_ITEMS);
}

export function readHabitUndoState(userId: string, date: ISODateString): HabitUndoState {
  const storage = getSessionStorage();
  if (!storage) return { water: [], steps: [], sleep: [] };

  try {
    const raw = storage.getItem(buildStorageKey(userId, date));
    if (!raw) return { water: [], steps: [], sleep: [] };
    const parsed = JSON.parse(raw) as Partial<HabitUndoState>;
    return {
      water: sanitizeNumberArray(parsed.water),
      steps: sanitizeNumberArray(parsed.steps),
      sleep: sanitizeSleepArray(parsed.sleep),
    };
  } catch {
    return { water: [], steps: [], sleep: [] };
  }
}

function writeHabitUndoState(
  userId: string,
  date: ISODateString,
  state: HabitUndoState,
): HabitUndoState {
  const storage = getSessionStorage();
  const normalized: HabitUndoState = {
    water: state.water.slice(-MAX_UNDO_ITEMS),
    steps: state.steps.slice(-MAX_UNDO_ITEMS),
    sleep: state.sleep.slice(-MAX_UNDO_ITEMS),
  };
  if (storage) {
    try {
      if (
        normalized.water.length === 0 &&
        normalized.steps.length === 0 &&
        normalized.sleep.length === 0
      ) {
        storage.removeItem(buildStorageKey(userId, date));
      } else {
        storage.setItem(buildStorageKey(userId, date), JSON.stringify(normalized));
      }
    } catch {
      // Ignora erro de quota no sessionStorage
    }
  }
  return normalized;
}

export function pushWaterUndo(
  userId: string,
  date: ISODateString,
  deltaMl: number,
): HabitUndoState {
  if (!Number.isFinite(deltaMl) || deltaMl <= 0) {
    return readHabitUndoState(userId, date);
  }
  const current = readHabitUndoState(userId, date);
  return writeHabitUndoState(userId, date, {
    ...current,
    water: [...current.water, deltaMl],
  });
}

export function popWaterUndo(
  userId: string,
  date: ISODateString,
): { value: number | undefined; state: HabitUndoState } {
  const current = readHabitUndoState(userId, date);
  if (current.water.length === 0) {
    return { value: undefined, state: current };
  }
  const value = current.water[current.water.length - 1];
  const state = writeHabitUndoState(userId, date, {
    ...current,
    water: current.water.slice(0, -1),
  });
  return { value, state };
}

export function clearWaterUndo(userId: string, date: ISODateString): HabitUndoState {
  const current = readHabitUndoState(userId, date);
  if (current.water.length === 0) return current;
  return writeHabitUndoState(userId, date, { ...current, water: [] });
}

export function pushStepsUndo(
  userId: string,
  date: ISODateString,
  deltaSteps: number,
): HabitUndoState {
  if (!Number.isFinite(deltaSteps) || deltaSteps <= 0) {
    return readHabitUndoState(userId, date);
  }
  const current = readHabitUndoState(userId, date);
  return writeHabitUndoState(userId, date, {
    ...current,
    steps: [...current.steps, deltaSteps],
  });
}

export function popStepsUndo(
  userId: string,
  date: ISODateString,
): { value: number | undefined; state: HabitUndoState } {
  const current = readHabitUndoState(userId, date);
  if (current.steps.length === 0) {
    return { value: undefined, state: current };
  }
  const value = current.steps[current.steps.length - 1];
  const state = writeHabitUndoState(userId, date, {
    ...current,
    steps: current.steps.slice(0, -1),
  });
  return { value, state };
}

export function clearStepsUndo(userId: string, date: ISODateString): HabitUndoState {
  const current = readHabitUndoState(userId, date);
  if (current.steps.length === 0) return current;
  return writeHabitUndoState(userId, date, { ...current, steps: [] });
}

export function pushSleepUndo(
  userId: string,
  date: ISODateString,
  previousSleepHours: number | null,
): HabitUndoState {
  const current = readHabitUndoState(userId, date);
  return writeHabitUndoState(userId, date, {
    ...current,
    sleep: [...current.sleep, previousSleepHours],
  });
}

export function popSleepUndo(
  userId: string,
  date: ISODateString,
): { hasValue: boolean; value: number | null; state: HabitUndoState } {
  const current = readHabitUndoState(userId, date);
  if (current.sleep.length === 0) {
    return { hasValue: false, value: null, state: current };
  }
  const value = current.sleep[current.sleep.length - 1];
  const state = writeHabitUndoState(userId, date, {
    ...current,
    sleep: current.sleep.slice(0, -1),
  });
  return { hasValue: true, value, state };
}

export function clearSleepUndo(userId: string, date: ISODateString): HabitUndoState {
  const current = readHabitUndoState(userId, date);
  if (current.sleep.length === 0) return current;
  return writeHabitUndoState(userId, date, { ...current, sleep: [] });
}

export function getEmptyHabitUndoState(): HabitUndoState {
  return { ...EMPTY_UNDO_STATE, water: [], steps: [], sleep: [] };
}
