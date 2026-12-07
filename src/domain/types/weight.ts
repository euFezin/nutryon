import type { ISODateString } from './habit';

export interface WeightEntry {
  id: string;
  userId: string;
  date: ISODateString;
  weightKg: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WeightGoals {
  initialWeightKg: number | null;
  targetWeightKg: number | null;
}
