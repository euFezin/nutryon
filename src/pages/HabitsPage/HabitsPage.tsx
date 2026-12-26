import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  DailyHabitService,
  HabitValidationError,
  type WaterSuggestionInfo,
} from '@/application/DailyHabitService';
import { HabitMetricsError, HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { WeightTrackingService, type WeightOverview } from '@/application/WeightTrackingService';
import {
  HABIT_UNDO_APPLIED_EVENT,
  useHabitUndoToast,
  type HabitUndoAppliedDetail,
} from '@/app/hooks/useHabitUndoToast';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import {
  FootprintsPairIcon,
  SleepMoonDuotoneIcon,
  WaterDropDuotoneIcon,
  WeightScaleDuotoneIcon,
} from '@/components/icons/NutryonIcons';
import { FastingHabitCard } from '@/components/habits/FastingHabitCard';
import { QuickWeightModal } from '@/components/habits/QuickHabitModals';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Button, Input, useToast } from '@/components/ui';
import {
  DEFAULT_HABIT_GOALS,
  formatSleepDuration,
} from '@/domain/habits/habitMetricsCalculator';
import {
  formatStepsShortcutLabel,
  formatWaterShortcutLabel,
  type DailyHabitRecord,
  type FastingState,
  type ISODateString,
  type PhysicalProfile,
} from '@/domain/types';
import {
  clearSleepUndo,
  clearStepsUndo,
  clearWaterUndo,
  popSleepUndo,
  popStepsUndo,
  popWaterUndo,
  pushSleepUndo,
  pushStepsUndo,
  pushWaterUndo,
  readHabitUndoState,
} from '@/domain/habits/habitUndoHistory';
import {
  estimateStepsCalories,
  formatStepsBurnLabel,
} from '@/domain/habits/stepCalories';
import { isValidISODate, shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import { scrollToElement } from '@/utils/scrollToElement';
import { SimplifiedHabitsView } from './SimplifiedHabitsView';
import styles from './HabitsPage.module.css';

const SLEEP_QUICK_PRESETS = [
  { hours: 6, label: '6h' },
  { hours: 7, label: '7h' },
  { hours: 7.5, label: '7h30' },
  { hours: 8, label: '8h' },
  { hours: 9, label: '9h' },
] as const;

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatCompactDateLabel(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  const shortDate = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
    .format(new Date(year, month - 1, day))
    .replace(/\.$/, '');
  return shortDate.replace(/\b([a-z])/, (m) => m.toUpperCase());
}

function formatShortDayMonth(isoDate: ISODateString): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
    .format(new Date(year, month - 1, day))
    .replace(/\.$/, '');
  return formatted.replace(/\b([a-z])/, (m) => m.toUpperCase());
}

function formatFullPtBrDate(isoDate: ISODateString): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(year, month - 1, day));
}

function splitSleepHours(hours: number | null): { wholeHours: number; minutes: number } {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) {
    return { wholeHours: 0, minutes: 0 };
  }
  const totalMinutes = Math.round(hours * 60);
  return {
    wholeHours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

export function HabitsPage() {
  const { user } = useAuth();
  const {
    isSimplifiedActive,
    includeStepsInSummary,
    waterQuickShortcutsMl,
    stepsQuickShortcuts,
    fastingState,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const { showHabitUndoToast } = useHabitUndoToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const dateInputRef = useRef<HTMLInputElement>(null);

  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.profilePlans, repositories.preferences],
  );
  const habitMetricsService = useMemo(
    () =>
      new HabitMetricsService({
        dailyHabits: repositories.dailyHabits,
        mealLogs: repositories.mealLogs,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.dailyHabits,
      repositories.mealLogs,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );
  const weightService = useMemo(
    () =>
      new WeightTrackingService(
        repositories.weightEntries,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.weightEntries, repositories.profilePlans, repositories.preferences],
  );
  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const today = toLocalISODate();
  const [selectedDate, setSelectedDate] = useState<ISODateString>(today);
  const [record, setRecord] = useState<DailyHabitRecord | null>(null);
  const [history, setHistory] = useState<DailyHabitRecord[]>([]);
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [weightOverview, setWeightOverview] = useState<WeightOverview | null>(null);
  const [waterSuggestion, setWaterSuggestion] = useState<WaterSuggestionInfo>({
    ml: 2000,
    source: 'default',
  });
  const [sleepGoalHours, setSleepGoalHours] = useState<number>(DEFAULT_HABIT_GOALS.sleepHours);
  const [stepsGoal, setStepsGoal] = useState<number>(DEFAULT_HABIT_GOALS.steps);

  // Pilhas de desfazer incremental por data selecionada (reverte apenas o último incremento)
  // Pilhas unificadas via sessionStorage (por conta + data) para desfazer incrementos entre Dashboard e /habitos
  const [waterUndoStack, setWaterUndoStack] = useState<number[]>([]);
  const [stepsUndoStack, setStepsUndoStack] = useState<number[]>([]);
  const [sleepUndoStack, setSleepUndoStack] = useState<Array<number | null>>([]);

  // Campos avançados (accordions recolhidos por padrão no Modo Padrão)
  const [waterInput, setWaterInput] = useState('0');
  const [waterSuggestionInput, setWaterSuggestionInput] = useState('2000');
  const [waterAdvancedOpen, setWaterAdvancedOpen] = useState(false);

  const [stepsInput, setStepsInput] = useState('0');
  const [stepsGoalInput, setStepsGoalInput] = useState(String(DEFAULT_HABIT_GOALS.steps));
  const [stepsAdvancedOpen, setStepsAdvancedOpen] = useState(false);

  const [sleepHoursInput, setSleepHoursInput] = useState('7');
  const [sleepMinutesInput, setSleepMinutesInput] = useState('0');
  const [sleepGoalInput, setSleepGoalInput] = useState(String(DEFAULT_HABIT_GOALS.sleepHours));
  const [sleepAdvancedOpen, setSleepAdvancedOpen] = useState(false);

  // Modal rápido de Peso Corporal
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [weightError, setWeightError] = useState<string | null>(null);
  const [savingWeight, setSavingWeight] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [highlightedCard, setHighlightedCard] = useState<'agua' | 'sono' | 'passos' | null>(null);

  const waterCardRef = useRef<HTMLDivElement | null>(null);
  const sleepCardRef = useRef<HTMLDivElement | null>(null);
  const stepsCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const hash = location.hash.replace('#', '');
    if (hash !== 'agua' && hash !== 'sono' && hash !== 'passos') return;

    const targetRef =
      hash === 'sono' ? sleepCardRef : hash === 'passos' ? stepsCardRef : waterCardRef;
    scrollToElement(targetRef.current, 'center');
    setHighlightedCard(hash);

    const timer = window.setTimeout(() => {
      setHighlightedCard((current) => (current === hash ? null : current));
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const syncInputs = useCallback((nextRecord: DailyHabitRecord) => {
    setRecord(nextRecord);
    notifyStreakRefresh();
    setWaterInput(String(nextRecord.waterMl));
    setStepsInput(String(nextRecord.steps));
    const { wholeHours, minutes } = splitSleepHours(nextRecord.sleepHours);
    setSleepHoursInput(nextRecord.sleepHours !== null ? String(wholeHours) : '7');
    setSleepMinutesInput(nextRecord.sleepHours !== null ? String(minutes) : '0');
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!user) return;
    const list = await habitService.listHistory(user.id, 30);
    setHistory(list);
  }, [habitService, user]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function load() {
      const [dayRecord, suggestion, list, refGoals, savedWeight, savedProfile] = await Promise.all([
        habitService.getByDate(user!.id, selectedDate),
        habitService.getWaterSuggestion(user!.id),
        habitService.listHistory(user!.id, 30),
        habitMetricsService.getReferenceGoals(user!.id),
        weightService.getOverview(user!.id),
        nutritionService.getProfile(user!.id),
      ]);
      if (!mounted) return;
      syncInputs(dayRecord);
      setWaterSuggestion(suggestion);
      setWaterSuggestionInput(String(suggestion.ml));
      setSleepGoalHours(refGoals.sleep.hours);
      setSleepGoalInput(String(refGoals.sleep.hours));
      setStepsGoal(refGoals.steps.steps);
      setStepsGoalInput(String(refGoals.steps.steps));
      setHistory(list);
      setWeightOverview(savedWeight);
      setProfile(savedProfile);
    }

    setError(null);
    setStatusMessage(null);
    const persistedUndo = readHabitUndoState(user.id, selectedDate);
    setWaterUndoStack(persistedUndo.water);
    setStepsUndoStack(persistedUndo.steps);
    setSleepUndoStack(persistedUndo.sleep);
    void load();
    const handleHabitUndo = (event: Event) => {
      const detail = (event as CustomEvent<HabitUndoAppliedDetail>).detail;
      if (!user || detail?.userId !== user.id || detail.date !== selectedDate) return;
      const refreshedUndo = readHabitUndoState(user.id, selectedDate);
      setWaterUndoStack(refreshedUndo.water);
      setStepsUndoStack(refreshedUndo.steps);
      setSleepUndoStack(refreshedUndo.sleep);
      void load();
    };
    window.addEventListener(HABIT_UNDO_APPLIED_EVENT, handleHabitUndo);
    return () => {
      mounted = false;
      window.removeEventListener(HABIT_UNDO_APPLIED_EVENT, handleHabitUndo);
    };
  }, [
    habitMetricsService,
    habitService,
    nutritionService,
    selectedDate,
    syncInputs,
    user,
    weightService,
  ]);

  async function handleAddWater(deltaMl: number) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.addWaterMl(user.id, selectedDate, deltaMl);
      syncInputs(updated);
      setWaterUndoStack(pushWaterUndo(user.id, selectedDate, deltaMl).water);
      await refreshHistory();
      showHabitUndoToast({
        kind: 'water',
        userId: user.id,
        date: selectedDate,
        message: `+${deltaMl} ml registrados (${integerFormatter.format(updated.waterMl)} ml).`,
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao atualizar água.');
    }
  }

  async function handleUndoLastWater() {
    if (!user || waterUndoStack.length === 0) return;
    const lastDelta = waterUndoStack[waterUndoStack.length - 1];
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.addWaterMl(user.id, selectedDate, -lastDelta);
      syncInputs(updated);
      setWaterUndoStack(popWaterUndo(user.id, selectedDate).state.water);
      await refreshHistory();
      showToast({
        message: `Último incremento (-${lastDelta} ml) desfeito.`,
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao desfazer água.');
    }
  }

  async function handleResetWater() {
    if (!user) return;
    const previousWater = record?.waterMl ?? 0;
    if (previousWater === 0) return;
    setError(null);
    setStatusMessage(null);
    const targetDate = selectedDate;
    const updated = await habitService.setWaterMl(user.id, targetDate, 0);
    syncInputs(updated);
    setWaterUndoStack(clearWaterUndo(user.id, targetDate).water);
    await refreshHistory();
    showToast({
      message: 'Água do dia zerada.',
      tone: 'warning',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setWaterMl(user.id, targetDate, previousWater);
          syncInputs(restored);
          await refreshHistory();
          showToast({
            message: `Água restaurada para ${previousWater} ml.`,
            tone: 'info',
          });
        },
      },
    });
  }

  async function handleSaveWaterManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(waterInput);
      const updated = await habitService.setWaterMl(user.id, selectedDate, value);
      syncInputs(updated);
      setWaterUndoStack(clearWaterUndo(user.id, selectedDate).water);
      await refreshHistory();
      setStatusMessage('Consumo de água atualizado.');
      showToast({ message: `Água atualizada para ${updated.waterMl} ml.`, tone: 'success' });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Valor de água inválido.');
    }
  }

  async function handleSaveWaterSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(waterSuggestionInput);
      const updated = await habitService.setWaterSuggestion(user.id, value);
      setWaterSuggestion(updated);
      setWaterSuggestionInput(String(updated.ml));
      const msg = `Meta diária de água atualizada para ${integerFormatter.format(updated.ml)} ml.`;
      setStatusMessage(msg);
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      setError(
        err instanceof HabitValidationError ? err.message : 'Valor de meta de água inválido.',
      );
    }
  }

  async function handleAddSteps(deltaSteps: number) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.addSteps(user.id, selectedDate, deltaSteps);
      syncInputs(updated);
      setStepsUndoStack(pushStepsUndo(user.id, selectedDate, deltaSteps).steps);
      await refreshHistory();
      showHabitUndoToast({
        kind: 'steps',
        userId: user.id,
        date: selectedDate,
        message: `+${integerFormatter.format(deltaSteps)} passos registrados.`,
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao atualizar passos.');
    }
  }

  async function handleUndoLastSteps() {
    if (!user || stepsUndoStack.length === 0) return;
    const lastDelta = stepsUndoStack[stepsUndoStack.length - 1];
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.addSteps(user.id, selectedDate, -lastDelta);
      syncInputs(updated);
      setStepsUndoStack(popStepsUndo(user.id, selectedDate).state.steps);
      await refreshHistory();
      showToast({
        message: `Último incremento (-${integerFormatter.format(lastDelta)} passos) desfeito.`,
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao desfazer passos.');
    }
  }

  async function handleSaveStepsManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(stepsInput);
      const updated = await habitService.setSteps(user.id, selectedDate, value);
      syncInputs(updated);
      setStepsUndoStack(clearStepsUndo(user.id, selectedDate).steps);
      await refreshHistory();
      setStatusMessage('Contagem de passos salva.');
      showToast({
        message: `Passos atualizados para ${integerFormatter.format(updated.steps)}.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Valor de passos inválido.');
    }
  }

  async function handleResetSteps() {
    if (!user) return;
    const previousSteps = record?.steps ?? 0;
    if (previousSteps === 0) return;
    setError(null);
    setStatusMessage(null);
    const targetDate = selectedDate;
    const updated = await habitService.setSteps(user.id, targetDate, 0);
    syncInputs(updated);
    setStepsUndoStack(clearStepsUndo(user.id, targetDate).steps);
    await refreshHistory();
    showToast({
      message: 'Passos do dia zerados.',
      tone: 'warning',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setSteps(user.id, targetDate, previousSteps);
          syncInputs(restored);
          await refreshHistory();
          showToast({
            message: `Passos restaurados para ${integerFormatter.format(previousSteps)}.`,
            tone: 'info',
          });
        },
      },
    });
  }

  async function handleSaveStepsGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(stepsGoalInput.replace(',', '.'));
      const updated = await habitMetricsService.saveReferenceGoals(user.id, {
        sleepTargetHours: sleepGoalHours,
        stepsTarget: value,
      });
      setStepsGoal(updated.steps.steps);
      setStepsGoalInput(String(updated.steps.steps));
      const msg = `Meta diária de passos atualizada para ${integerFormatter.format(updated.steps.steps)} passos.`;
      setStatusMessage(msg);
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      setError(
        err instanceof HabitMetricsError ? err.message : 'Valor de meta de passos inválido.',
      );
    }
  }

  async function handleToggleIncludeSteps(next: boolean) {
    await updateUiPreferences({ includeStepsInSummary: next });
    showToast({
      message: next
        ? 'Gasto por passos somado ao resumo diário.'
        : 'Gasto por passos removido do resumo diário.',
      tone: 'info',
    });
  }

  async function handleSetSleepHours(hours: number | null) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    const previousSleep = record?.sleepHours ?? null;
    try {
      const updated = await habitService.setSleepHours(user.id, selectedDate, hours);
      syncInputs(updated);
      setSleepUndoStack(pushSleepUndo(user.id, selectedDate, previousSleep).sleep);
      await refreshHistory();
      showHabitUndoToast({
        kind: 'sleep',
        userId: user.id,
        date: selectedDate,
        message:
          updated.sleepHours !== null
            ? `Sono registrado: ${formatSleepDuration(updated.sleepHours)}.`
            : 'Registro de sono removido.',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Duração de sono inválida.');
    }
  }

  async function handleUndoLastSleep() {
    if (!user || sleepUndoStack.length === 0) return;
    const popped = popSleepUndo(user.id, selectedDate);
    if (!popped.hasValue) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.setSleepHours(user.id, selectedDate, popped.value);
      syncInputs(updated);
      setSleepUndoStack(popped.state.sleep);
      await refreshHistory();
      showToast({
        message:
          popped.value !== null
            ? `Sono restaurado para ${formatSleepDuration(popped.value)}.`
            : 'Registro de sono desfeito.',
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao desfazer sono.');
    }
  }

  async function handleSaveSleepHoursMinutes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    const parsedHours = Number(sleepHoursInput);
    const parsedMinutes = Number(sleepMinutesInput);
    if (
      !Number.isFinite(parsedHours) ||
      !Number.isFinite(parsedMinutes) ||
      parsedHours < 0 ||
      parsedHours > 24 ||
      parsedMinutes < 0 ||
      parsedMinutes > 59 ||
      (parsedHours === 24 && parsedMinutes > 0)
    ) {
      setError('Informe horas entre 0 e 24 e minutos entre 0 e 59.');
      return;
    }
    const decimalHours = parsedHours + parsedMinutes / 60;
    await handleSetSleepHours(decimalHours === 0 ? null : decimalHours);
  }

  async function handleClearSleep() {
    if (!user) return;
    const previousSleep = record?.sleepHours ?? null;
    if (previousSleep === null) return;
    setError(null);
    setStatusMessage(null);
    const targetDate = selectedDate;
    const updated = await habitService.setSleepHours(user.id, targetDate, null);
    syncInputs(updated);
    setSleepUndoStack(clearSleepUndo(user.id, targetDate).sleep);
    await refreshHistory();
    showToast({
      message: 'Registro de sono removido.',
      tone: 'warning',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setSleepHours(user.id, targetDate, previousSleep);
          syncInputs(restored);
          await refreshHistory();
          showToast({
            message: `Sono restaurado para ${formatSleepDuration(previousSleep)}.`,
            tone: 'info',
          });
        },
      },
    });
  }

  async function handleSaveSleepGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(sleepGoalInput.replace(',', '.'));
      const updated = await habitMetricsService.saveReferenceGoals(user.id, {
        sleepTargetHours: value,
        stepsTarget: stepsGoal,
      });
      setSleepGoalHours(updated.sleep.hours);
      setSleepGoalInput(String(updated.sleep.hours));
      const msg = `Meta diária de sono atualizada para ${updated.sleep.hours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h.`;
      setStatusMessage(msg);
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      setError(err instanceof HabitMetricsError ? err.message : 'Valor de meta de sono inválido.');
    }
  }

  function handleOpenWeightModal() {
    const latest = weightOverview?.summary.currentWeightKg ?? profile?.weightKg ?? null;
    setWeightInput(latest !== null ? String(latest) : '');
    setWeightNotes('');
    setWeightError(null);
    setWeightModalOpen(true);
  }

  async function handleSubmitWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setWeightError(null);
    setSavingWeight(true);
    try {
      const parsed = Number(weightInput.replace(',', '.'));
      await weightService.recordWeight(user.id, {
        date: selectedDate,
        weightKg: parsed,
        notes: weightNotes.trim() ? weightNotes.trim() : null,
      });
      const refreshed = await weightService.getOverview(user.id);
      setWeightOverview(refreshed);
      setWeightModalOpen(false);
      showToast({
        message: `Peso registrado: ${decimalFormatter.format(parsed)} kg.`,
        tone: 'success',
      });
    } catch (err) {
      setWeightError(err instanceof Error ? err.message : 'Informe um peso válido.');
    } finally {
      setSavingWeight(false);
    }
  }

  // Compatibilidade com links anteriores `/habitos?tab=exercises`
  if (searchParams.get('tab') === 'exercises') {
    return <Navigate to="/exercicios" replace />;
  }

  const currentWater = record?.waterMl ?? 0;
  const currentSleep = record?.sleepHours ?? null;
  const currentSteps = record?.steps ?? 0;

  const { wholeHours: sleepWholeHours, minutes: sleepMinutes } = splitSleepHours(currentSleep);

  function handleAdjustSleepHours(deltaHours: number) {
    const baseHours = currentSleep === null ? 7 : sleepWholeHours;
    const baseMinutes = currentSleep === null ? 0 : sleepMinutes;
    const nextHours = Math.max(0, Math.min(24, baseHours + deltaHours));
    const nextMinutes = nextHours === 24 ? 0 : baseMinutes;
    const total = nextHours + nextMinutes / 60;
    void handleSetSleepHours(total <= 0 ? null : total);
  }

  function handleAdjustSleepMinutes(deltaMinutes: number) {
    const baseTotal = currentSleep === null ? 7 * 60 : Math.round(currentSleep * 60);
    const nextTotal = Math.max(0, Math.min(24 * 60, baseTotal + deltaMinutes));
    void handleSetSleepHours(nextTotal <= 0 ? null : nextTotal / 60);
  }

  const waterPct = Math.min(100, Math.round((currentWater / Math.max(1, waterSuggestion.ml)) * 100));
  const stepsPct = Math.min(100, Math.round((currentSteps / Math.max(1, stepsGoal)) * 100));
  const sleepPct =
    currentSleep !== null
      ? Math.min(100, Math.round((currentSleep / Math.max(1, sleepGoalHours)) * 100))
      : 0;
  const sleepMet = currentSleep !== null && currentSleep >= sleepGoalHours;

  const latestWeightKg = weightOverview?.summary.currentWeightKg ?? profile?.weightKg ?? null;
  const latestWeightEntry = weightOverview?.entries[0] ?? null;
  const targetWeightKg = weightOverview?.goals.targetWeightKg ?? null;
  const stepsEstimate = estimateStepsCalories(currentSteps, latestWeightKg);

  const isToday = selectedDate === today;
  const compactDateLabel = formatCompactDateLabel(selectedDate, today);
  const fullDateLabel = formatFullPtBrDate(selectedDate);

  const weightModal = weightModalOpen ? (
    <QuickWeightModal
      currentWeightKg={latestWeightKg}
      targetWeightKg={targetWeightKg}
      weightInput={weightInput}
      weightNotes={weightNotes}
      onWeightInputChange={setWeightInput}
      onWeightNotesChange={setWeightNotes}
      onSubmit={handleSubmitWeight}
      onClose={() => setWeightModalOpen(false)}
      saving={savingWeight}
      error={weightError}
      subtitle={`Data: ${compactDateLabel}`}
    />
  ) : null;

  function formatWaterPillText(ml: number): string {
    if (ml === 250) return '+ Copo (250 ml)';
    if (ml === 500) return '+ Garrafa (500 ml)';
    if (ml === 2000) return '+ Galão (2 L)';
    return `+ ${formatWaterShortcutLabel(ml)}`;
  }

  async function handleUpdateFastingState(next: FastingState) {
    await updateUiPreferences({ fastingState: next });
  }

  if (isSimplifiedActive) {
    return (
      <>
        <SimplifiedHabitsView
          selectedDate={selectedDate}
          today={today}
          onSelectDate={setSelectedDate}
          record={record}
          waterGoalMl={waterSuggestion.ml}
          sleepGoalHours={sleepGoalHours}
          stepsGoal={stepsGoal}
          stepsBurnedKcal={stepsEstimate.kcal}
          includeStepsInSummary={includeStepsInSummary}
          waterShortcutsMl={waterQuickShortcutsMl}
          stepsShortcuts={stepsQuickShortcuts}
          fastingState={fastingState}
          onUpdateFastingState={handleUpdateFastingState}
          canUndoWater={waterUndoStack.length > 0}
          canUndoSteps={stepsUndoStack.length > 0}
          canUndoSleep={sleepUndoStack.length > 0}
          onAddWater={handleAddWater}
          onUndoWater={handleUndoLastWater}
          onAddSteps={handleAddSteps}
          onUndoSteps={handleUndoLastSteps}
          onUndoSleep={handleUndoLastSleep}
          onToggleIncludeSteps={handleToggleIncludeSteps}
          onSetSleepHours={handleSetSleepHours}
          latestWeightKg={latestWeightKg}
          latestWeightDateLabel={
            latestWeightEntry ? formatShortDayMonth(latestWeightEntry.date) : null
          }
          targetWeightKg={targetWeightKg}
          onOpenWeightModal={handleOpenWeightModal}
          error={error}
        />
        {weightModal}
      </>
    );
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Hábitos" streakRefreshKey={record?.updatedAt} />

        <div className={styles.subHeaderRow}>
          <nav className={styles.dateNav} aria-label="Selecionar data dos hábitos">
            <button
              type="button"
              className={styles.dateNavBtn}
              aria-label="Dia anterior"
              onClick={() => setSelectedDate((prev) => shiftISODate(prev, -1))}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>

            <div className={styles.dateTitleWrap}>
              <span className={styles.dateLabel} title={fullDateLabel}>
                {compactDateLabel}
              </span>
              <button
                type="button"
                className={styles.calendarTrigger}
                aria-label={`Selecionar data (${fullDateLabel})`}
                title={fullDateLabel}
                onClick={() => {
                  const input = dateInputRef.current;
                  if (!input) return;
                  if (typeof input.showPicker === 'function') {
                    input.showPicker();
                  } else {
                    input.focus();
                    input.click();
                  }
                }}
              >
                <Calendar size={15} aria-hidden="true" />
              </button>
              <input
                ref={dateInputRef}
                type="date"
                className={styles.hiddenDateInput}
                aria-label="Data dos hábitos"
                max={today}
                value={selectedDate}
                onChange={(e) => {
                  if (isValidISODate(e.target.value) && e.target.value <= today) {
                    setSelectedDate(e.target.value);
                  }
                }}
              />
            </div>

            <button
              type="button"
              className={styles.dateNavBtn}
              aria-label="Próximo dia"
              disabled={isToday}
              onClick={() =>
                setSelectedDate((prev) => {
                  const next = shiftISODate(prev, 1);
                  return next > today ? today : next;
                })
              }
            >
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </nav>
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}
        {statusMessage && (
          <div className={styles.alertSuccess} role="status">
            {statusMessage}
          </div>
        )}

        <div className={styles.cardsGrid}>
          {/* 1. Água */}
          <div id="agua" ref={waterCardRef} className={styles.cardAnchor}>
            <section
              className={`${styles.habitCard} ${
                highlightedCard === 'agua' ? styles.habitCardHighlighted : ''
              }`}
              aria-labelledby="habit-water-title"
            >
              <div className={styles.cardTop}>
                <div className={styles.cardTitleGroup}>
                  <span className={`${styles.cardIcon} ${styles.iconWater}`} aria-hidden="true">
                    <WaterDropDuotoneIcon size={20} />
                  </span>
                  <h2 id="habit-water-title" className={styles.cardTitle}>
                    Água
                  </h2>
                </div>
                <span className={styles.metaPill}>
                  Meta: {integerFormatter.format(waterSuggestion.ml)} ml
                </span>
              </div>

              <div className={styles.valueRow}>
                <strong className={styles.bigValue}>
                  {integerFormatter.format(currentWater)} ml
                </strong>
                <span className={styles.pctCyan}>{waterPct}% da meta</span>
              </div>

              <div className={styles.track} aria-hidden="true">
                <div className={styles.fillCyan} style={{ width: `${waterPct}%` }} />
              </div>

              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.pillBtnEmerald}
                  onClick={() => void handleAddWater(waterQuickShortcutsMl[0])}
                >
                  {formatWaterPillText(waterQuickShortcutsMl[0])}
                </button>
                <button
                  type="button"
                  className={styles.pillBtnNeutral}
                  onClick={() => void handleAddWater(waterQuickShortcutsMl[1])}
                >
                  {formatWaterPillText(waterQuickShortcutsMl[1])}
                </button>
                <button
                  type="button"
                  className={styles.undoActionBtn}
                  disabled={waterUndoStack.length === 0}
                  aria-label="Desfazer último incremento de água"
                  onClick={() => void handleUndoLastWater()}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Desfazer</span>
                </button>
              </div>

              <div className={styles.accordionWrap}>
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  aria-expanded={waterAdvancedOpen}
                  aria-controls="water-advanced-panel"
                  onClick={() => setWaterAdvancedOpen((open) => !open)}
                >
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={`${styles.accordionChevron} ${
                      waterAdvancedOpen ? styles.accordionChevronOpen : ''
                    }`}
                  />
                  <span>Ajustes avançados</span>
                </button>

                {waterAdvancedOpen && (
                  <div id="water-advanced-panel" className={styles.accordionPanel}>
                    <p className={styles.sourceHint}>
                      {waterSuggestion.source === 'weight_estimate' ? (
                        'Referência calculada pelo seu peso (35 ml/kg).'
                      ) : waterSuggestion.source === 'custom' ? (
                        'Baseada na sua meta personalizada.'
                      ) : (
                        <>
                          Referência inicial padrão (2.000 ml) ·{' '}
                          <Link to="/calculadora" className={styles.inlineLink}>
                            informe seu peso em Perfil e Metas
                          </Link>{' '}
                          para personalizar.
                        </>
                      )}
                    </p>

                    <form className={styles.inlineForm} onSubmit={handleSaveWaterManual} noValidate>
                      <div className={styles.inlineInputWrap}>
                        <Input
                          label="Definir valor exato"
                          type="number"
                          min={0}
                          max={20000}
                          step={50}
                          unit="ml"
                          value={waterInput}
                          onChange={(e) => setWaterInput(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" variant="secondary">
                        Salvar
                      </Button>
                    </form>

                    <form
                      className={styles.inlineForm}
                      onSubmit={handleSaveWaterSuggestion}
                      noValidate
                    >
                      <div className={styles.inlineInputWrap}>
                        <Input
                          label="Meta diária de água"
                          type="number"
                          min={500}
                          max={10000}
                          step={50}
                          unit="ml"
                          value={waterSuggestionInput}
                          onChange={(e) => setWaterSuggestionInput(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" variant="secondary">
                        Ajustar
                      </Button>
                    </form>

                    {currentWater > 0 && (
                      <div className={styles.advancedFooter}>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label="Zerar água do dia"
                          onClick={() => void handleResetWater()}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          Zerar água do dia
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* 2. Passos */}
          <div id="passos" ref={stepsCardRef} className={styles.cardAnchor}>
            <section
              className={`${styles.habitCard} ${
                highlightedCard === 'passos' ? styles.habitCardHighlighted : ''
              }`}
              aria-labelledby="habit-steps-title"
            >
              <div className={styles.cardTop}>
                <div className={styles.cardTitleGroup}>
                  <span className={`${styles.cardIcon} ${styles.iconSteps}`} aria-hidden="true">
                    <FootprintsPairIcon size={20} />
                  </span>
                  <h2 id="habit-steps-title" className={styles.cardTitle}>
                    Passos
                  </h2>
                </div>
                <span className={styles.metaPill}>
                  Meta: {integerFormatter.format(stepsGoal)}
                </span>
              </div>

              <div className={styles.stepsValueBlock}>
                <strong className={styles.bigValue}>
                  {integerFormatter.format(currentSteps)} passos
                </strong>
                <div className={styles.stepsSubRow}>
                  <span
                    className={styles.burnText}
                    title={
                      stepsEstimate.usedFallback
                        ? 'Estimativa padrão (0,04 kcal/passo) — cadastre seu peso para personalizar.'
                        : `Estimativa baseada em ${decimalFormatter.format(stepsEstimate.weightKg ?? 0)} kg (0,0005 kcal/kg/passo).`
                    }
                  >
                    {formatStepsBurnLabel(stepsEstimate.kcal)}
                  </span>
                  <span className={styles.pctMuted}>{stepsPct}% da meta</span>
                </div>
              </div>

              <div className={styles.track} aria-hidden="true">
                <div className={styles.fillOrange} style={{ width: `${stepsPct}%` }} />
              </div>

              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.pillBtnNeutral}
                  onClick={() => void handleAddSteps(stepsQuickShortcuts[0])}
                >
                  + {formatStepsShortcutLabel(stepsQuickShortcuts[0])} passos
                </button>
                <button
                  type="button"
                  className={styles.pillBtnNeutral}
                  onClick={() => void handleAddSteps(stepsQuickShortcuts[1])}
                >
                  + {formatStepsShortcutLabel(stepsQuickShortcuts[1])} passos
                </button>
                <button
                  type="button"
                  className={styles.undoActionBtn}
                  disabled={stepsUndoStack.length === 0}
                  aria-label="Desfazer último incremento de passos"
                  onClick={() => void handleUndoLastSteps()}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Desfazer</span>
                </button>
              </div>

              <div className={styles.toggleRow}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeStepsInSummary}
                  aria-labelledby="std-steps-summary-label"
                  className={`${styles.switchTrack} ${
                    includeStepsInSummary ? styles.switchTrackOn : ''
                  }`}
                  onClick={() => void handleToggleIncludeSteps(!includeStepsInSummary)}
                >
                  <span className={styles.switchThumb} aria-hidden="true" />
                </button>
                <span id="std-steps-summary-label" className={styles.toggleLabel}>
                  Somar gasto ao resumo diário
                </span>
              </div>

              <div className={styles.accordionWrap}>
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  aria-expanded={stepsAdvancedOpen}
                  aria-controls="steps-advanced-panel"
                  onClick={() => setStepsAdvancedOpen((open) => !open)}
                >
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={`${styles.accordionChevron} ${
                      stepsAdvancedOpen ? styles.accordionChevronOpen : ''
                    }`}
                  />
                  <span>Ajustes avançados</span>
                </button>

                {stepsAdvancedOpen && (
                  <div id="steps-advanced-panel" className={styles.accordionPanel}>
                    <form className={styles.inlineForm} onSubmit={handleSaveStepsManual} noValidate>
                      <div className={styles.inlineInputWrap}>
                        <Input
                          label="Definir total de passos"
                          type="number"
                          min={0}
                          max={200000}
                          step={100}
                          value={stepsInput}
                          onChange={(e) => setStepsInput(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" variant="secondary">
                        Salvar
                      </Button>
                    </form>

                    <form className={styles.inlineForm} onSubmit={handleSaveStepsGoal} noValidate>
                      <div className={styles.inlineInputWrap}>
                        <Input
                          label="Meta diária de passos"
                          type="number"
                          min={1000}
                          max={100000}
                          step={500}
                          value={stepsGoalInput}
                          onChange={(e) => setStepsGoalInput(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" variant="secondary">
                        Ajustar
                      </Button>
                    </form>

                    {currentSteps > 0 && (
                      <div className={styles.advancedFooter}>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label="Zerar passos do dia"
                          onClick={() => void handleResetSteps()}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          Zerar passos do dia
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* 3. Sono */}
          <div id="sono" ref={sleepCardRef} className={styles.cardAnchor}>
            <section
              className={`${styles.habitCard} ${
                highlightedCard === 'sono' ? styles.habitCardHighlighted : ''
              }`}
              aria-labelledby="habit-sleep-title"
            >
              <div className={styles.cardTop}>
                <div className={styles.cardTitleGroup}>
                  <span className={`${styles.cardIcon} ${styles.iconSleep}`} aria-hidden="true">
                    <SleepMoonDuotoneIcon size={20} />
                  </span>
                  <h2 id="habit-sleep-title" className={styles.cardTitle}>
                    Sono
                  </h2>
                </div>
                <span className={styles.metaPill}>
                  Meta: {sleepGoalHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}h
                </span>
              </div>

              <div className={styles.valueRow}>
                <strong className={styles.bigValue}>{formatSleepDuration(currentSleep)}</strong>
                <span className={sleepMet ? styles.statusSuccess : styles.pctMuted}>
                  {currentSleep === null
                    ? 'Sem registro nesta data'
                    : sleepMet
                      ? 'Meta atingida · Sono bom'
                      : `${sleepPct}% da meta`}
                </span>
              </div>

              <div
                className={styles.sleepSteppersGrid}
                role="group"
                aria-label="Escolher horas e minutos de sono"
              >
                <div className={styles.sleepStepper}>
                  <button
                    type="button"
                    className={styles.stepperCircleBtn}
                    aria-label="Diminuir 1 hora de sono"
                    disabled={currentSleep !== null && sleepWholeHours <= 0}
                    onClick={() => handleAdjustSleepHours(-1)}
                  >
                    −
                  </button>
                  <span className={styles.stepperValue}>
                    {currentSleep === null ? '0' : sleepWholeHours} h
                  </span>
                  <button
                    type="button"
                    className={styles.stepperCircleBtn}
                    aria-label="Aumentar 1 hora de sono"
                    disabled={sleepWholeHours >= 24}
                    onClick={() => handleAdjustSleepHours(1)}
                  >
                    +
                  </button>
                </div>

                <div className={styles.sleepStepper}>
                  <button
                    type="button"
                    className={styles.stepperCircleBtn}
                    aria-label="Diminuir 5 minutos de sono"
                    disabled={currentSleep !== null && currentSleep <= 0}
                    onClick={() => handleAdjustSleepMinutes(-5)}
                  >
                    −
                  </button>
                  <span className={styles.stepperValue}>{sleepMinutes} min</span>
                  <button
                    type="button"
                    className={styles.stepperCircleBtn}
                    aria-label="Aumentar 5 minutos de sono"
                    disabled={sleepWholeHours >= 24}
                    onClick={() => handleAdjustSleepMinutes(5)}
                  >
                    +
                  </button>
                </div>
              </div>

              <div
                className={styles.sleepPresetsRow}
                role="group"
                aria-label="Atalhos rápidos de duração do sono"
              >
                {SLEEP_QUICK_PRESETS.map((preset) => {
                  const isActive =
                    currentSleep !== null && Math.abs(currentSleep - preset.hours) < 0.01;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-label={`Registrar ${preset.label} de sono`}
                      aria-pressed={isActive}
                      className={`${styles.sleepPresetPill} ${
                        isActive ? styles.sleepPresetPillActive : ''
                      }`}
                      onClick={() => void handleSetSleepHours(preset.hours)}
                    >
                      {isActive && <span className={styles.activeDot} aria-hidden="true" />}
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              {sleepUndoStack.length > 0 && (
                <div className={styles.actionRow}>
                  <button
                    type="button"
                    className={styles.undoActionBtn}
                    aria-label="Desfazer última alteração de sono"
                    onClick={() => void handleUndoLastSleep()}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>Desfazer</span>
                  </button>
                </div>
              )}

              <div className={styles.accordionWrap}>
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  aria-expanded={sleepAdvancedOpen}
                  aria-controls="sleep-advanced-panel"
                  onClick={() => setSleepAdvancedOpen((open) => !open)}
                >
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={`${styles.accordionChevron} ${
                      sleepAdvancedOpen ? styles.accordionChevronOpen : ''
                    }`}
                  />
                  <span>Horas, minutos e meta</span>
                </button>

                {sleepAdvancedOpen && (
                  <div id="sleep-advanced-panel" className={styles.accordionPanel}>
                    <form
                      className={styles.sleepCustomForm}
                      onSubmit={handleSaveSleepHoursMinutes}
                      noValidate
                    >
                      <div className={styles.sleepDualInputs}>
                        <Input
                          label="Horas"
                          type="number"
                          min={0}
                          max={24}
                          step={1}
                          unit="h"
                          value={sleepHoursInput}
                          onChange={(e) => setSleepHoursInput(e.target.value)}
                        />
                        <Input
                          label="Minutos"
                          type="number"
                          min={0}
                          max={59}
                          step={5}
                          unit="min"
                          value={sleepMinutesInput}
                          onChange={(e) => setSleepMinutesInput(e.target.value)}
                        />
                      </div>
                      <div className={styles.sleepCustomActions}>
                        <Button type="submit" size="sm">
                          Salvar duração
                        </Button>
                        {currentSleep !== null && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleClearSleep()}
                          >
                            Limpar sono
                          </Button>
                        )}
                      </div>
                    </form>

                    <form className={styles.inlineForm} onSubmit={handleSaveSleepGoal} noValidate>
                      <div className={styles.inlineInputWrap}>
                        <Input
                          label="Meta diária de sono"
                          type="number"
                          min={4}
                          max={14}
                          step="0.5"
                          unit="h"
                          value={sleepGoalInput}
                          onChange={(e) => setSleepGoalInput(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" variant="secondary">
                        Ajustar
                      </Button>
                    </form>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* 4. Peso Corporal (compacto) */}
          <div className={styles.cardAnchor}>
            <section className={styles.habitCard} aria-labelledby="habit-weight-title">
              <div className={styles.cardTop}>
                <div className={styles.cardTitleGroup}>
                  <span className={`${styles.cardIcon} ${styles.iconWeight}`} aria-hidden="true">
                    <WeightScaleDuotoneIcon size={20} />
                  </span>
                  <h2 id="habit-weight-title" className={styles.cardTitle}>
                    Peso Corporal
                  </h2>
                </div>
                {targetWeightKg !== null && (
                  <span className={styles.metaPill}>
                    Meta: {decimalFormatter.format(targetWeightKg)} kg
                  </span>
                )}
              </div>

              <div className={styles.valueRow}>
                <strong className={styles.bigValue}>
                  {latestWeightKg !== null ? `${decimalFormatter.format(latestWeightKg)} kg` : '—'}
                </strong>
                <span className={styles.pctMuted}>
                  {latestWeightEntry
                    ? `Último: ${formatShortDayMonth(latestWeightEntry.date)}`
                    : latestWeightKg !== null
                      ? 'Peso do perfil'
                      : 'Nenhuma medição ainda'}
                </span>
              </div>

              <button
                type="button"
                className={styles.weightFullBtn}
                onClick={handleOpenWeightModal}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Registrar peso</span>
              </button>
            </section>
          </div>
        </div>

        <div id="jejum" className={styles.fastingSectionWrap}>
          <FastingHabitCard
            fastingState={fastingState}
            onUpdateFastingState={handleUpdateFastingState}
          />
        </div>

        {/* Histórico recente por data — exibido apenas no Desktop */}
        <section
          className={styles.desktopHistoryCard}
          aria-labelledby="desktop-habits-history-title"
        >
          <div className={styles.desktopHistoryHeader}>
            <div>
              <h2 id="desktop-habits-history-title" className={styles.desktopHistoryTitle}>
                Histórico recente por data
              </h2>
              <p className={styles.desktopHistorySub}>
                Clique em uma data para visualizar ou editar os hábitos registrados naquele dia.
              </p>
            </div>
            <Link to="/evolucao?tab=habits" className={styles.desktopMetricsPill}>
              <BarChart3 size={15} aria-hidden="true" />
              <span>Ver métricas 7d · 30d · 90d</span>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>

          {history.length === 0 ? (
            <p className={styles.desktopHistoryEmpty}>
              Nenhum registro recente ainda. Seus registros diários de água, sono e passos
              aparecerão aqui.
            </p>
          ) : (
            <>
              <div className={styles.desktopHistoryList}>
                {(historyExpanded ? history : history.slice(0, 5)).map((entry) => {
                  const isSelected = entry.date === selectedDate;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={`${styles.desktopHistoryRow} ${
                        isSelected ? styles.desktopHistoryRowActive : ''
                      }`}
                      onClick={() => setSelectedDate(entry.date)}
                    >
                      <strong className={styles.historyDateCell}>
                        {formatShortDayMonth(entry.date)}
                        {entry.date === today ? ' (Hoje)' : ''}
                      </strong>
                      <span className={styles.historyMetricCell}>
                        Água: <strong>{integerFormatter.format(entry.waterMl)} ml</strong>
                      </span>
                      <span className={styles.historyMetricCell}>
                        Passos: <strong>{integerFormatter.format(entry.steps)}</strong>
                      </span>
                      <span className={styles.historyMetricCell}>
                        Sono: <strong>{formatSleepDuration(entry.sleepHours)}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>

              {history.length > 5 && (
                <button
                  type="button"
                  className={styles.historyToggleBtn}
                  aria-expanded={historyExpanded}
                  onClick={() => setHistoryExpanded((prev) => !prev)}
                >
                  {historyExpanded ? 'Mostrar menos' : 'Ver mais'}
                </button>
              )}
            </>
          )}
        </section>

        <div className={styles.evolutionFooterLink}>
          <Link to="/evolucao?tab=habits" className={styles.evolutionShortcutBar}>
            <span className={styles.evolutionShortcutLeft}>
              <span className={styles.evolutionShortcutIcon} aria-hidden="true">
                <BarChart3 size={16} />
              </span>
              <span className={styles.evolutionShortcutText}>
                Ver métricas de 7, 30 e 90 dias em Evolução
              </span>
            </span>
            <ChevronRight size={17} className={styles.evolutionShortcutArrow} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {weightModal}
    </div>
  );
}
