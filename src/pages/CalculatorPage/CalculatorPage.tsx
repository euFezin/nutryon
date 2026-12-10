import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import {
  NutritionValidationError,
  ProfileNutritionService,
} from '@/application/ProfileNutritionService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Button, buttonClassName, Card, Input, ProgressBar, Select } from '@/components/ui';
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
import type {
  ActivityLevel,
  BiologicalSex,
  GoalType,
  NutritionPlan,
  PhysicalProfile,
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
  const location = useLocation();
  const service = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const [sex, setSex] = useState<BiologicalSex>('male');
  const [ageYears, setAgeYears] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [targetWeightKg, setTargetWeightKg] = useState('');

  const [savedProfile, setSavedProfile] = useState<PhysicalProfile | null>(null);
  const [metrics, setMetrics] = useState<MetabolicMetrics | null>(null);
  const [scenarios, setScenarios] = useState<NutritionScenario[]>([]);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [activeTab, setActiveTab] = useState<CalculatorTab>('recommended');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusPlacement, setStatusPlacement] = useState<'form' | 'plan'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [activatingKey, setActivatingKey] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function loadSaved() {
      const [loadedProfile, savedPlan] = await Promise.all([
        service.getProfile(user!.id),
        service.getActivePlan(user!.id),
      ]);

      if (!mounted) return;

      if (savedPlan) {
        setActivePlan(savedPlan);
      }

      if (loadedProfile) {
        setSavedProfile(loadedProfile);
        setSex(loadedProfile.sex);
        setAgeYears(String(loadedProfile.ageYears));
        setWeightKg(String(loadedProfile.weightKg));
        setHeightCm(String(loadedProfile.heightCm));
        setActivityLevel(loadedProfile.activityLevel);
        setGoal(loadedProfile.goal);
        setTargetWeightKg(
          loadedProfile.targetWeightKg ? String(loadedProfile.targetWeightKg) : '',
        );

        const computedMetrics = calculateMetabolicMetrics({
          sex: loadedProfile.sex,
          ageYears: loadedProfile.ageYears,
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
  }, [location.hash, service, user]);

  useEffect(() => {
    if (!metrics || !pendingScrollRef.current) return;
    pendingScrollRef.current = false;
    scrollIntoViewSafely(resultsRef.current);
  }, [metrics, scenarios]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    setError(null);
    setStatusMessage(null);

    if (ageYears.trim() === '' || weightKg.trim() === '' || heightCm.trim() === '') {
      setError('Preencha sua idade, peso atual e altura para calcular suas metas nutricionais.');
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

      setSavedProfile(result.profile);
      pendingScrollRef.current = true;
      setMetrics(result.metrics);
      setScenarios(result.scenarios);
      setStatusPlacement('form');
      setStatusMessage(
        'Perfil salvo e cálculo atualizado! Agora escolha abaixo a recomendação ideal e clique em "Ativar este plano".',
      );
      notifySetupUpdated();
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
      setStatusMessage(
        `Plano "${saved.name}" ativado com meta diária de ${saved.targetCalories} kcal. Suas metas já estão prontas no Painel e no Rastreador.`,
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
      setStatusPlacement('plan');
      setStatusMessage(
        `Meta personalizada "${saved.name}" ativada: ${saved.targetCalories} kcal (P ${saved.proteinG}g · C ${saved.carbsG}g · G ${saved.fatG}g). Suas metas já estão prontas no Painel e no Rastreador.`,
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

  const hasProfile = savedProfile !== null;
  const hasActivePlan = activePlan !== null;

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Perfil físico e metas diárias</Badge>
          </div>
          <h1 className={styles.title}>Perfil e Metas Nutricionais</h1>
          <p className={styles.subtitle}>
            Informe seus dados e objetivo para estimar seu gasto diário de energia e definir metas
            claras de calorias e macronutrientes.
          </p>
        </header>

        <ol className={styles.stepper} aria-label="Etapas de configuração da meta nutricional">
          <li
            className={`${styles.stepperItem} ${
              hasProfile ? styles.stepperDone : styles.stepperCurrent
            }`}
          >
            <span className={styles.stepperBadge} aria-hidden="true">
              {hasProfile ? <CheckCircle2 size={16} /> : '1'}
            </span>
            <div className={styles.stepperText}>
              <strong>1. Seus dados e objetivo</strong>
              <span>
                {hasProfile ? 'Perfil físico salvo' : 'Preencha suas medidas e clique em calcular'}
              </span>
            </div>
          </li>

          <li
            className={`${styles.stepperItem} ${
              hasActivePlan
                ? styles.stepperDone
                : hasProfile
                  ? styles.stepperCurrent
                  : styles.stepperUpcoming
            }`}
          >
            <span className={styles.stepperBadge} aria-hidden="true">
              {hasActivePlan ? <CheckCircle2 size={16} /> : '2'}
            </span>
            <div className={styles.stepperText}>
              <strong>2. Escolher e ativar plano</strong>
              <span>
                {hasActivePlan
                  ? `Plano ativo: ${activePlan.name} (${activePlan.targetCalories} kcal)`
                  : hasProfile
                    ? 'Falta escolher uma recomendação abaixo e ativar'
                    : 'Liberado após calcular seus dados'}
              </span>
            </div>
          </li>
        </ol>

        <Card>
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <p className={styles.formIntro}>
              {hasProfile && !hasActivePlan
                ? 'Seu perfil já está salvo. Você pode ajustar seus dados abaixo ou seguir direto para escolher e ativar um plano nutricional.'
                : 'Informe seus dados abaixo para calcular suas metas diárias de calorias e macronutrientes, calibrar sua sugestão de hidratação e definir sua referência de peso.'}
            </p>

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
                placeholder="Ex.: 28"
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
                placeholder="Ex.: 75"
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
                placeholder="Ex.: 175"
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
              {hasProfile && !hasActivePlan && metrics && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => scrollIntoViewSafely(resultsRef.current)}
                >
                  Ir para recomendações
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>
        </Card>

        {metrics && (
          <div ref={resultsRef} id="recomendacoes" className={styles.resultsSection}>
            <section aria-label="Resumo metabólico">
              <div className={styles.metricsRow}>
                <Card compact>
                  <span className={styles.metricLabel}>Gasto em repouso (TMB)</span>
                  <span className={styles.metricValue}>{metrics.bmrKcal} kcal</span>
                  <span className={styles.metricHint}>Energia que seu corpo gasta em repouso</span>
                </Card>

                <Card compact>
                  <span className={styles.metricLabel}>Gasto diário total (TDEE)</span>
                  <span className={styles.metricValue}>{metrics.tdeeKcal} kcal</span>
                  <span className={styles.metricHint}>
                    Estimativa diária para sua rotina ({metrics.activityFactor}×) · referência para
                    manter o peso
                  </span>
                </Card>

                <Card compact>
                  <span className={styles.metricLabel}>Sugestão de hidratação</span>
                  <span className={styles.metricValue}>{metrics.suggestedWaterMl} ml</span>
                  <span className={styles.metricHint}>
                    Referência inicial configurável (35 ml/kg) — não substitui orientação clínica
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
                Personalizar metas (opcional)
                {activePlan?.isCustom && <Badge variant="brand">Ativo</Badge>}
              </button>
            </div>

            {statusMessage && statusPlacement === 'plan' && (
              <div className={styles.planSuccessBanner} role="status">
                <div className={styles.planSuccessText}>
                  <strong>{statusMessage}</strong>
                  <span>
                    Próximo passo sugerido: registre sua primeira refeição no Rastreador ou volte
                    para acompanhar seu resumo no Painel.
                  </span>
                </div>
                <div className={styles.planSuccessActions}>
                  <Link to="/rastreador" className={buttonClassName({ size: 'sm' })}>
                    Registrar primeira refeição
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
                {activePlan ? (
                  <span className={styles.sectionMeta}>
                    Plano ativo: <strong>{activePlan.name}</strong> ({activePlan.targetCalories} kcal)
                  </span>
                ) : (
                  <span className={styles.sectionMeta}>
                    Escolha uma opção abaixo e clique em <strong>Ativar este plano</strong> para
                    concluir
                  </span>
                )}
              </div>

              <div className={styles.scenariosGrid}>
                {scenarios.map((scenario, idx) => {
                  const isCurrentActive =
                    activePlan?.strategyKey === scenario.strategyKey &&
                    activePlan?.targetCalories === scenario.targetCalories;
                  const isSuggestedStarter = scenarios.length > 1 && idx === 0 && !isCurrentActive;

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
                        <div className={styles.scenarioBadges}>
                          {isSuggestedStarter && (
                            <Badge variant="brand">Mais equilibrado</Badge>
                          )}
                          <Badge variant={isCurrentActive ? 'brand' : 'neutral'}>
                            {isCurrentActive ? 'Plano ativo' : deltaBadge}
                          </Badge>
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
          </div>
        )}

        <Card>
          <div className={styles.methodology}>
            <h2 className={styles.methodologyTitle}>Como esses valores são estimados</h2>
            <p>
              • <strong>Gasto em repouso e diário:</strong> calculados pela fórmula de Mifflin-St
              Jeor (1990) ajustada pelo seu nível de atividade física.
            </p>
            <p>
              • <strong>Macronutrientes:</strong> proteínas e carboidratos equivalem a 4 kcal por
              grama e gorduras a 9 kcal por grama, respeitando limites de segurança calórica (1.200
              kcal feminino / 1.500 kcal masculino) e mínimo de carboidratos.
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
