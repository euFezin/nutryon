import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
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
import { isValidISODate } from '@/domain/tracker/dateUtils';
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

type CalculatorTab = 'recommended' | 'custom';

function scrollIntoViewSafely(element: HTMLElement | null) {
  if (!element || typeof element.scrollIntoView !== 'function') return;
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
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

  const [birthDate, setBirthDate] = useState(savedBirthDate ?? '');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [ageYears, setAgeYears] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [targetWeightKg, setTargetWeightKg] = useState('');
  const [weeklyTrainingDays, setWeeklyTrainingDays] = useState(DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL);
  const [flexDays, setFlexDays] = useState<number[]>(weeklyFlexDays);
  const [flexBonusKcal, setFlexBonusKcal] = useState<number>(
    weeklyFlexBonusKcal > 0 ? weeklyFlexBonusKcal : 300,
  );
  const [savingFlexOnly, setSavingFlexOnly] = useState(false);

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

  const [metrics, setMetrics] = useState<MetabolicMetrics | null>(null);
  const [scenarios, setScenarios] = useState<NutritionScenario[]>([]);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [waterGoalMl, setWaterGoalMl] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<CalculatorTab>('recommended');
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
      const [loadedProfile, savedPlan, goalInfo, prefs] = await Promise.all([
        service.getProfile(user!.id),
        service.getActivePlan(user!.id),
        exerciseService.getWeeklyDaysGoal(user!.id),
        repositories.preferences.getPreferences(),
      ]);

      if (!mounted) return;

      setWeeklyTrainingDays(goalInfo.days);

      const userBirthDate = prefs.uiPreferencesByUser?.[user!.id]?.birthDate ?? null;
      if (userBirthDate) {
        setBirthDate(userBirthDate);
      }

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
        setSex(loadedProfile.sex);
        const derivedAge = userBirthDate ? calculateAgeFromBirthDate(userBirthDate) : null;
        setAgeYears(String(derivedAge ?? loadedProfile.ageYears));
        setWeightKg(String(loadedProfile.weightKg));
        setHeightCm(String(loadedProfile.heightCm));
        setActivityLevel(loadedProfile.activityLevel);
        setGoal(loadedProfile.goal);
        setTargetWeightKg(
          loadedProfile.targetWeightKg ? String(loadedProfile.targetWeightKg) : '',
        );

        const computedMetrics = calculateMetabolicMetrics({
          sex: loadedProfile.sex,
          ageYears: derivedAge ?? loadedProfile.ageYears,
          weightKg: loadedProfile.weightKg,
          heightCm: loadedProfile.heightCm,
          activityLevel: loadedProfile.activityLevel,
        });
        const computedScenarios = generateNutritionScenarios({
          sex: loadedProfile.sex,
          weightKg: loadedProfile.weightKg,
          bmrKcal: computedMetrics.bmrKcal,
          tdeeKcal: computedMetrics.tdeeKcal,
          goal: loadedProfile.goal,
        });

        if (location.hash === '#recomendacoes') {
          pendingScrollRef.current = true;
        }
        setMetrics(computedMetrics);
        setScenarios(computedScenarios);
      }
    }

    void loadSaved();
    return () => {
      mounted = false;
    };
  }, [exerciseService, location.hash, repositories.preferences, service, user]);

  useEffect(() => {
    if (!pendingScrollRef.current || !metrics) return;
    pendingScrollRef.current = false;
    scrollIntoViewSafely(resultsRef.current);
  }, [metrics]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    setError(null);
    setStatusMessage(null);

    if (ageYears.trim() === '' || weightKg.trim() === '' || heightCm.trim() === '') {
      setError('Preencha sua idade, peso atual e altura para atualizar suas metas.');
      return;
    }

    setSubmitting(true);

    try {
      const parsedAge = Number(ageYears);
      const parsedWeight = Number(weightKg.replace(',', '.'));
      const parsedHeight = Number(heightCm.replace(',', '.'));
      const parsedTargetWeight =
        targetWeightKg.trim() !== '' ? Number(targetWeightKg.replace(',', '.')) : null;

      const result = await service.calculateAndSaveProfile(user.id, {
        sex,
        ageYears: parsedAge,
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        activityLevel,
        goal,
        targetWeightKg: parsedTargetWeight,
      });

      await exerciseService.setWeeklyDaysGoal(user.id, weeklyTrainingDays);

      await updateUiPreferences({
        birthDate: birthDate && isValidISODate(birthDate) ? birthDate : null,
        weeklyFlexDays: flexDays,
        weeklyFlexBonusKcal: flexDays.length > 0 ? flexBonusKcal : 0,
      });

      setMetrics(result.metrics);
      setScenarios(result.scenarios);

      const prefs = await repositories.preferences.getPreferences();
      const customWater = prefs.waterSuggestionByUser?.[user.id];
      setWaterGoalMl(
        typeof customWater === 'number' ? customWater : result.metrics.suggestedWaterMl,
      );

      // Opção recomendada: ativa/atualiza automaticamente a meta recomendada principal,
      // preservando plano customizado se o usuário já estiver usando um.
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
    setActiveTab('recommended');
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
          title="Perfil e Metas"
          subtitle="Ajuste seus dados, objetivo e rotina semanal para manter suas metas diárias sempre alinhadas."
          justifySubtitle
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

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className={styles.planSuccessBanner} role="status">
            <div className={styles.planSuccessText}>
              <strong>{statusMessage}</strong>
              <span>
                Suas metas já estão sincronizadas com o Painel, Refeições e Hábitos.
              </span>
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

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.formGrid2x2}>
            <BodyAndGoalFields
              flat
              birthDate={birthDate}
              onBirthDateChange={setBirthDate}
              ageYears={ageYears}
              onAgeYearsChange={setAgeYears}
              sex={sex}
              onSexChange={setSex}
              weightKg={weightKg}
              onWeightKgChange={setWeightKg}
              heightCm={heightCm}
              onHeightCmChange={setHeightCm}
              goal={goal}
              onGoalChange={setGoal}
              targetWeightKg={targetWeightKg}
              onTargetWeightKgChange={setTargetWeightKg}
            />

            <RoutineAndGoalsSection
              activityLevel={activityLevel}
              onActivityLevelChange={setActivityLevel}
              weeklyTrainingDays={weeklyTrainingDays}
              onWeeklyTrainingDaysChange={setWeeklyTrainingDays}
            />

            <section className={styles.flexCard} aria-labelledby="flex-days-heading">
              <div className={styles.flexHeader}>
                <div>
                  <h2 id="flex-days-heading" className={styles.flexTitle}>
                    Dias Flexíveis
                  </h2>
                  <p className={styles.flexSubtitle}>
                    Escolha até {MAX_WEEKLY_FLEX_DAYS} dias para comer mais; os outros dias se ajustam
                    mantendo a média semanal.
                  </p>
                </div>
              </div>

              <div className={styles.flexFieldGroup}>
                <div className={styles.flexFieldLabelRow}>
                  <span className={styles.flexFieldLabel}>Dias da semana</span>
                  <span className={styles.flexCounter}>
                    {flexDays.length}/{MAX_WEEKLY_FLEX_DAYS} selecionados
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
              </div>

              {flexDays.length > 0 ? (
                <>
                  <div className={styles.flexFieldGroup}>
                    <span className={styles.flexFieldLabel}>Bônus por dia flexível</span>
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
                          Ajustado automaticamente para respeitar o piso seguro de{' '}
                          {flexPreviewSchedule.safetyFloorKcal} kcal/dia.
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
              ) : (
                <p className={styles.flexEmptyHint}>
                  Nenhum dia flexível selecionado: sua meta diária permanece uniforme nos 7 dias da
                  semana.
                </p>
              )}
            </section>
          </div>

          <div className={styles.formActions}>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Atualizando...' : 'Atualizar metas'}
            </Button>
          </div>
        </form>

        {metrics && (
          <div ref={resultsRef} id="recomendacoes" className={styles.resultsSection}>
            <div className={styles.tabBar} role="tablist" aria-label="Modo de metas nutricionais">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'recommended'}
                className={`${styles.tabButton} ${
                  activeTab === 'recommended' ? styles.tabButtonActive : ''
                }`}
                onClick={() => setActiveTab('recommended')}
              >
                Ritmos sugeridos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'custom'}
                className={`${styles.tabButton} ${
                  activeTab === 'custom' ? styles.tabButtonActive : ''
                }`}
                onClick={() => setActiveTab('custom')}
              >
                Personalizar metas
                {activePlan?.isCustom && <Badge variant="brand">Ativo</Badge>}
              </button>
            </div>

            {activeTab === 'custom' ? (
              <CustomMacrosSection
                sex={sex}
                weightKg={Number(weightKg.replace(',', '.')) || 70}
                goal={goal}
                metrics={metrics}
                recommendedScenario={scenarios[0] ?? null}
                activePlan={activePlan}
                saving={activatingKey === 'custom_macros'}
                onActivateCustom={handleActivateCustom}
                onRestoreRecommended={handleRestoreRecommended}
              />
            ) : (
              <section aria-labelledby="recommendations-heading">
                <div className={styles.sectionHeading}>
                  <h2 id="recommendations-heading" className={styles.sectionTitle}>
                    Opções para {GOAL_LABELS[goal].label}
                  </h2>
                  {activePlan && (
                    <span className={styles.sectionMeta}>
                      Em uso: <strong>{activePlan.name}</strong> ({activePlan.targetCalories} kcal)
                    </span>
                  )}
                </div>

                <div className={styles.scenariosGrid}>
                  {scenarios.map((scenario, idx) => {
                    const isCurrentActive =
                      activePlan?.strategyKey === scenario.strategyKey &&
                      activePlan?.targetCalories === scenario.targetCalories;
                    const isSuggestedStarter = scenarios.length > 1 && idx === 0 && !isCurrentActive;

                    return (
                      <Card
                        key={scenario.strategyKey}
                        className={`${styles.scenarioCard} ${isCurrentActive ? styles.scenarioActive : ''}`}
                      >
                        <div className={styles.scenarioTop}>
                          <div>
                            <h3 className={styles.scenarioTitle}>{scenario.name}</h3>
                            <p className={styles.scenarioSummary}>{scenario.summary}</p>
                          </div>
                          <div className={styles.scenarioBadges}>
                            {isSuggestedStarter && <Badge variant="brand">Equilibrado</Badge>}
                            {isCurrentActive && <Badge variant="brand">Em uso</Badge>}
                          </div>
                        </div>

                        <div className={styles.calorieBox}>
                          <span className={styles.calorieNumber}>{scenario.targetCalories}</span>
                          <span className={styles.calorieSub}>kcal / dia</span>
                        </div>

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

                        <p className={styles.explanation}>{scenario.explanation}</p>

                        <div className={styles.scenarioFooter}>
                          <Button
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
              </section>
            )}

            <MetabolicDetailsAccordion metrics={metrics} />
          </div>
        )}
      </div>
    </div>
  );
}
