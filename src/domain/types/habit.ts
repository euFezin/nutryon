/** Formato padronizado de data local: YYYY-MM-DD */
export type ISODateString = string;

export interface DailyHabitRecord {
  id: string;
  userId: string;
  date: ISODateString;
  waterMl: number;
  sleepHours: number | null;
  steps: number;
  updatedAt: string;
}
