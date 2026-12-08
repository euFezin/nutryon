import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  NutritionValidationError,
  ProfileNutritionService,
} from '@/application/ProfileNutritionService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Button, Card, Input, ProgressBar, Select } from '@/components/ui';
import {
  ACTIVITY_LABELS,
  calculateMetabolicMetrics,
  type MetabolicMetrics,
} from '@/domain/metabolic/calculator';
import type { CustomMacroPlanInput } from '@/domain/metabolic/customMacros';
import {
  generateNutritionScenarios,
  GOAL_LABELS,
  type NutritionScenario,
} from '@/domain/metabolic/recommendations';
import type { ActivityLevel, BiologicalSex, GoalType, NutritionPlan } from '@/domain/types';
import { CustomMacrosSection } from './CustomMacrosSection';
import styles from './CalculatorPage.module.css';

type CalculatorTab = 'recommended' | 'custom';

const SEX_OPTIONS = [
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Feminino' },
];

const ACTIVITY_OPTIONS = (Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((key) => ({
  value: key,
  label: `${ACTIVITY_LABELS[key].label} (${ACTIVITY_LABELS[key].factor}×)`,
}));

const GOAL_OPTIONS = (Object.keys(GOAL_LABELS) as GoalType[]).map((key) => ({
  value: key,
  label: GOAL_LABELS[key].label,
}));

export function CalculatorPage() {
  const { user } = useAuth();
  const repositories = useRepositories();
  const service = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const [sex, setSex] = useState<BiologicalSex>('male');
  const [ageYears, setAgeYears] = useState('25');
  const [weightKg, setWeightKg] = useState('75');
  const [heightCm, setHeightCm] = useState('175');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [targetWeightKg, setTargetWeightKg] = useState('');

  const [metrics, setMetrics] = useState<MetabolicMetrics | null>(null);
  const [scenarios, setScenarios] = useState<NutritionScenario[]>([]);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [activeTab, setActiveTab] = useState<CalculatorTab>('recommended');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusPlacement, setStatusPlacement] = useState<'form' | 'plan'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [activatingKey, setActivatingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function loadSaved() {
      const [savedProfile, savedPlan] = await Promise.all([
        service.getProfile(user!.id),
        service.getActivePlan(user!.id),
      ]);

      if (!mounted) return;

      if (savedPlan) {
        setActivePlan(savedPlan);
      }

      if (savedProfile) {
        setSex(savedProfile.sex);
        setAgeYears(String(savedProfile.ageYears));
        setWeightKg(String(savedProfile.weightKg));
        setHeightCm(String(savedProfile.heightCm));
        setActivityLevel(savedProfile.activityLevel);
        setGoal(savedProfile.goal);
        setTargetWeightKg(savedProfile.targetWeightKg ? String(savedProfile.targetWeightKg) : '');

        const computedMetrics = calculateMetabolicMetrics({
          sex: savedProfile.sex,
          ageYears: savedProfile.ageYears,
          weightKg: savedProfile.weightKg,
          heightCm: savedProfile.heightCm,
          activityLevel: savedProfile.activityLevel,
        });
        const computedScenarios = generateNutritionScenarios({
          sex: savedProfile.sex,
          weightKg: savedProfile.weightKg,
          bmrKcal: computedMetrics.bmrKcal,
          tdeeKcal: computedMetrics.tdeeKcal,
          goal: savedProfile.goal,
        });

        setMetrics(computedMetrics);
        setScenarios(computedScenarios);
      }
    }

    void loadSaved();
    return () => {
      mounted = false;
    };
  }, [service, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    setError(null);
    setStatusMessage(null);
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

      setMetrics(result.metrics);
      setScenarios(result.scenarios);
      setStatusPlacement('form');
      setStatusMessage('Cálculo atualizado e perfil salvo. Escolha abaixo a recomendação para ativar.');
    } catch (err) {
      if (err instanceof NutritionValidationError) {
        setError(err.message);
      } else {
        setError('Não foi possível concluir o cálculo. Revise os valores informados.');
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
      setStatusPlacement('plan');
      setStatusMessage(`Plano "${saved.name}" ativado com meta diária de ${saved.targetCalories} kcal.`);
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
      setStatusPlacement('plan');
      setStatusMessage(
        `Meta personalizada "${saved.name}" ativada: ${saved.targetCalories} kcal (P ${saved.proteinG}g · C ${saved.carbsG}g · G ${saved.fatG}g).`,
      );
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

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Cálculo por Regras · Mifflin-St Jeor</Badge>
          </div>
          <h1 className={styles.title}>Calculadora Metabólica e Recomendações</h1>
          <p className={styles.subtitle}>
            Estime sua Taxa Metabólica Basal (TMB), Gasto Energético Total Diário (TDEE) e defina
            metas transparentes de calorias e macronutrientes conforme seu objetivo.
          </p>
        </header>

        <Card>
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {error && (
              <div className={styles.alertError} role="alert">
                {error}
              </div>
            )}
            {statusMessage && statusPlacement === 'form' && (
              <div className={styles.alertSuccess} role="status">
                {statusMessage}
              </div>
            )}

            <div className={styles.formGridPrimary}>
              <Select
                label="Sexo biológico"
                value={sex}
                onChange={(e) => setSex(e.target.value as BiologicalSex)}
                options={SEX_OPTIONS}
              />

              <Input
                label="Idade"
                type="number"
                min={14}
                max={100}
                unit="anos"
                value={ageYears}
                onChange={(e) => setAgeYears(e.target.value)}
                required
              />

              <Input
                label="Peso atual"
                type="number"
                step="0.1"
                min={30}
                max={300}
                unit="kg"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
              />

              <Input
                label="Altura"
                type="number"
                step="0.5"
                min={100}
                max={250}
                unit="cm"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGridGoal}>
              <Select
                label="Nível de atividade física"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                options={ACTIVITY_OPTIONS}
                hint={ACTIVITY_LABELS[activityLevel].description}
              />

              <Select
                label="Objetivo principal"
                value={goal}
                onChange={(e) => setGoal(e.target.value as GoalType)}
                options={GOAL_OPTIONS}
              />

              <Input
                label="Peso alvo (opcional)"
                type="number"
                step="0.1"
                min={30}
                max={300}
                unit="kg"
                placeholder="Ex.: 72"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
              />
            </div>

            <div className={styles.formActions}>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Calculando...' : 'Calcular metas nutricionais'}
              </Button>
            </div>
          </form>
        </Card>

        {metrics && (
          <>
            <section aria-label="Resumo metabólico">
              <div className={styles.metricsRow}>
                <Card compact>
                  <span className={styles.metricLabel}>Taxa Metabólica Basal (TMB)</span>
                  <span className={styles.metricValue}>{metrics.bmrKcal} kcal</span>
                  <span className={styles.metricHint}>Gasto energético em repouso (Mifflin-St Jeor)</span>
                </Card>

                <Card compact>
                  <span className={styles.metricLabel}>Gasto Total Diário (TDEE)</span>
                  <span className={styles.metricValue}>{metrics.tdeeKcal} kcal</span>
                  <span className={styles.metricHint}>
                    Fator de atividade {metrics.activityFactor}× · referência para manutenção
                  </span>
                </Card>

                <Card compact>
                  <span className={styles.metricLabel}>Hidratação (sugestão inicial)</span>
                  <span className={styles.metricValue}>{metrics.suggestedWaterMl} ml</span>
                  <span className={styles.metricHint}>
                    Estimativa configurável (35 ml/kg) — não constitui prescrição clínica
                  </span>
                </Card>
              </div>
            </section>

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
                Recomendações automáticas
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

            {statusMessage && statusPlacement === 'plan' && (
              <div className={styles.alertSuccess} role="status">
                {statusMessage}
              </div>
            )}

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
                  Recomendações para {GOAL_LABELS[goal].label}
                </h2>
                {activePlan && (
                  <span className={styles.sectionMeta}>
                    Plano ativo: <strong>{activePlan.name}</strong> ({activePlan.targetCalories} kcal)
                  </span>
                )}
              </div>

              <div className={styles.scenariosGrid}>
                {scenarios.map((scenario) => {
                  const isCurrentActive =
                    activePlan?.strategyKey === scenario.strategyKey &&
                    activePlan?.targetCalories === scenario.targetCalories;

                  const deltaBadge =
                    scenario.calorieDelta === 0
                      ? 'Manutenção (0%)'
                      : scenario.calorieDelta < 0
                        ? `${scenario.calorieDelta} kcal (${scenario.deltaPercent}%)`
                        : `+${scenario.calorieDelta} kcal (+${scenario.deltaPercent}%)`;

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
                        <Badge variant={isCurrentActive ? 'brand' : 'neutral'}>
                          {isCurrentActive ? 'Plano ativo' : deltaBadge}
                        </Badge>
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
                      <p className={styles.criteria}>{scenario.criteriaSummary}</p>

                      {scenario.floorApplied && (
                        <Badge variant="warning">Piso calórico de segurança aplicado</Badge>
                      )}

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
                              ? 'Reativar este plano'
                              : 'Ativar este plano'}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
            )}
          </>
        )}

        <Card>
          <div className={styles.methodology}>
            <h2 className={styles.methodologyTitle}>Critérios e fontes utilizados</h2>
            <p>
              • <strong>TMB:</strong> equação de Mifflin-St Jeor (1990). <strong>TDEE:</strong> TMB
              multiplicada pelo fator de nível de atividade física selecionado.
            </p>
            <p>
              • <strong>Macronutrientes (Sistema Atwater):</strong> proteínas (4 kcal/g),
              carboidratos (4 kcal/g) e gorduras (9 kcal/g), com piso calórico de segurança (1.200
              kcal feminino / 1.500 kcal masculino) e proteção contra carboidratos insuficientes.
            </p>
            <p>
              • <strong>Aviso:</strong> os valores têm caráter informativo e educacional, não
              substituindo prescrição individualizada por nutricionista ou médico.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
