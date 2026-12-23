import { formatSleepDuration } from '@/domain/habits/habitMetricsCalculator';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { roundNutrient } from '@/domain/tracker/tacoCalculator';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  ISODateString,
  NutritionPlan,
} from '@/domain/types';

export type DailyInsightIconKey =
  | 'protein'
  | 'calories'
  | 'workout'
  | 'water'
  | 'steps'
  | 'sleep'
  | 'streak'
  | 'meal'
  | 'focus';

export interface DailyInsightItem {
  id: string;
  icon: DailyInsightIconKey;
  title: string;
  description: string;
}

export interface DailyHighlightSummary {
  date: ISODateString;
  consumedKcal: number;
  targetKcal: number | null;
  remainingKcal: number | null;
  proteinG: number;
  proteinGoalG: number | null;
  carbsG: number;
  fatG: number;
  mealsLoggedCount: number;
  waterMl: number;
  waterGoalMl: number;
  waterMet: boolean;
  steps: number;
  stepsGoal: number;
  stepsMet: boolean;
  sleepHours: number;
  sleepGoalHours: number;
  sleepMet: boolean;
  exerciseCount: number;
  exerciseMinutes: number;
  exerciseKcal: number;
  streakDays: number;
  streakActiveToday: boolean;
  highlights: string[];
  improvements: string[];
  wins: DailyInsightItem[];
  focusItems: DailyInsightItem[];
}

export interface BuildDailyHighlightInput {
  date: ISODateString;
  mealLog: DailyMealLog | null | undefined;
  activePlan: Pick<NutritionPlan, 'targetCalories' | 'proteinG' | 'carbsG' | 'fatG'> | null;
  habitRecord: DailyHabitRecord | null | undefined;
  waterGoalMl: number;
  stepsGoal: number;
  sleepGoalHours: number;
  exerciseWeeklyDaysGoal?: number;
  exercises: readonly ExerciseEntry[];
  streakSummary: DailyStreakSummary | null;
}

const intFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function buildDailyHighlightSummary(input: BuildDailyHighlightInput): DailyHighlightSummary {
  const meals = input.mealLog?.meals ?? [];
  const totals = calculateDailyTotals(meals);
  const mealsLoggedCount = meals.filter((m) => m.items.length > 0).length;

  const targetKcal = input.activePlan ? Math.round(input.activePlan.targetCalories) : null;
  const remainingKcal =
    targetKcal !== null ? Math.round(targetKcal - totals.kcal) : null;

  const waterMl = input.habitRecord?.waterMl ?? 0;
  const steps = input.habitRecord?.steps ?? 0;
  const sleepHours = input.habitRecord?.sleepHours ?? 0;

  const waterMet = waterMl >= input.waterGoalMl && input.waterGoalMl > 0;
  const stepsMet = steps >= input.stepsGoal && input.stepsGoal > 0;
  const sleepMet = sleepHours >= input.sleepGoalHours && input.sleepGoalHours > 0;

  const dayExercises = input.exercises.filter((entry) => entry.date === input.date);
  const exerciseCount = dayExercises.length;
  const exerciseMinutes = dayExercises.reduce((sum, item) => sum + item.durationMinutes, 0);
  const exerciseKcal = dayExercises.reduce((sum, item) => sum + (item.estimatedKcal ?? 0), 0);

  const streakDays = input.streakSummary?.currentStreak ?? 0;
  const streakActiveToday = Boolean(
    input.streakSummary?.isTodayCompleted && input.streakSummary.evaluatedDate === input.date,
  );

  const proteinGoalG = input.activePlan ? Math.round(input.activePlan.proteinG) : null;
  const proteinG = roundNutrient(totals.proteinG, 1);

  const highlights: string[] = [];
  if (streakActiveToday && streakDays > 0) {
    highlights.push(
      streakDays === 1
        ? 'Sequência iniciada hoje'
        : `Sequência mantida em ${streakDays} dias`,
    );
  }
  if (mealsLoggedCount > 0) {
    highlights.push(
      mealsLoggedCount === 1
        ? '1 refeição registrada hoje'
        : `${mealsLoggedCount} refeições registradas hoje`,
    );
  }
  if (waterMet) {
    highlights.push('Meta diária de água concluída');
  }
  if (stepsMet) {
    highlights.push('Meta diária de passos concluída');
  }
  if (sleepMet) {
    highlights.push('Meta de sono atingida');
  }
  if (exerciseCount > 0) {
    highlights.push(`${exerciseMinutes} min de exercício hoje`);
  }

  const wins: DailyInsightItem[] = [];

  if (proteinGoalG !== null && proteinGoalG > 0 && proteinG >= proteinGoalG * 0.85) {
    wins.push({
      id: 'win-protein',
      icon: 'protein',
      title: proteinG >= proteinGoalG ? 'Meta de proteína batida' : 'Proteína consistente',
      description: `Você chegou a ${numFmt.format(proteinG)} g de ${intFmt.format(proteinGoalG)} g hoje, apoiando saciedade e preservação muscular.`,
    });
  }

  if (exerciseCount > 0) {
    wins.push({
      id: 'win-workout',
      icon: 'workout',
      title: 'Treino em dia',
      description:
        exerciseKcal > 0
          ? `${exerciseMinutes} min de exercício registrados hoje (~${intFmt.format(exerciseKcal)} kcal), mantendo sua rotina ativa.`
          : `${exerciseMinutes} min de treino registrados hoje, fortalecendo sua constância semanal.`,
    });
  }

  if (
    targetKcal !== null &&
    targetKcal > 0 &&
    mealsLoggedCount > 0 &&
    totals.kcal >= targetKcal * 0.75 &&
    totals.kcal <= targetKcal * 1.1
  ) {
    wins.push({
      id: 'win-calories',
      icon: 'calories',
      title: 'Calorias bem equilibradas',
      description: `Seu consumo de ${intFmt.format(Math.round(totals.kcal))} kcal ficou bem próximo da meta de ${intFmt.format(targetKcal)} kcal.`,
    });
  }

  if (waterMet) {
    wins.push({
      id: 'win-water',
      icon: 'water',
      title: 'Hidratação concluída',
      description: `Você bateu ${intFmt.format(waterMl)} ml de água hoje e cumpriu a meta diária de ${intFmt.format(input.waterGoalMl)} ml.`,
    });
  }

  if (stepsMet) {
    wins.push({
      id: 'win-steps',
      icon: 'steps',
      title: 'Passos do dia batidos',
      description: `${intFmt.format(steps)} passos acumulados hoje, somando movimento ao longo do dia.`,
    });
  }

  if (sleepMet) {
    wins.push({
      id: 'win-sleep',
      icon: 'sleep',
      title: 'Sono reparador em dia',
      description: `${formatSleepDuration(sleepHours)} de descanso hoje contribuem diretamente para recuperação e controle do apetite.`,
    });
  }

  if (streakActiveToday && streakDays > 0) {
    wins.push({
      id: 'win-streak',
      icon: 'streak',
      title: streakDays === 1 ? 'Sequência iniciada hoje' : `Sequência firme em ${streakDays} dias`,
      description: 'Você garantiu mais um dia válido no seu ritmo contínuo dentro do Nutryon.',
    });
  }

  if (wins.length < 2 && mealsLoggedCount > 0) {
    wins.push({
      id: 'win-meals',
      icon: 'meal',
      title: mealsLoggedCount === 1 ? 'Primeira refeição registrada' : 'Diário alimentar ativo',
      description:
        mealsLoggedCount === 1
          ? `Você já registrou 1 refeição (${intFmt.format(Math.round(totals.kcal))} kcal) para acompanhar o dia com clareza.`
          : `${mealsLoggedCount} refeições lançadas hoje (${intFmt.format(Math.round(totals.kcal))} kcal) mantêm sua visão nutricional em dia.`,
    });
  }

  if (wins.length < 2 && waterMl > 0) {
    wins.push({
      id: 'win-water-partial',
      icon: 'water',
      title: 'Hidratação em andamento',
      description: `Você já somou ${intFmt.format(waterMl)} ml hoje — cada registro ajuda a fechar a meta.`,
    });
  }

  if (wins.length < 2 && steps > 0) {
    wins.push({
      id: 'win-steps-partial',
      icon: 'steps',
      title: 'Movimento computado',
      description: `${intFmt.format(steps)} passos registrados até aqui mantêm seu dia em movimento.`,
    });
  }

  if (wins.length === 0) {
    wins.push({
      id: 'win-fresh-start',
      icon: 'meal',
      title: 'Dia pronto para começar',
      description: 'Seus dados de hoje estão organizados para receber os primeiros registros.',
    });
  }

  const fallbackWins: DailyInsightItem[] = [
    {
      id: 'win-consistency',
      icon: 'streak',
      title: 'Acompanhamento ativo',
      description: 'Revisar seu resumo diário ajuda a enxergar o que funciona melhor na sua rotina.',
    },
    {
      id: 'win-simplicity',
      icon: 'calories',
      title: 'Visão clara do dia',
      description: 'Calorias, macros e hábitos reunidos no mesmo lugar evitam suposições.',
    },
    {
      id: 'win-hydration-base',
      icon: 'water',
      title: 'Meta visível o tempo todo',
      description: 'Manter água e refeições próximas facilita decisões leves ao longo do dia.',
    },
    {
      id: 'win-steady-pace',
      icon: 'workout',
      title: 'Constância acima da perfeição',
      description: 'Pequenos registros diários valem mais do que tentar compensar tudo depois.',
    },
  ];

  for (const fallback of fallbackWins) {
    if (wins.length >= 4) break;
    if (!wins.some((item) => item.id === fallback.id)) {
      wins.push(fallback);
    }
  }

  const improvements: string[] = [];
  const focusItems: DailyInsightItem[] = [];

  if (proteinGoalG !== null && proteinGoalG > 0 && proteinG < proteinGoalG * 0.85) {
    improvements.push(
      `Proteína abaixo de 85% da meta (${numFmt.format(proteinG)} / ${intFmt.format(proteinGoalG)} g)`,
    );
    focusItems.push({
      id: 'focus-protein',
      icon: 'protein',
      title: 'Reforçar proteína',
      description: `Você fechou ${numFmt.format(proteinG)} g de ${intFmt.format(proteinGoalG)} g hoje; incluir ovos, iogurte ou frango na próxima refeição aproxima a meta.`,
    });
  }

  if (input.waterGoalMl > 0 && !waterMet) {
    const missingMl = Math.max(1, Math.round(input.waterGoalMl - waterMl));
    improvements.push(
      `Faltam ${intFmt.format(missingMl)} ml de água para atingir a meta`,
    );
    focusItems.push({
      id: 'focus-water',
      icon: 'water',
      title: 'Completar hidratação',
      description: `Faltam ${intFmt.format(missingMl)} ml para atingir sua meta de ${intFmt.format(input.waterGoalMl)} ml — manter uma garrafa por perto facilita.`,
    });
  }

  if (targetKcal !== null && targetKcal > 0) {
    if (totals.kcal > targetKcal * 1.15) {
      improvements.push(
        `Consumo calórico acima da faixa (+15% sobre ${intFmt.format(targetKcal)} kcal)`,
      );
      focusItems.push({
        id: 'focus-kcal-over',
        icon: 'calories',
        title: 'Retomar o equilíbrio amanhã',
        description: `Hoje passou um pouco da meta (${intFmt.format(Math.round(totals.kcal))} kcal); volte às suas porções normais na próxima refeição sem compensações.`,
      });
    } else if (mealsLoggedCount > 0 && totals.kcal < targetKcal * 0.65) {
      improvements.push(
        `Consumo calórico bem abaixo da meta diária (${intFmt.format(Math.round(totals.kcal))} / ${intFmt.format(targetKcal)} kcal)`,
      );
      focusItems.push({
        id: 'focus-kcal-under',
        icon: 'calories',
        title: 'Completar energia do dia',
        description: `Seu registro está em ${intFmt.format(Math.round(totals.kcal))} kcal de ${intFmt.format(targetKcal)} kcal — um lanche nutritivo ajuda a não perder ritmo.`,
      });
    }
  }

  if (input.sleepGoalHours > 0 && !sleepMet) {
    improvements.push(
      sleepHours <= 0
        ? `Registre seu sono (meta: ${formatSleepDuration(input.sleepGoalHours)})`
        : `Sono abaixo da meta de ${formatSleepDuration(input.sleepGoalHours)}`,
    );
    focusItems.push({
      id: 'focus-sleep',
      icon: 'sleep',
      title: sleepHours <= 0 ? 'Registrar horas de sono' : 'Priorizar descanso',
      description:
        sleepHours <= 0
          ? `Anote suas horas dormidas (meta de ${formatSleepDuration(input.sleepGoalHours)}) para acompanhar energia e recuperação.`
          : `Buscar mais perto de ${formatSleepDuration(input.sleepGoalHours)} de sono ajuda no controle do apetite e disposição.`,
    });
  }

  if (input.stepsGoal > 0 && !stepsMet) {
    const missingSteps = Math.max(1, Math.round(input.stepsGoal - steps));
    improvements.push(
      `Faltam ${intFmt.format(missingSteps)} passos para bater a meta diária`,
    );
    focusItems.push({
      id: 'focus-steps',
      icon: 'steps',
      title: 'Somar mais passos',
      description: `Faltam ${intFmt.format(missingSteps)} passos para sua meta de ${intFmt.format(input.stepsGoal)} — pequenas caminhadas entre pausas resolvem rápido.`,
    });
  }

  if ((input.exerciseWeeklyDaysGoal ?? 0) > 0 && exerciseCount === 0) {
    improvements.push('Nenhum exercício registrado hoje');
    focusItems.push({
      id: 'focus-workout',
      icon: 'workout',
      title: 'Encaixar um treino leve',
      description: 'Se ainda couber no seu dia ou amanhã cedo, uma sessão curta já conta para a meta semanal.',
    });
  }

  if (focusItems.length === 0) {
    focusItems.push({
      id: 'focus-maintain',
      icon: 'focus',
      title: 'Manter a mesma base',
      description: 'Você atingiu os pilares do dia! Repita as mesmas escolhas simples amanhã.',
    });
  }

  const fallbackFocus: DailyInsightItem[] = [
    {
      id: 'focus-prep-tomorrow',
      icon: 'meal',
      title: 'Facilitar o próximo dia',
      description: 'Deixar sua primeira refeição ou garrafa de água separada agiliza a rotina.',
    },
    {
      id: 'focus-protein-rhythm',
      icon: 'protein',
      title: 'Distribuir proteínas ao longo do dia',
      description: 'Espalhar fontes proteicas entre as refeições melhora saciedade e controle do apetite.',
    },
    {
      id: 'focus-hydration-cue',
      icon: 'water',
      title: 'Manter hidratação contínua',
      description: 'Tomar um copo de água ao acordar e antes das refeições mantém a meta no piloto automático.',
    },
    {
      id: 'focus-sleep-routine',
      icon: 'sleep',
      title: 'Preservar o horário de descanso',
      description: 'Dormir em horários parecidos estabiliza energia, treino e apetite no dia seguinte.',
    },
  ];

  for (const fallback of fallbackFocus) {
    if (focusItems.length >= 4) break;
    if (!focusItems.some((item) => item.id === fallback.id)) {
      focusItems.push(fallback);
    }
  }

  return {
    date: input.date,
    consumedKcal: Math.round(totals.kcal),
    targetKcal,
    remainingKcal,
    proteinG,
    proteinGoalG,
    carbsG: roundNutrient(totals.carbsG, 1),
    fatG: roundNutrient(totals.fatG, 1),
    mealsLoggedCount,
    waterMl,
    waterGoalMl: input.waterGoalMl,
    waterMet,
    steps,
    stepsGoal: input.stepsGoal,
    stepsMet,
    sleepHours: roundNutrient(sleepHours, 1),
    sleepGoalHours: input.sleepGoalHours,
    sleepMet,
    exerciseCount,
    exerciseMinutes,
    exerciseKcal: Math.round(exerciseKcal),
    streakDays,
    streakActiveToday,
    highlights,
    improvements,
    wins: wins.slice(0, 4),
    focusItems: focusItems.slice(0, 4),
  };
}
