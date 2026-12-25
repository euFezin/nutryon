export type ScoreTierKey = 'excellent' | 'very_good' | 'regular' | 'attention' | 'empty';

export interface ScorePillarSummary {
  id: string;
  label: string;
  weightPct: number;
  score: number;
  detail: string;
}

export interface NutritionWeeklyScore {
  score: number | null;
  tier: ScoreTierKey;
  tierLabel: string;
  loggedDaysCount: number;
  windowDays: number;
  meanCalories: number | null;
  meanQualityScore: number | null;
  pillars: ScorePillarSummary[];
}

export interface ExerciseWeeklyScore {
  score: number | null;
  tier: ScoreTierKey;
  tierLabel: string;
  sessionsCount: number;
  activeDaysCount: number;
  weeklyGoalDays: number;
  totalMinutes: number;
  totalEstimatedKcal: number;
  pillars: ScorePillarSummary[];
}

export interface WeeklyScoresSummary {
  windowStart: string;
  windowEnd: string;
  nutrition: NutritionWeeklyScore;
  exercises: ExerciseWeeklyScore;
}
