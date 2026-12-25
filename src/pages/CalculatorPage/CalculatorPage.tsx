import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ExerciseService } from '@/application/ExerciseService';
import {
  NutritionValidationError,
  ProfileNutritionService,
} from '@/application/ProfileNutritionService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import {
  BodyAndGoalFields,
  GoalsSummaryCard,
  MetabolicDetailsAccordion,
  RoutineAndGoalsSection,
} from '@/components/profile-goals';
import { Badge, Button, Card, ProgressBar } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import { DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL } from '@/domain/exercises/exerciseCalculator';
import {
  calculateAgeFromBirthDate,
  calculateMetabolicMetrics,
  type MetabolicMetrics,
} from '@/domain/metabolic/calculator';
import type { CustomMacroPlanInput } from '@/domain/metabolic/customMacros';
import {
  generateNutritionScenarios,
  GOAL_LABELS,
  type NutritionScenario,
} from '@/domain/metabolic/recommendations';
import {
  calculateWeeklyCalorieSchedule,
  WEEKDAY_LABELS,
  WEEKLY_FLEX_BONUS_PRESETS,
} from '@/domain/metabolic/weeklyCalorieBank';
import {
  MAX_WEEKLY_FLEX_DAYS,
  type ActivityLevel,
  type BiologicalSex,
  type GoalType,
  type NutritionPlan,
} from '@/domain/types';
import { notifySetupUpdated } from '@/hooks/useSetupStatus';
import { CustomMacrosSection } from './CustomMacrosSection';
import styles from './CalculatorPage.module.css';

type SectionTab = 'plan' | 'routine';
type PaceModeTab = 'recommended' | 'custom';

function scrollIntoViewSafely(element: HTMLElement | null) {
  if (!element || typeof element.scrollIntoView !== 'function') return;
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
}

function buildCompactScenarioLine(scenario: NutritionScenario, tdeeKcal: number): string {
  const tdeeFormatted = tdeeKcal.toLocaleString('pt-BR');
  if (scenario.deltaPercent === 0) {
    return `Manutenção • Gasto total: ${tdeeFormatted} kcal`;
  }
  if (scenario.deltaPercent < 0) {
    return `Déficit de ${Math.abs(scenario.deltaPercent)}% • Gasto total: ${tdeeFormatted} kcal`;
  }
  return `Superávit de ${scenario.deltaPercent}% • Gasto total: ${tdeeFormatted} kcal`;
}

function formatFlexSelectionTag(flexDays: readonly number[]): string {
  if (flexDays.length === 0) return 'Meta uniforme';
  const labels = flexDays
    .map((idx) => WEEKDAY_LABELS.find((d) => d.dayIndex === idx)?.short)
    .filter((item): item is string => Boolean(item));
  const joined =
    labels.length <= 1
      ? (labels[0] ?? '')
      : `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
  return `${joined} +kcal • demais ajustados`;
}

export function CalculatorPage() {
  const { user } = useAuth();
  const {
    birthDate: savedBirthDate,
    weeklyFlexDays,
    weeklyFlexBonusKcal,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const location = useLocation();
  const navigate = useNavigate();

  const service = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );
  const exerciseService = useMemo(
    () =>
      new ExerciseService({
        exerciseEntries: repositories.exerciseEntries,
        customExercises: repositories.customExercises,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [repositories],
  );

  const [sectionTab, setSectionTab] = useState<SectionTab>('plan');
  const [paceTab, setPaceTab] = useState<PaceModeTab>('recommended');

  const [hasBodyProfile, setHasBodyProfile] = useState<boolean>(true);
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [ageYears, setAgeYears] = useState<number | null>(null);
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [heightCm, setHeightCm] = useState<number | null>(null);

  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [targetWeightKg, setTargetWeightKg] = useState('');
  const [weeklyTrainingDays, setWeeklyTrainingDays] = useState(DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL);
  const [flexDays, setFlexDays] = useState<number[]>(weeklyFlexDays);
  const [flexBonusKcal, setFlexBonusKcal] = useState<number>(
    weeklyFlexBonusKcal > 0 ? weeklyFlexBonusKcal : 300,
  );
  const [savingFlexOnly, setSavingFlexOnly] = useState(false);

  const [savedSnapshot, setSavedSnapshot] = useState({
    goal: 'maintenance' as GoalType,
    targetWeightKg: '',
    activityLevel: 'moderate' as ActivityLevel,
    weeklyTrainingDays: DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL,
    flexKey: weeklyFlexDays.join(','),
    flexBonusKcal: weeklyFlexBonusKcal > 0 ? weeklyFlexBonusKcal : 300,
  });

  const weeklyFlexKey = weeklyFlexDays.join(',');
  const [prevSavedFlex, setPrevSavedFlex] = useState({
    weeklyFlexKey,
    weeklyFlexBonusKcal,
  });
  if (
    prevSavedFlex.weeklyFlexKey !== weeklyFlexKey ||
    prevSavedFlex.weeklyFlexBonusKcal !== weeklyFlexBonusKcal
  ) {
    setPrevSavedFlex({ weeklyFlexKey, weeklyFlexBonusKcal });
    setFlexDays(weeklyFlexDays);
    if (weeklyFlexBonusKcal > 0) {
      setFlexBonusKcal(weeklyFlexBonusKcal);
    }
  }

  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [waterGoalMl, setWaterGoalMl] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activatingKey, setActivatingKey] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function loadSaved() {
      const [loadedProfile, savedPlan, goalInfo, prefs, weightEntries] = await Promise.all([
        service.getProfile(user!.id),
        service.getActivePlan(user!.id),
        exerciseService.getWeeklyDaysGoal(user!.id),
        repositories.preferences.getPreferences(),
        repositories.weightEntries.listByUser(user!.id),
      ]);

      if (!mounted) return;

      setWeeklyTrainingDays(goalInfo.days);

      const userBirthDate = prefs.uiPreferencesByUser?.[user!.id]?.birthDate ?? savedBirthDate ?? null;
      const derivedAge = userBirthDate ? calculateAgeFromBirthDate(userBirthDate) : null;
      const latestRecordedWeight = weightEntries.length > 0 ? weightEntries[0].weightKg : null;

      if (savedPlan) {
        setActivePlan(savedPlan);
      }

      const customWater = prefs.waterSuggestionByUser?.[user!.id];
      if (typeof customWater === 'number') {
        setWaterGoalMl(customWater);
      } else if (loadedProfile?.waterGoalMl) {
        setWaterGoalMl(loadedProfile.waterGoalMl);
      }

      if (loadedProfile) {
        const resolvedAge = derivedAge ?? loadedProfile.ageYears;
        const resolvedWeight = latestRecordedWeight ?? loadedProfile.weightKg;
        const targetStr = loadedProfile.targetWeightKg ? String(loadedProfile.targetWeightKg) : '';

        setHasBodyProfile(true);
        setSex(loadedProfile.sex);
        setAgeYears(resolvedAge);
        setWeightKg(resolvedWeight);
        setHeightCm(loadedProfile.heightCm);
        setActivityLevel(loadedProfile.activityLevel);
        setGoal(loadedProfile.goal);
        setTargetWeightKg(targetStr);

        setSavedSnapshot({
          goal: loadedProfile.goal,
          targetWeightKg: targetStr,
          activityLevel: loadedProfile.activityLevel,
          weeklyTrainingDays: goalInfo.days,
          flexKey: (prefs.uiPreferencesByUser?.[user!.id]?.weeklyFlexDays ?? []).join(','),
          flexBonusKcal:
            (prefs.uiPreferencesByUser?.[user!.id]?.weeklyFlexBonusKcal ?? 0) > 0
              ? (prefs.uiPreferencesByUser?.[user!.id]?.weeklyFlexBonusKcal ?? 300)
              : 300,
        });

        if (location.hash === '#recomendacoes') {
          pendingScrollRef.current = true;
        }
      } else {
        setHasBodyProfile(false);
        if (derivedAge !== null) setAgeYears(derivedAge);
        if (latestRecordedWeight !== null) setWeightKg(latestRecordedWeight);
      }
    }

    void loadSaved();
    return () => {
      mounted = false;
    };
  }, [exerciseService, location.hash, repositories.preferences, repositories.weightEntries, savedBirthDate, service, user]);

  const metrics = useMemo<MetabolicMetrics | null>(() => {
    if (!hasBodyProfile || ageYears === null || weightKg === null || heightCm === null) {
      return null;
    }
    return calculateMetabolicMetrics({
      sex,
      ageYears,
      weightKg,
      heightCm,
      activityLevel,
    });
  }, [activityLevel, ageYears, hasBodyProfile, heightCm, sex, weightKg]);

  const scenarios = useMemo<NutritionScenario[]>(() => {
    if (!metrics || weightKg === null) return [];
    return generateNutritionScenarios({
      sex,
      weightKg,
      bmrKcal: metrics.bmrKcal,
      tdeeKcal: metrics.tdeeKcal,
      goal,
    });
  }, [goal, metrics, sex, weightKg]);

  useEffect(() => {
    if (!pendingScrollRef.current || !metrics) return;
    pendingScrollRef.current = false;
    scrollIntoViewSafely(resultsRef.current);
  }, [metrics]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      goal !== savedSnapshot.goal ||
      targetWeightKg !== savedSnapshot.targetWeightKg ||
      activityLevel !== savedSnapshot.activityLevel ||
      weeklyTrainingDays !== savedSnapshot.weeklyTrainingDays ||
      flexDays.join(',') !== savedSnapshot.flexKey ||
      (flexDays.length > 0 && flexBonusKcal !== savedSnapshot.flexBonusKcal)
    );
  }, [activityLevel, flexBonusKcal, flexDays, goal, savedSnapshot, targetWeightKg, weeklyTrainingDays]);

  async function saveGoals() {
    if (!user) return;

    setError(null);
    setStatusMessage(null);

    if (!hasBodyProfile || ageYears === null || weightKg === null || heightCm === null) {
      setError('Complete seus dados corporais em Editar Perfil antes de atualizar suas metas.');
      return;
    }

    setSubmitting(true);

    try {
      const parsedTargetWeight =
        targetWeightKg.trim() !== '' ? Number(targetWeightKg.replace(',', '.')) : null;

      const result = await service.calculateAndSaveProfile(user.id, {
        sex,
        ageYears,
        weightKg,
        heightCm,
        activityLevel,
        goal,
        targetWeightKg: parsedTargetWeight,
      });

      await exerciseService.setWeeklyDaysGoal(user.id, weeklyTrainingDays);

      await updateUiPreferences({
        weeklyFlexDays: flexDays,
        weeklyFlexBonusKcal: flexDays.length > 0 ? flexBonusKcal : 0,
      });

      const prefs = await repositories.preferences.getPreferences();
      const customWater = prefs.waterSuggestionByUser?.[user.id];
      setWaterGoalMl(
        typeof customWater === 'number' ? customWater : result.metrics.suggestedWaterMl,
      );

      let activatedPlan = activePlan;
      if (!activePlan?.isCustom && result.scenarios[0]) {
        const matchingScenario =
          result.scenarios.find((s) => s.strategyKey === activePlan?.strategyKey) ??
          result.scenarios[0];
        activatedPlan = await service.activateScenario(
          user.id,
          result.metrics,
          matchingScenario,
        );
        setActivePlan(activatedPlan);
      }

      setSavedSnapshot({
        goal,
        targetWeightKg,
        activityLevel,
        weeklyTrainingDays,
        flexKey: flexDays.join(','),
        flexBonusKcal,
      });

      const summaryFeedback = activatedPlan
        ? `Metas atualizadas! Meta diária ativa: ${activatedPlan.targetCalories} kcal (${activatedPlan.name}).`
        : 'Dados atualizados com sucesso!';
      setStatusMessage(summaryFeedback);
      notifySetupUpdated();
    } catch (err) {
      if (err instanceof NutritionValidationError) {
        setError(err.message);
      } else {
        setError('Não foi possível atualizar suas metas. Revise os valores informados.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleActivate(scenario: NutritionScenario) {
    if (!user || !metrics) return;
    setError(null);
    setStatusMessage(null);
    setActivatingKey(scenario.strategyKey);

    try {
      const saved = await service.activateScenario(user.id, metrics, scenario);
      setActivePlan(saved);
      setStatusMessage(
        `Plano "${saved.name}" ativado com meta diária de ${saved.targetCalories} kcal.`,
      );
      notifySetupUpdated();
    } catch {
      setError('Não foi possível salvar o plano selecionado.');
    } finally {
      setActivatingKey(null);
    }
  }

  async function handleActivateCustom(input: CustomMacroPlanInput) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    setActivatingKey('custom_macros');

    try {
      const saved = await service.activateCustomPlan(user.id, input);
      setActivePlan(saved);
      setStatusMessage(
        `Meta personalizada "${saved.name}" ativada: ${saved.targetCalories} kcal (P ${saved.proteinG}g · C ${saved.carbsG}g · G ${saved.fatG}g).`,
      );
      notifySetupUpdated();
    } catch (err) {
      if (err instanceof NutritionValidationError) {
        setError(err.message);
      } else {
        setError('Não foi possível salvar a meta personalizada.');
      }
    } finally {
      setActivatingKey(null);
    }
  }

  async function handleRestoreRecommended() {
    const primaryScenario = scenarios[0];
    if (!primaryScenario) return;
    await handleActivate(primaryScenario);
    setPaceTab('recommended');
  }

  function handleToggleFlexDay(dayIndex: number) {
    setFlexDays((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.filter((d) => d !== dayIndex);
      }
      if (prev.length >= MAX_WEEKLY_FLEX_DAYS) {
        return prev;
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  }

  async function handleSaveFlexBankOnly() {
    if (!user || savingFlexOnly) return;
    setSavingFlexOnly(true);
    try {
      await updateUiPreferences({
        weeklyFlexDays: flexDays,
        weeklyFlexBonusKcal: flexDays.length > 0 ? flexBonusKcal : 0,
      });
      setSavedSnapshot((prev) => ({
        ...prev,
        flexKey: flexDays.join(','),
        flexBonusKcal,
      }));
      setStatusMessage(
        flexDays.length > 0
          ? `Banco semanal salvo (${flexDays.length} ${flexDays.length === 1 ? 'dia flexível' : 'dias flexíveis'}).`
          : 'Banco semanal desativado (meta uniforme nos 7 dias).',
      );
    } finally {
      setSavingFlexOnly(false);
    }
  }

  const flexPreviewSchedule = useMemo(() => {
    const referencePlan = activePlan ?? scenarios[0];
    if (!referencePlan) return null;
    return calculateWeeklyCalorieSchedule(
      referencePlan,
      sex,
      flexDays,
      flexDays.length > 0 ? flexBonusKcal : 0,
    );
  }, [activePlan, flexBonusKcal, flexDays, scenarios, sex]);

  const displaySummary = useMemo(() => {
    if (activePlan) {
      return {
        eyebrow: `Meta diária ativa · ${activePlan.name}`,
        targetCalories: activePlan.targetCalories,
        proteinG: activePlan.proteinG,
        carbsG: activePlan.carbsG,
        fatG: activePlan.fatG,
        waterMl: waterGoalMl ?? metrics?.suggestedWaterMl ?? 2000,
      };
    }
    if (scenarios[0] && metrics) {
      return {
        eyebrow: 'Estimativa sugerida',
        targetCalories: scenarios[0].targetCalories,
        proteinG: scenarios[0].proteinG,
        carbsG: scenarios[0].carbsG,
        fatG: scenarios[0].fatG,
        waterMl: waterGoalMl ?? metrics.suggestedWaterMl,
      };
    }
    return null;
  }, [activePlan, metrics, scenarios, waterGoalMl]);

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Metas"
          hideStatusPill
          onExit={() => {
            if (location.key !== 'default') {
              navigate(-1);
            } else {
              navigate('/perfil');
            }
          }}
          exitLabel="Fechar metas"
        />

        {displaySummary && (
          <GoalsSummaryCard
            eyebrow={displaySummary.eyebrow}
            targetCalories={displaySummary.targetCalories}
            proteinG={displaySummary.proteinG}
            carbsG={displaySummary.carbsG}
            fatG={displaySummary.fatG}
            waterMl={displaySummary.waterMl}
          />
        )}

        {!hasBodyProfile && (
          <div className={styles.missingProfileCard} role="note">
            <div className={styles.missingProfileText}>
              <strong>Dados corporais pendentes</strong>
              <span>Defina sexo biológico e altura em Editar Perfil para calcular suas metas.</span>
            </div>
            <Link to="/perfil/editar" className={buttonClassName({ size: 'sm' })}>
              Atualizar dados corporais →
            </Link>
          </div>
        )}

        {error && (
          <div className={styles.alertError} role="alert">
            <span>{error}</span>
            {!hasBodyProfile && (
              <Link to="/perfil/editar" className={styles.alertInlineLink}>
                Atualizar dados corporais →
              </Link>
            )}
          </div>
        )}

        {statusMessage && (
          <div className={styles.planSuccessBanner} role="status">
            <div className={styles.planSuccessText}>
              <strong>{statusMessage}</strong>
              <span>Suas metas já estão sincronizadas com o Painel, Refeições e Hábitos.</span>
            </div>
            <div className={styles.planSuccessActions}>
              <Link to="/rastreador" className={buttonClassName({ size: 'sm' })}>
                Ir para Refeições
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link
                to="/dashboard"
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
              >
                Ir para o Painel
              </Link>
            </div>
          </div>
        )}

        <div className={styles.topSegmentedBar} role="tablist" aria-label="Seções de Perfil e Metas">
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'plan'}
            className={`${styles.segmentedTabBtn} ${
              sectionTab === 'plan' ? styles.segmentedTabBtnActive : ''
            }`}
            onClick={() => setSectionTab('plan')}
          >
            Plano
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'routine'}
            className={`${styles.segmentedTabBtn} ${
              sectionTab === 'routine' ? styles.segmentedTabBtnActive : ''
            }`}
            onClick={() => setSectionTab('routine')}
          >
            Rotina
          </button>
        </div>

        <div className={styles.form}>
          {sectionTab === 'plan' ? (
            <div className={styles.tabContentStack}>
              <BodyAndGoalFields
                goal={goal}
                onGoalChange={setGoal}
                targetWeightKg={targetWeightKg}
                onTargetWeightKgChange={setTargetWeightKg}
              />

              {metrics && (
                <div ref={resultsRef} id="recomendacoes" className={styles.resultsSection}>
                  <section className={styles.paceBlockCard} aria-label="Ritmo nutricional">
                    <div className={styles.paceHeaderRow}>
                      <h2 className={styles.flexTitle}>Ritmo</h2>
                      <div className={styles.compactTabBar} role="tablist" aria-label="Modo do ritmo">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={paceTab === 'recommended'}
                          className={`${styles.compactTabBtn} ${
                            paceTab === 'recommended' ? styles.compactTabBtnActive : ''
                          }`}
                          onClick={() => setPaceTab('recommended')}
                        >
                          Sugeridos
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={paceTab === 'custom'}
                          className={`${styles.compactTabBtn} ${
                            paceTab === 'custom' ? styles.compactTabBtnActive : ''
                          }`}
                          onClick={() => setPaceTab('custom')}
                        >
                          Personalizar
                          {activePlan?.isCustom && <Badge variant="brand">Ativo</Badge>}
                        </button>
                      </div>
                    </div>

                    {paceTab === 'custom' ? (
                      <CustomMacrosSection
                        sex={sex}
                        weightKg={weightKg ?? 70}
                        goal={goal}
                        metrics={metrics}
                        recommendedScenario={scenarios[0] ?? null}
                        activePlan={activePlan}
                        saving={activatingKey === 'custom_macros'}
                        onActivateCustom={handleActivateCustom}
                        onRestoreRecommended={handleRestoreRecommended}
                      />
                    ) : (
                      <div className={styles.scenariosGrid} aria-label={`Opções para ${GOAL_LABELS[goal].label}`}>
                        {scenarios.map((scenario, idx) => {
                          const isCurrentActive =
                            activePlan?.strategyKey === scenario.strategyKey &&
                            activePlan?.targetCalories === scenario.targetCalories;
                          const isSuggestedStarter =
                            scenarios.length > 1 && idx === 0 && !isCurrentActive;

                          return (
                            <Card
                              key={scenario.strategyKey}
                              className={`${styles.scenarioCard} ${
                                isCurrentActive ? styles.scenarioActive : ''
                              }`}
                            >
                              <div className={styles.scenarioTop}>
                                <h3 className={styles.scenarioTitle}>{scenario.name}</h3>
                                <div className={styles.scenarioBadges}>
                                  {isSuggestedStarter && <Badge variant="brand">Equilibrado</Badge>}
                                  {isCurrentActive && <Badge variant="brand">Em uso</Badge>}
                                </div>
                              </div>

                              <div className={styles.calorieBox}>
                                <span className={styles.calorieNumber}>
                                  {scenario.targetCalories.toLocaleString('pt-BR')}
                                </span>
                                <span className={styles.calorieSub}>kcal / dia</span>
                              </div>

                              <p className={styles.compactScenarioLine}>
                                {buildCompactScenarioLine(scenario, metrics.tdeeKcal)}
                              </p>

                              <div className={styles.macroList}>
                                <div className={styles.macroRow}>
                                  <div className={styles.macroHeader}>
                                    <span className={styles.macroName}>Proteínas</span>
                                    <span className={styles.macroVal}>
                                      {scenario.proteinG}g ({scenario.proteinPct}%)
                                    </span>
                                  </div>
                                  <ProgressBar
                                    value={scenario.proteinPct}
                                    max={100}
                                    tone="protein"
                                    label={`Proteínas em ${scenario.name}`}
                                  />
                                </div>

                                <div className={styles.macroRow}>
                                  <div className={styles.macroHeader}>
                                    <span className={styles.macroName}>Carboidratos</span>
                                    <span className={styles.macroVal}>
                                      {scenario.carbsG}g ({scenario.carbsPct}%)
                                    </span>
                                  </div>
                                  <ProgressBar
                                    value={scenario.carbsPct}
                                    max={100}
                                    tone="carbs"
                                    label={`Carboidratos em ${scenario.name}`}
                                  />
                                </div>

                                <div className={styles.macroRow}>
                                  <div className={styles.macroHeader}>
                                    <span className={styles.macroName}>Gorduras</span>
                                    <span className={styles.macroVal}>
                                      {scenario.fatG}g ({scenario.fatPct}%)
                                    </span>
                                  </div>
                                  <ProgressBar
                                    value={scenario.fatPct}
                                    max={100}
                                    tone="fat"
                                    label={`Gorduras em ${scenario.name}`}
                                  />
                                </div>
                              </div>

                              <div className={styles.scenarioFooter}>
                                <Button
                                  type="button"
                                  fullWidth
                                  variant={isCurrentActive ? 'secondary' : 'primary'}
                                  disabled={activatingKey === scenario.strategyKey}
                                  onClick={() => handleActivate(scenario)}
                                >
                                  {activatingKey === scenario.strategyKey
                                    ? 'Ativando...'
                                    : isCurrentActive
                                      ? 'Meta em uso'
                                      : 'Escolher este ritmo'}
                                </Button>
                              </div>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}

              <section className={styles.flexCard} aria-labelledby="flex-days-heading">
                <div className={styles.flexFieldLabelRow}>
                  <h2 id="flex-days-heading" className={styles.flexTitle}>
                    Dias Flexíveis
                  </h2>
                  <span className={styles.flexCounter}>
                    {flexDays.length}/{MAX_WEEKLY_FLEX_DAYS}
                  </span>
                </div>

                <div className={styles.flexDaysRow} role="group" aria-label="Selecionar dias flexíveis">
                  {WEEKDAY_LABELS.map((day) => {
                    const selected = flexDays.includes(day.dayIndex);
                    const disabled = !selected && flexDays.length >= MAX_WEEKLY_FLEX_DAYS;
                    return (
                      <button
                        key={day.dayIndex}
                        type="button"
                        aria-pressed={selected}
                        aria-label={day.label}
                        disabled={disabled}
                        className={`${styles.flexDayChip} ${
                          selected ? styles.flexDayChipActive : ''
                        }`}
                        onClick={() => handleToggleFlexDay(day.dayIndex)}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>

                <span className={styles.flexDynamicStatus}>
                  {formatFlexSelectionTag(flexDays)}
                </span>

                {flexDays.length > 0 && (
                  <>
                    <div className={styles.flexBonusRow} role="group" aria-label="Bônus calórico">
                      {WEEKLY_FLEX_BONUS_PRESETS.map((preset) => {
                        const active = flexBonusKcal === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={active}
                            className={`${styles.flexBonusPill} ${
                              active ? styles.flexBonusPillActive : ''
                            }`}
                            onClick={() => setFlexBonusKcal(preset)}
                          >
                            +{preset} kcal
                          </button>
                        );
                      })}
                    </div>

                    {flexPreviewSchedule && (
                      <div className={styles.flexPreviewBox}>
                        <div className={styles.flexPreviewLine}>
                          <span>Dias flexíveis ({flexDays.length}d)</span>
                          <strong>{flexPreviewSchedule.flexDailyCalories} kcal/dia</strong>
                        </div>
                        <div className={styles.flexPreviewLine}>
                          <span>Demais dias ({7 - flexDays.length}d)</span>
                          <strong>{flexPreviewSchedule.normalDailyCalories} kcal/dia</strong>
                        </div>
                        {flexPreviewSchedule.clampedBySafetyFloor && (
                          <p className={styles.flexSafetyHint}>
                            Piso seguro de {flexPreviewSchedule.safetyFloorKcal} kcal/dia aplicado.
                          </p>
                        )}
                      </div>
                    )}

                    {activePlan && (
                      <div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={savingFlexOnly}
                          onClick={() => void handleSaveFlexBankOnly()}
                        >
                          {savingFlexOnly ? 'Salvando...' : 'Aplicar dias flexíveis'}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </section>

              {metrics && <MetabolicDetailsAccordion metrics={metrics} />}
            </div>
          ) : (
            <div className={styles.tabContentStack}>
              <RoutineAndGoalsSection
                activityLevel={activityLevel}
                onActivityLevelChange={setActivityLevel}
                weeklyTrainingDays={weeklyTrainingDays}
                onWeeklyTrainingDaysChange={setWeeklyTrainingDays}
              />
            </div>
          )}

          <div className={styles.bodyDataFooterLinkWrap}>
            <Link to="/perfil/editar" className={styles.bodyDataFooterLink}>
              Atualizar dados corporais →
            </Link>
          </div>

          <div className={styles.stickySubmitDock}>
            <Button
              type="button"
              className={`${styles.savePillCta} ${
                hasUnsavedChanges ? styles.savePillCtaDirty : ''
              }`}
              disabled={submitting}
              onClick={() => void saveGoals()}
            >
              {submitting ? 'Atualizando...' : 'Atualizar metas'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
