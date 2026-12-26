import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Scale,
  TrendingUp,
  User,
  Zap,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { notifyOnboardingStatusUpdated } from '@/application/OnboardingStatusService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Button, Input } from '@/components/ui';
import {
  ACTIVITY_LABELS,
  calculateMetabolicMetrics,
  calculateSuggestedWaterMl,
  METABOLIC_BOUNDS,
  validateMetabolicInput,
} from '@/domain/metabolic/calculator';
import { generateNutritionScenarios } from '@/domain/metabolic/recommendations';
import {
  calculateWeeklyCalorieSchedule,
  WEEKLY_FLEX_BONUS_PRESETS,
} from '@/domain/metabolic/weeklyCalorieBank';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ActivityLevel, BiologicalSex, GoalType, InterfaceMode } from '@/domain/types';
import {
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  validateName,
  validateRegistrationInput,
} from '@/domain/validation/authValidators';
import { notifySetupUpdated } from '@/hooks/useSetupStatus';
import { VerticalWheelPicker } from './VerticalWheelPicker';
import styles from './OnboardingPage.module.css';

type OnboardingStepId =
  | 'account'
  | 'goal'
  | 'identity'
  | 'age'
  | 'height'
  | 'weight'
  | 'targetWeight'
  | 'activity'
  | 'pace'
  | 'experience'
  | 'personalizing'
  | 'calorieResult'
  | 'waterResult';

type PaceTier = 'slow' | 'optimal' | 'fast';
type WeekendFlexAnswer = 'no' | 'yes' | 'unsure' | null;

const QUESTION_STEPS: readonly OnboardingStepId[] = [
  'account',
  'goal',
  'identity',
  'age',
  'height',
  'weight',
  'targetWeight',
  'activity',
  'pace',
  'experience',
];

const ALL_STEPS: readonly OnboardingStepId[] = [
  ...QUESTION_STEPS,
  'personalizing',
  'calorieResult',
  'waterResult',
];

const AGE_VALUES: readonly number[] = Array.from(
  { length: METABOLIC_BOUNDS.maxAgeYears - METABOLIC_BOUNDS.minAgeYears + 1 },
  (_, idx) => METABOLIC_BOUNDS.minAgeYears + idx,
);

const HEIGHT_VALUES: readonly number[] = Array.from(
  { length: METABOLIC_BOUNDS.maxHeightCm - METABOLIC_BOUNDS.minHeightCm + 1 },
  (_, idx) => METABOLIC_BOUNDS.minHeightCm + idx,
);

const WEIGHT_WHOLE_VALUES: readonly number[] = Array.from(
  { length: 220 - METABOLIC_BOUNDS.minWeightKg + 1 },
  (_, idx) => METABOLIC_BOUNDS.minWeightKg + idx,
);

const WEIGHT_DECIMAL_VALUES: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const GOAL_CARDS: ReadonlyArray<{
  value: GoalType;
  title: string;
  icon: typeof Flame;
  toneClass: string;
}> = [
  { value: 'cutting', title: 'Emagrecer', icon: Flame, toneClass: 'goalToneCut' },
  { value: 'maintenance', title: 'Manter peso', icon: Scale, toneClass: 'goalToneMaintain' },
  { value: 'bulking', title: 'Ganhar massa', icon: TrendingUp, toneClass: 'goalToneBulk' },
];

const ROUTINE_CARDS: ReadonlyArray<{ key: ActivityLevel; icon: typeof Armchair }> = [
  { key: 'sedentary', icon: Armchair },
  { key: 'light', icon: Footprints },
  { key: 'moderate', icon: Activity },
  { key: 'active', icon: Flame },
  { key: 'very_active', icon: Zap },
];

const EXPERIENCE_DESCRIPTIONS: Record<InterfaceMode, string> = {
  standard:
    'Painel completo com arco calórico, proteínas, carboidratos, gorduras e análises detalhadas.',
  simplified:
    'Visual direto ao ponto para o celular, com foco em um nutriente principal e porções caseiras.',
};

const SPEECH_BUBBLE_BY_STEP: Record<string, string> = {
  account: 'Olá! Eu sou o VIX. Vamos criar sua conta!',
  goal: 'Qual é o seu objetivo principal?',
  identity: 'Qual é o seu sexo biológico?',
  age: 'Qual é a sua idade?',
  height: 'Qual é a sua altura?',
  weight: 'Qual é o seu peso atual?',
  targetWeight: 'Qual é o seu peso desejado?',
  activity: 'Como é a sua rotina diária?',
  pace: 'Em qual ritmo quer alcançar sua meta?',
  experience: 'Como prefere visualizar o Nutryon?',
};

function classifyBmi(bmi: number): {
  label: string;
  toneClass: 'bmiUnderweight' | 'bmiNormal' | 'bmiOverweight' | 'bmiObesity';
} {
  if (bmi < 18.5) return { label: 'Abaixo do peso', toneClass: 'bmiUnderweight' };
  if (bmi < 25) return { label: 'Peso adequado', toneClass: 'bmiNormal' };
  if (bmi < 30) return { label: 'Sobrepeso', toneClass: 'bmiOverweight' };
  return { label: 'Obesidade', toneClass: 'bmiObesity' };
}

function computeEstimatedGoalDateLabel(
  currentKg: number,
  targetKg: number,
  weeklyRateKg: number,
  todayIso: string,
): string | null {
  const diff = Math.abs(targetKg - currentKg);
  if (diff < 0.3 || weeklyRateKg <= 0) return null;
  const totalDays = Math.max(7, Math.round((diff / weeklyRateKg) * 7));
  const [y, m, d] = todayIso.split('-').map(Number);
  const targetDate = new Date(y, (m || 1) - 1, (d || 1) + totalDays);
  return targetDate.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function WaterGlassIcon() {
  return (
    <svg viewBox="0 0 40 52" className={styles.waterGlassSvg} aria-hidden="true">
      <path
        d="M5 4H35L31.2 46.5C31 48.2 29.6 49.5 27.9 49.5H12.1C10.4 49.5 9 48.2 8.8 46.5L5 4Z"
        className={styles.waterGlassOuter}
      />
      <path
        d="M8.5 14H31.5L28.8 44.5C28.7 45.6 27.8 46.5 26.7 46.5H13.3C12.2 46.5 11.3 45.6 11.2 44.5L8.5 14Z"
        className={styles.waterGlassFill}
      />
    </svg>
  );
}

export function OnboardingPage() {
  const { user, register, rememberSessionDefault, updateAccount } = useAuth();
  const { selectedVixAvatarId, updateUiPreferences } = useUiPreferences();
  const repositories = useRepositories();
  const navigate = useNavigate();

  const profileService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const today = toLocalISODate();

  const [stepIndex, setStepIndex] = useState(0);
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward');
  const [displayName, setDisplayName] = useState(user?.name ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [goal, setGoal] = useState<GoalType>('cutting');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [ageYears, setAgeYears] = useState<number>(25);
  const [heightCm, setHeightCm] = useState<number>(175);
  const [weightKg, setWeightKg] = useState<number>(75);
  const [targetWeightKg, setTargetWeightKg] = useState<number>(70);
  const targetWeightTouchedRef = useRef(false);

  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [paceTier, setPaceTier] = useState<PaceTier>('optimal');
  const [experienceMode, setExperienceMode] = useState<InterfaceMode>('standard');

  const [personalizingProgress, setPersonalizingProgress] = useState(35);
  const [weekendAnswer, setWeekendAnswer] = useState<WeekendFlexAnswer>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const currentStepId = ALL_STEPS[stepIndex] ?? 'account';
  const isQuestionStep = stepIndex < QUESTION_STEPS.length;

  const weightWhole = Math.floor(weightKg);
  const weightDecimal = Math.min(9, Math.max(0, Math.round((weightKg - weightWhole) * 10)));

  const paceWeeklyKg = useMemo(() => {
    if (goal === 'maintenance') return 0;
    if (goal === 'cutting') {
      return paceTier === 'slow' ? 0.25 : paceTier === 'optimal' ? 0.5 : 0.75;
    }
    return paceTier === 'slow' ? 0.2 : paceTier === 'optimal' ? 0.4 : 0.6;
  }, [goal, paceTier]);

  const pacePercent = paceTier === 'slow' ? 0 : paceTier === 'optimal' ? 50 : 100;

  const previewResult = useMemo(() => {
    const validationErr = validateMetabolicInput({
      sex,
      ageYears,
      weightKg,
      heightCm,
      activityLevel,
    });
    if (validationErr) return null;

    const metrics = calculateMetabolicMetrics({
      sex,
      ageYears,
      weightKg,
      heightCm,
      activityLevel,
    });
    const scenarios = generateNutritionScenarios({
      sex,
      weightKg,
      bmrKcal: metrics.bmrKcal,
      tdeeKcal: metrics.tdeeKcal,
      goal,
    });
    const selectedScenario =
      paceTier === 'fast' && scenarios.length > 1 ? scenarios[1] : scenarios[0];
    return { metrics, scenario: selectedScenario };
  }, [activityLevel, ageYears, goal, heightCm, paceTier, sex, weightKg]);

  const bmiData = useMemo(() => {
    const hMeters = heightCm / 100;
    const bmi = hMeters > 0 ? weightKg / (hMeters * hMeters) : 0;
    const info = classifyBmi(bmi);
    return {
      value: bmi.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      ...info,
    };
  }, [heightCm, weightKg]);

  const targetDiffData = useMemo(() => {
    const diff = Number((targetWeightKg - weightKg).toFixed(1));
    const pct = weightKg > 0 ? (diff / weightKg) * 100 : 0;
    const absDiff = Math.abs(diff);
    return {
      diff,
      pctText: `${pct >= 0 ? '+' : ''}${pct.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%`,
      diffText: `${diff >= 0 ? '+' : '-'}${absDiff.toLocaleString('pt-BR', {
        maximumFractionDigits: 1,
      })} kg`,
    };
  }, [targetWeightKg, weightKg]);

  const estimatedGoalDate = useMemo(
    () => computeEstimatedGoalDateLabel(weightKg, targetWeightKg, paceWeeklyKg, today),
    [paceWeeklyKg, targetWeightKg, today, weightKg],
  );

  const waterGoalMl = useMemo(() => calculateSuggestedWaterMl(weightKg), [weightKg]);
  const waterGlassCount = useMemo(
    () => Math.max(1, Math.round(waterGoalMl / 250)),
    [waterGoalMl],
  );

  useEffect(() => {
    if (currentStepId !== 'personalizing') return;
    setPersonalizingProgress(35);
    const timer1 = window.setTimeout(() => setPersonalizingProgress(72), 180);
    const timer2 = window.setTimeout(() => setPersonalizingProgress(90), 420);
    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, [currentStepId]);

  function suggestDefaultTargetWeight(selectedGoal: GoalType, currentKg: number): number {
    const rounded = Math.round(currentKg);
    if (selectedGoal === 'cutting') {
      return Math.max(METABOLIC_BOUNDS.minWeightKg, rounded - 5);
    }
    if (selectedGoal === 'bulking') {
      return Math.min(220, rounded + 4);
    }
    return Math.min(220, Math.max(METABOLIC_BOUNDS.minWeightKg, rounded));
  }

  function goToStep(nextIdx: number, direction: 'forward' | 'backward') {
    setError(null);
    setStepDirection(direction);
    setStepIndex(Math.max(0, Math.min(ALL_STEPS.length - 1, nextIdx)));
  }

  async function handleNext() {
    setError(null);

    if (currentStepId === 'account') {
      if (!user) {
        const regError = validateRegistrationInput({
          name: displayName,
          email,
          password,
          confirmPassword,
          acceptTerms,
        });
        if (regError) {
          setError(regError);
          return;
        }
        const existing = await repositories.users.findByEmail(normalizeEmail(email));
        if (existing) {
          setError('Este e-mail já está cadastrado neste navegador.');
          return;
        }
      } else {
        const nameError = validateName(displayName);
        if (nameError) {
          setError(nameError);
          return;
        }
      }
      goToStep(stepIndex + 1, 'forward');
      return;
    }

    if (currentStepId === 'weight' && !targetWeightTouchedRef.current) {
      setTargetWeightKg(suggestDefaultTargetWeight(goal, weightKg));
    }

    goToStep(stepIndex + 1, 'forward');
  }

  function handleBack() {
    if (stepIndex <= 0) return;
    goToStep(stepIndex - 1, 'backward');
  }

  function handleWeekendChoice(answer: Exclude<WeekendFlexAnswer, null>) {
    setWeekendAnswer(answer);
    setPersonalizingProgress(100);
    window.setTimeout(() => {
      goToStep(ALL_STEPS.indexOf('calorieResult'), 'forward');
    }, 180);
  }

  async function ensureOnboardingUser() {
    if (user) {
      const trimmedName = displayName.trim();
      if (trimmedName && trimmedName !== user.name) {
        return updateAccount({ name: trimmedName, email: user.email });
      }
      return user;
    }

    return register({
      name: displayName,
      email,
      password,
      confirmPassword,
      acceptTerms,
      persistAcrossRestarts: rememberSessionDefault,
    });
  }

  async function handleSkip() {
    setError(null);
    setSaving(true);
    try {
      const targetUser = await ensureOnboardingUser();
      await updateUiPreferences({ onboardingCompleted: true }, targetUser.id);
      notifyOnboardingStatusUpdated();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
      } else {
        setError('Não foi possível concluir seu acesso agora. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleFinish() {
    setError(null);
    setSaving(true);

    try {
      const targetUser = await ensureOnboardingUser();

      if (previewResult) {
        const result = await profileService.calculateAndSaveProfile(targetUser.id, {
          sex,
          ageYears,
          weightKg,
          heightCm,
          activityLevel,
          goal,
          targetWeightKg,
        });
        const chosenScenario =
          paceTier === 'fast' && result.scenarios.length > 1
            ? result.scenarios[1]
            : result.scenarios[0];
        await profileService.activateScenario(targetUser.id, result.metrics, chosenScenario);
      }

      await updateUiPreferences(
        {
          selectedVixAvatarId,
          interfaceMode: experienceMode,
          ...(experienceMode === 'simplified'
            ? { simplifiedHouseholdMeasuresEnabled: true }
            : {}),
          ...(weekendAnswer === 'yes'
            ? { weeklyFlexDays: [0, 6], weeklyFlexBonusKcal: WEEKLY_FLEX_BONUS_PRESETS[0] }
            : { weeklyFlexDays: [], weeklyFlexBonusKcal: 0 }),
          onboardingCompleted: true,
        },
        targetUser.id,
      );

      notifySetupUpdated();
      notifyOnboardingStatusUpdated();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
      } else {
        setError('Não foi possível salvar sua configuração inicial. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  }

  const seg1Fill = Math.min(100, Math.round((Math.min(stepIndex + 1, 3) / 3) * 100));
  const seg2Fill =
    stepIndex < 3 ? 0 : Math.min(100, Math.round((Math.min(stepIndex - 2, 4) / 4) * 100));
  const seg3Fill =
    stepIndex < 7 ? 0 : Math.min(100, Math.round((Math.min(stepIndex - 6, 3) / 3) * 100));

  const firstName = displayName.trim().split(/\s+/)[0] || 'Você';

  const resultBarStats = useMemo(() => {
    const base = previewResult?.scenario ?? {
      targetCalories: 2000,
      proteinG: 125,
      carbsG: 250,
      fatG: 56,
      proteinPct: 25,
      carbsPct: 50,
      fatPct: 25,
    };

    if (weekendAnswer !== 'yes') {
      return {
        ...base,
        weekendFlexActive: false,
        flexDailyCalories: base.targetCalories,
        flexDeltaKcal: 0,
        normalDeltaKcal: 0,
      };
    }

    const schedule = calculateWeeklyCalorieSchedule(
      base,
      sex,
      [0, 6],
      WEEKLY_FLEX_BONUS_PRESETS[0],
    );
    const weekdayAlloc = schedule.days[1];
    const weekendAlloc = schedule.days[6];

    if (!schedule.isActive || !weekdayAlloc || !weekendAlloc) {
      return {
        ...base,
        weekendFlexActive: false,
        flexDailyCalories: base.targetCalories,
        flexDeltaKcal: 0,
        normalDeltaKcal: 0,
      };
    }

    const totalMacroKcal =
      weekdayAlloc.proteinG * 4 + weekdayAlloc.carbsG * 4 + weekdayAlloc.fatG * 9;
    const proteinPct =
      totalMacroKcal > 0 ? Math.round(((weekdayAlloc.proteinG * 4) / totalMacroKcal) * 100) : base.proteinPct;
    const fatPct =
      totalMacroKcal > 0 ? Math.round(((weekdayAlloc.fatG * 9) / totalMacroKcal) * 100) : base.fatPct;
    const carbsPct = Math.max(0, 100 - proteinPct - fatPct);

    return {
      targetCalories: weekdayAlloc.targetCalories,
      proteinG: weekdayAlloc.proteinG,
      carbsG: weekdayAlloc.carbsG,
      fatG: weekdayAlloc.fatG,
      proteinPct,
      carbsPct,
      fatPct,
      weekendFlexActive: true,
      flexDailyCalories: weekendAlloc.targetCalories,
      flexDeltaKcal: weekendAlloc.deltaKcal,
      normalDeltaKcal: weekdayAlloc.deltaKcal,
    };
  }, [previewResult, sex, weekendAnswer]);

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        {isQuestionStep && (
          <header className={styles.topHeader}>
            <div className={styles.topBar}>
              {stepIndex > 0 ? (
                <button
                  type="button"
                  className={styles.circleBackBtn}
                  aria-label="Voltar etapa"
                  disabled={saving}
                  onClick={handleBack}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                </button>
              ) : !user ? (
                <Link
                  to="/"
                  className={styles.circleBackBtn}
                  aria-label="Voltar para o início"
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              ) : (
                <span className={styles.backPlaceholder} aria-hidden="true" />
              )}

              <div
                className={styles.segmentsTrack}
                role="progressbar"
                aria-label="Progresso da configuração inicial"
                aria-valuemin={1}
                aria-valuemax={QUESTION_STEPS.length}
                aria-valuenow={stepIndex + 1}
              >
                <div className={styles.segmentSlot}>
                  <div className={styles.segmentFill} style={{ width: `${seg1Fill}%` }} />
                </div>
                <div className={styles.segmentSlot}>
                  <div className={styles.segmentFill} style={{ width: `${seg2Fill}%` }} />
                </div>
                <div className={styles.segmentSlot}>
                  <div className={styles.segmentFill} style={{ width: `${seg3Fill}%` }} />
                </div>
              </div>

              {!user && currentStepId === 'account' ? (
                <Link to="/login" className={styles.skipBtn}>
                  Já tenho conta
                </Link>
              ) : user ? (
                <button
                  type="button"
                  className={styles.skipBtn}
                  disabled={saving}
                  onClick={() => void handleSkip()}
                >
                  Pular por enquanto
                </button>
              ) : (
                <span className={styles.skipPlaceholder} aria-hidden="true" />
              )}
            </div>
          </header>
        )}

        {(currentStepId === 'calorieResult' || currentStepId === 'waterResult') && (
          <header className={styles.resultTopHeader}>
            <button
              type="button"
              className={styles.circleBackBtn}
              aria-label="Voltar etapa"
              disabled={saving}
              onClick={handleBack}
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>

            <div className={styles.resultDots} aria-label="Etapas do plano gerado">
              <span
                className={`${styles.resultDot} ${
                  currentStepId === 'calorieResult' ? styles.resultDotActive : ''
                }`}
              />
              <span
                className={`${styles.resultDot} ${
                  currentStepId === 'waterResult' ? styles.resultDotActive : ''
                }`}
              />
            </div>

            <span className={styles.backPlaceholder} aria-hidden="true" />
          </header>
        )}

        <div className={styles.mainStage}>
          {isQuestionStep && (
            <div key={`prompt-${currentStepId}`} className={styles.vixPromptRow}>
              <div className={styles.vixQuestionAvatarWrap}>
                <img
                  src="/assets/vix/VIX_Perguntas.png"
                  alt="Mascote VIX"
                  className={styles.vixQuestionImg}
                  draggable={false}
                />
              </div>
              <div className={styles.speechBubble}>
                <h1 className={styles.speechTitle}>{SPEECH_BUBBLE_BY_STEP[currentStepId]}</h1>
              </div>
            </div>
          )}

          {error && (
            <div className={styles.alertError} role="alert">
              {error}
            </div>
          )}

          <div
            key={currentStepId}
            className={`${styles.stageBody} ${
              stepDirection === 'forward' ? styles.stageSlideForward : styles.stageSlideBackward
            }`}
          >
            {currentStepId === 'account' && (
              <div className={styles.stepOneCentered}>
                <div className={styles.accountCard}>
                  <Input
                    label="Como você prefere ser chamado?"
                    type="text"
                    autoComplete="name"
                    placeholder="Seu nome"
                    className={styles.accountInput}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />

                  {!user && (
                    <>
                      <Input
                        label="E-mail"
                        type="email"
                        autoComplete="email"
                        placeholder="voce@exemplo.com"
                        className={styles.accountInput}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />

                      <div className={styles.fieldsGrid}>
                        <Input
                          label="Senha"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder={`Mín. ${MIN_PASSWORD_LENGTH} caracteres`}
                          className={styles.accountInput}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          endAdornment={
                            <button
                              type="button"
                              className={styles.passwordToggleBtn}
                              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                              onClick={() => setShowPassword((prev) => !prev)}
                            >
                              {showPassword ? (
                                <EyeOff size={17} aria-hidden="true" />
                              ) : (
                                <Eye size={17} aria-hidden="true" />
                              )}
                            </button>
                          }
                          required
                        />
                        <Input
                          label="Confirmar senha"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Repita a senha"
                          className={styles.accountInput}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          endAdornment={
                            <button
                              type="button"
                              className={styles.passwordToggleBtn}
                              aria-label={
                                showConfirmPassword
                                  ? 'Ocultar confirmação de senha'
                                  : 'Mostrar confirmação de senha'
                              }
                              onClick={() => setShowConfirmPassword((prev) => !prev)}
                            >
                              {showConfirmPassword ? (
                                <EyeOff size={17} aria-hidden="true" />
                              ) : (
                                <Eye size={17} aria-hidden="true" />
                              )}
                            </button>
                          }
                          required
                        />
                      </div>

                      <label className={styles.termsRow}>
                        <input
                          type="checkbox"
                          className={styles.termsCheckbox}
                          checked={acceptTerms}
                          onChange={(e) => setAcceptTerms(e.target.checked)}
                        />
                        <span className={styles.termsLabel}>
                          Li e aceito os{' '}
                          <Link to="/termos" className={styles.termsLink}>
                            Termos de Uso
                          </Link>{' '}
                          e a{' '}
                          <Link to="/privacidade" className={styles.termsLink}>
                            Política de Privacidade
                          </Link>
                          .
                        </span>
                      </label>
                    </>
                  )}
                </div>
              </div>
            )}

            {currentStepId === 'goal' && (
              <div className={styles.centeredCardsStage}>
                <div className={styles.cardsStack} role="radiogroup" aria-label="Objetivo principal">
                  {GOAL_CARDS.map((option) => {
                    const Icon = option.icon;
                    const selected = goal === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`${styles.visualOptionCard} ${styles.goalOptionCard} ${
                          selected ? styles.visualOptionCardActive : ''
                        }`}
                        onClick={() => {
                          setGoal(option.value);
                          if (!targetWeightTouchedRef.current) {
                            setTargetWeightKg(suggestDefaultTargetWeight(option.value, weightKg));
                          }
                        }}
                      >
                        <span
                          className={`${styles.optionIconWrap} ${styles[option.toneClass]}`}
                          aria-hidden="true"
                        >
                          <Icon size={20} />
                        </span>
                        <span className={styles.optionTitle}>{option.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {currentStepId === 'identity' && (
              <div className={styles.centeredCardsStage}>
                <div className={styles.cardsStack} role="radiogroup" aria-label="Sexo biológico">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={sex === 'male'}
                    className={`${styles.visualOptionCard} ${styles.goalOptionCard} ${
                      sex === 'male' ? styles.visualOptionCardActive : ''
                    }`}
                    onClick={() => setSex('male')}
                  >
                    <span className={styles.optionIconWrap} aria-hidden="true">
                      <User size={20} />
                    </span>
                    <span className={styles.optionTitle}>Masculino</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={sex === 'female'}
                    className={`${styles.visualOptionCard} ${styles.goalOptionCard} ${
                      sex === 'female' ? styles.visualOptionCardActive : ''
                    }`}
                    onClick={() => setSex('female')}
                  >
                    <span className={styles.optionIconWrap} aria-hidden="true">
                      <User size={20} />
                    </span>
                    <span className={styles.optionTitle}>Feminino</span>
                  </button>
                </div>
              </div>
            )}

            {currentStepId === 'age' && (
              <div className={styles.wheelCenterWrap}>
                <VerticalWheelPicker
                  label="Idade"
                  values={AGE_VALUES}
                  value={ageYears}
                  unit="anos"
                  onChange={setAgeYears}
                />
              </div>
            )}

            {currentStepId === 'height' && (
              <div className={styles.wheelCenterWrap}>
                <VerticalWheelPicker
                  label="Altura"
                  values={HEIGHT_VALUES}
                  value={heightCm}
                  unit="cm"
                  onChange={setHeightCm}
                />
              </div>
            )}

            {currentStepId === 'weight' && (
              <div className={styles.wheelWithCardWrap}>
                <div className={styles.dualWeightWheelRow}>
                  <VerticalWheelPicker
                    label="Peso atual (quilos)"
                    values={WEIGHT_WHOLE_VALUES}
                    value={weightWhole}
                    compact
                    onChange={(nextWhole) =>
                      setWeightKg(Number((nextWhole + weightDecimal / 10).toFixed(1)))
                    }
                  />
                  <span className={styles.decimalComma} aria-hidden="true">
                    ,
                  </span>
                  <VerticalWheelPicker
                    label="Peso atual (decimal)"
                    values={WEIGHT_DECIMAL_VALUES}
                    value={weightDecimal}
                    unit="kg"
                    compact
                    onChange={(nextDec) =>
                      setWeightKg(Number((weightWhole + nextDec / 10).toFixed(1)))
                    }
                  />
                </div>

                <div
                  className={`${styles.feedbackCard} ${styles[bmiData.toneClass]}`}
                  aria-live="polite"
                >
                  <div className={styles.feedbackRow}>
                    <div className={styles.bmiTitleGroup}>
                      <span className={styles.feedbackEyebrow}>IMC atual</span>
                      <strong className={styles.feedbackValue}>{bmiData.value}</strong>
                    </div>
                    <span className={styles.bmiStatusPill}>{bmiData.label}</span>
                  </div>
                  <p className={styles.bmiExplain}>
                    Esse dado ajuda a calibrar seu gasto calórico e melhorar o cálculo das suas metas no app.
                  </p>
                </div>
              </div>
            )}

            {currentStepId === 'targetWeight' && (
              <div className={styles.wheelWithCardWrap}>
                <VerticalWheelPicker
                  label="Peso desejado"
                  values={WEIGHT_WHOLE_VALUES}
                  value={Math.round(targetWeightKg)}
                  unit="kg"
                  onChange={(next) => {
                    targetWeightTouchedRef.current = true;
                    setTargetWeightKg(next);
                  }}
                />
                <div className={styles.feedbackCard} aria-live="polite">
                  <span className={styles.feedbackEyebrow}>Meta de variação</span>
                  <div className={styles.feedbackRow}>
                    <strong className={styles.feedbackValue}>
                      {targetDiffData.diff === 0 ? 'Manter peso' : targetDiffData.diffText}
                    </strong>
                    <span className={styles.feedbackBadgeGood}>
                      {targetDiffData.diff === 0
                        ? 'Estabilidade'
                        : `${targetDiffData.pctText} do atual`}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {currentStepId === 'activity' && (
              <div className={styles.centeredCardsStage}>
                <div className={styles.cardsStack} role="radiogroup" aria-label="Nível de atividade">
                  {ROUTINE_CARDS.map((item) => {
                    const Icon = item.icon;
                    const info = ACTIVITY_LABELS[item.key];
                    const active = activityLevel === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`${styles.visualOptionCard} ${
                          active ? styles.visualOptionCardActive : ''
                        }`}
                        onClick={() => setActivityLevel(item.key)}
                      >
                        <span className={styles.optionIconWrap} aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <div className={styles.optionTextWrap}>
                          <span className={styles.optionTitle}>{info.label}</span>
                          <span className={styles.optionDesc}>{info.description}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {currentStepId === 'pace' && (
              <div className={styles.paceStage}>
                <span className={styles.paceEyebrow}>
                  {goal === 'cutting'
                    ? 'Perda semanal estimada'
                    : goal === 'bulking'
                      ? 'Ganho semanal estimado'
                      : 'Ritmo de manutenção'}
                </span>

                <div className={styles.paceBigRow}>
                  <strong className={styles.paceBigNumber}>
                    {goal === 'maintenance'
                      ? '0'
                      : paceWeeklyKg.toLocaleString('pt-BR', {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 2,
                        })}
                  </strong>
                  <span className={styles.paceBigUnit}>kg/sem</span>
                </div>

                <div className={styles.paceSliderWrap}>
                  <div className={styles.recommendedPillWrap}>
                    <span className={styles.recommendedPill}>Recomendado</span>
                  </div>

                  <div className={styles.customSliderBox}>
                    <div className={styles.customSliderTrack} aria-hidden="true">
                      <div
                        className={styles.customSliderFill}
                        style={{ width: `${pacePercent}%` }}
                      />
                    </div>
                    <div
                      className={styles.customSliderThumb}
                      style={{
                        left: `calc(${pacePercent}% + ${16 - pacePercent * 0.32}px)`,
                      }}
                      aria-hidden="true"
                    >
                      <span className={styles.customSliderThumbCore} />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={1}
                      aria-label="Ritmo semanal"
                      className={styles.paceRangeOverlay}
                      value={paceTier === 'slow' ? 0 : paceTier === 'optimal' ? 1 : 2}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPaceTier(val === 0 ? 'slow' : val === 1 ? 'optimal' : 'fast');
                      }}
                    />
                  </div>

                  <div className={styles.paceLabelsRow}>
                    <button
                      type="button"
                      className={`${styles.paceLabelBtn} ${
                        paceTier === 'slow' ? styles.paceLabelBtnActive : ''
                      }`}
                      onClick={() => setPaceTier('slow')}
                    >
                      Devagar
                    </button>
                    <button
                      type="button"
                      className={`${styles.paceLabelBtn} ${
                        paceTier === 'optimal' ? styles.paceLabelBtnActive : ''
                      }`}
                      onClick={() => setPaceTier('optimal')}
                    >
                      Ideal
                    </button>
                    <button
                      type="button"
                      className={`${styles.paceLabelBtn} ${
                        paceTier === 'fast' ? styles.paceLabelBtnActive : ''
                      }`}
                      onClick={() => setPaceTier('fast')}
                    >
                      Rápido
                    </button>
                  </div>
                </div>

                <div className={styles.feedbackCard}>
                  <div className={styles.paceEtaHeader}>
                    <span className={styles.paceEtaCheck} aria-hidden="true">
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <strong className={styles.paceEtaTitle}>
                      {estimatedGoalDate
                        ? `Alcance sua meta por volta de ${estimatedGoalDate}`
                        : 'Foco em constância e equilíbrio diário'}
                    </strong>
                  </div>
                  <p className={styles.paceEtaSubtitle}>
                    {paceTier === 'slow'
                      ? 'Déficit ou superávit bem suave, fácil de sustentar na rotina.'
                      : paceTier === 'optimal'
                        ? 'Ritmo equilibrado para resultados consistentes preservando energia.'
                        : 'Ritmo mais intenso, exige atenção redobrada às metas diárias.'}
                  </p>
                </div>
              </div>
            )}

            {currentStepId === 'experience' && (
              <div className={styles.experienceStage}>
                <div
                  className={styles.experienceGrid}
                  role="radiogroup"
                  aria-label="Escolher experiência de interface"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={experienceMode === 'standard'}
                    className={`${styles.experienceCard} ${
                      experienceMode === 'standard' ? styles.experienceCardActive : ''
                    }`}
                    onClick={() => setExperienceMode('standard')}
                  >
                    <div className={styles.mockupFrame} aria-hidden="true">
                      <div className={styles.mockupHeader}>
                        <span className={styles.mockupDotLine} />
                        <span className={styles.mockupPill} />
                      </div>
                      <div className={styles.mockupArcBox}>
                        <div className={styles.mockupArc} />
                        <div className={styles.mockupBars3}>
                          <span className={styles.mockupBarProtein} />
                          <span className={styles.mockupBarCarbs} />
                          <span className={styles.mockupBarFat} />
                        </div>
                      </div>
                      <div className={styles.mockupRows}>
                        <span className={styles.mockupMiniRow} />
                        <span className={styles.mockupMiniRow} />
                      </div>
                    </div>
                    <span className={styles.experienceTitle}>Padrão</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={experienceMode === 'simplified'}
                    className={`${styles.experienceCard} ${
                      experienceMode === 'simplified' ? styles.experienceCardActive : ''
                    }`}
                    onClick={() => setExperienceMode('simplified')}
                  >
                    <div
                      className={`${styles.mockupFrame} ${styles.mockupFrameSimplified}`}
                      aria-hidden="true"
                    >
                      <div className={styles.mockupHeader}>
                        <span className={styles.mockupDotLine} />
                        <span className={styles.mockupPill} />
                      </div>
                      <div className={styles.mockupBigCard}>
                        <span className={styles.mockupBigNumber} />
                        <span className={styles.mockupSingleBar} />
                      </div>
                      <div className={styles.mockupBigActions}>
                        <span className={styles.mockupActionBtn} />
                        <span className={styles.mockupActionBtn} />
                      </div>
                    </div>
                    <span className={styles.experienceTitle}>Simplificado</span>
                  </button>
                </div>

                <div className={styles.experienceDescBox} role="note">
                  {EXPERIENCE_DESCRIPTIONS[experienceMode]}
                </div>
              </div>
            )}

            {currentStepId === 'personalizing' && (
              <div className={styles.personalizingStage}>
                <h1 className={styles.personalizingTitle}>
                  Personalizando
                  <br />
                  seu plano
                </h1>

                <div className={styles.personalizingChecklist}>
                  <div className={styles.personalizingItem}>
                    <span>Analisando seu perfil</span>
                    <span className={styles.personalizingCheckIcon} aria-hidden="true">
                      <Check size={14} strokeWidth={3} />
                    </span>
                  </div>

                  <div className={styles.personalizingProgressBlock}>
                    <div className={styles.personalizingItem}>
                      <span>Calculando seu metabolismo</span>
                      <strong className={styles.personalizingPct}>{personalizingProgress}%</strong>
                    </div>
                    <div
                      className={styles.personalizingTrack}
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={personalizingProgress}
                      aria-label="Calculando seu metabolismo"
                    >
                      <div
                        className={styles.personalizingFill}
                        style={{ width: `${personalizingProgress}%` }}
                      />
                    </div>
                    <span className={styles.personalizingProfileMeta}>
                      {sex === 'male' ? 'Masculino' : 'Feminino'}, {ageYears} anos
                    </span>
                  </div>
                </div>

                <div className={styles.weekendSheetCard}>
                  <h2 className={styles.weekendSheetQuestion}>
                    Você costuma comer mais no fim de semana?
                  </h2>

                  <div className={styles.weekendButtonsRow}>
                    <button
                      type="button"
                      className={`${styles.weekendBtn} ${
                        weekendAnswer === 'no' ? styles.weekendBtnSelected : ''
                      }`}
                      onClick={() => handleWeekendChoice('no')}
                    >
                      Não
                    </button>
                    <button
                      type="button"
                      className={`${styles.weekendBtn} ${
                        weekendAnswer === 'yes' ? styles.weekendBtnSelected : ''
                      }`}
                      onClick={() => handleWeekendChoice('yes')}
                    >
                      Sim
                    </button>
                  </div>

                  <button
                    type="button"
                    className={styles.weekendUnsureBtn}
                    onClick={() => handleWeekendChoice('unsure')}
                  >
                    Não tenho certeza
                  </button>
                </div>
              </div>
            )}

            {currentStepId === 'calorieResult' && (
              <div className={styles.resultStage}>
                <div className={styles.resultContent}>
                  <h1 className={styles.resultHeading}>
                    {firstName}, aqui está sua meta diária de calorias.
                  </h1>

                  <div className={styles.resultHeroValueRow}>
                    <strong className={styles.resultHeroNumber}>
                      {resultBarStats.targetCalories.toLocaleString('pt-BR')}
                    </strong>
                    <span className={styles.resultHeroUnit}>
                      {resultBarStats.weekendFlexActive ? 'kcal (Seg–Sex)' : 'kcal'}
                    </span>
                  </div>

                  <div className={styles.macroSplitBar} aria-hidden="true">
                    <div
                      className={styles.macroSplitCarbs}
                      style={{ width: `${Math.max(12, resultBarStats.carbsPct)}%` }}
                    />
                    <div
                      className={styles.macroSplitFat}
                      style={{ width: `${Math.max(12, resultBarStats.fatPct)}%` }}
                    />
                    <div
                      className={styles.macroSplitProtein}
                      style={{ width: `${Math.max(12, resultBarStats.proteinPct)}%` }}
                    />
                  </div>

                  <div className={styles.resultMacrosGrid}>
                    <div className={styles.resultMacroCard}>
                      <div className={styles.resultMacroTop}>
                        <span className={`${styles.macroDot} ${styles.macroDotCarbs}`} aria-hidden="true" />
                        <span className={styles.resultMacroName}>Carboidratos</span>
                      </div>
                      <div className={styles.resultMacroValRow}>
                        <strong className={styles.resultMacroNum}>{resultBarStats.carbsG}</strong>
                        <span className={styles.resultMacroUnit}>g</span>
                      </div>
                    </div>

                    <div className={styles.resultMacroCard}>
                      <div className={styles.resultMacroTop}>
                        <span className={`${styles.macroDot} ${styles.macroDotFat}`} aria-hidden="true" />
                        <span className={styles.resultMacroName}>Gorduras</span>
                      </div>
                      <div className={styles.resultMacroValRow}>
                        <strong className={styles.resultMacroNum}>{resultBarStats.fatG}</strong>
                        <span className={styles.resultMacroUnit}>g</span>
                      </div>
                    </div>

                    <div className={styles.resultMacroCard}>
                      <div className={styles.resultMacroTop}>
                        <span className={`${styles.macroDot} ${styles.macroDotProtein}`} aria-hidden="true" />
                        <span className={styles.resultMacroName}>Proteínas</span>
                      </div>
                      <div className={styles.resultMacroValRow}>
                        <strong className={styles.resultMacroNum}>{resultBarStats.proteinG}</strong>
                        <span className={styles.resultMacroUnit}>g</span>
                      </div>
                    </div>
                  </div>

                  {resultBarStats.weekendFlexActive && (
                    <div className={styles.weekendFlexSummaryCard} role="note">
                      <div className={styles.weekendFlexTopRow}>
                        <span className={styles.weekendFlexBadge}>Fins de semana flexíveis</span>
                        <strong className={styles.weekendFlexValue}>
                          Sáb e Dom: {resultBarStats.flexDailyCalories.toLocaleString('pt-BR')} kcal
                        </strong>
                      </div>
                      <p className={styles.weekendFlexDesc}>
                        Sábado e domingo ativados nos Dias Flexíveis (+{resultBarStats.flexDeltaKcal} kcal/dia),
                        ajustando Seg–Sex em {resultBarStats.normalDeltaKcal} kcal para manter o saldo semanal.
                      </p>
                    </div>
                  )}

                  <p className={styles.resultFootnote}>
                    Calorias e macros calculados com base na sua idade, peso, atividade e objetivo.
                  </p>
                </div>
              </div>
            )}

            {currentStepId === 'waterResult' && (
              <div className={styles.resultStage}>
                <div className={styles.resultContent}>
                  <h1 className={styles.resultHeading}>
                    Beba cerca de {waterGlassCount} {waterGlassCount === 1 ? 'copo' : 'copos'} por
                    dia para manter a energia e o foco.
                  </h1>

                  <div className={styles.resultHeroValueRow}>
                    <strong className={styles.resultHeroNumber}>
                      {waterGoalMl.toLocaleString('pt-BR')}
                    </strong>
                    <span className={styles.resultHeroUnit}>ml</span>
                  </div>

                  <div
                    className={styles.waterGlassesGrid}
                    aria-label={`${waterGlassCount} copos diários equivalentes a ${waterGoalMl.toLocaleString('pt-BR')} ml`}
                  >
                    {Array.from({ length: Math.min(waterGlassCount, 16) }, (_, idx) => (
                      <div key={idx} className={styles.waterGlassItem}>
                        <WaterGlassIcon />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {currentStepId !== 'personalizing' && (
          <footer className={styles.footerActions}>
            {currentStepId === 'waterResult' ? (
              <Button
                type="button"
                className={styles.pillPrimaryBtn}
                disabled={saving}
                onClick={() => void handleFinish()}
              >
                <Check size={18} aria-hidden="true" />
                {saving ? 'Salvando...' : 'Ir para o Painel'}
              </Button>
            ) : (
              <Button
                type="button"
                className={styles.pillPrimaryBtn}
                disabled={saving}
                onClick={() => void handleNext()}
              >
                Continuar
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}
