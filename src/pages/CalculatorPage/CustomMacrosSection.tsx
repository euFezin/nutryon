import { useMemo, useState, type FormEvent } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { MacroRing } from '@/components/charts/MacroRing';
import { Badge, Button, Card, Input, Select } from '@/components/ui';
import type { MetabolicMetrics } from '@/domain/metabolic/calculator';
import {
  calculateAtwaterCalories,
  calculateMacroPercentages,
  CUSTOM_MACRO_PRESETS,
  evaluateCustomMacroPlan,
  type AutoAdjustMacroKey,
  type CustomMacroPlanInput,
} from '@/domain/metabolic/customMacros';
import { CALORIE_SAFETY_FLOOR, type NutritionScenario } from '@/domain/metabolic/recommendations';
import type {
  BiologicalSex,
  GoalType,
  MacroCustomizationMode,
  NutritionPlan,
} from '@/domain/types';
import styles from './CustomMacrosSection.module.css';

const AUTO_ADJUST_OPTIONS: Array<{ value: AutoAdjustMacroKey; label: string }> = [
  { value: 'carbs', label: 'Carboidratos (recomendado)' },
  { value: 'fat', label: 'Gorduras' },
  { value: 'protein', label: 'Proteínas' },
];

export interface CustomMacrosSectionProps {
  sex: BiologicalSex;
  weightKg: number;
  goal: GoalType;
  metrics: MetabolicMetrics;
  recommendedScenario: NutritionScenario | null;
  activePlan: NutritionPlan | null;
  saving: boolean;
  onActivateCustom: (input: CustomMacroPlanInput) => Promise<void>;
  onRestoreRecommended: () => Promise<void>;
}

function parseNum(value: string): number {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

export function CustomMacrosSection({
  sex,
  weightKg,
  goal,
  metrics,
  recommendedScenario,
  activePlan,
  saving,
  onActivateCustom,
  onRestoreRecommended,
}: CustomMacrosSectionProps) {
  const initialBase = useMemo(() => {
    if (activePlan) {
      const pcts = calculateMacroPercentages(
        activePlan.proteinG,
        activePlan.carbsG,
        activePlan.fatG,
      );
      return {
        name: activePlan.isCustom ? activePlan.name : 'Meta Personalizada',
        mode: activePlan.customizationMode ?? ('percentage' as MacroCustomizationMode),
        calories: activePlan.targetCalories,
        proteinG: activePlan.proteinG,
        carbsG: activePlan.carbsG,
        fatG: activePlan.fatG,
        ...pcts,
      };
    }

    if (recommendedScenario) {
      return {
        name: 'Meta Personalizada',
        mode: 'percentage' as MacroCustomizationMode,
        calories: recommendedScenario.targetCalories,
        proteinG: recommendedScenario.proteinG,
        carbsG: recommendedScenario.carbsG,
        fatG: recommendedScenario.fatG,
        proteinPct: recommendedScenario.proteinPct,
        carbsPct: recommendedScenario.carbsPct,
        fatPct: recommendedScenario.fatPct,
      };
    }

    return {
      name: 'Meta Personalizada',
      mode: 'percentage' as MacroCustomizationMode,
      calories: metrics.tdeeKcal,
      proteinG: Math.round((metrics.tdeeKcal * 0.3) / 4),
      carbsG: Math.round((metrics.tdeeKcal * 0.45) / 4),
      fatG: Math.round((metrics.tdeeKcal * 0.25) / 9),
      proteinPct: 30,
      carbsPct: 45,
      fatPct: 25,
    };
  }, [activePlan, recommendedScenario, metrics.tdeeKcal]);

  const [mode, setMode] = useState<MacroCustomizationMode>(initialBase.mode);
  const [planName, setPlanName] = useState(initialBase.name);
  const [caloriesInput, setCaloriesInput] = useState(String(initialBase.calories));
  const [proteinPctInput, setProteinPctInput] = useState(String(initialBase.proteinPct));
  const [carbsPctInput, setCarbsPctInput] = useState(String(initialBase.carbsPct));
  const [fatPctInput, setFatPctInput] = useState(String(initialBase.fatPct));
  const [proteinGInput, setProteinGInput] = useState(String(initialBase.proteinG));
  const [carbsGInput, setCarbsGInput] = useState(String(initialBase.carbsG));
  const [fatGInput, setFatGInput] = useState(String(initialBase.fatG));
  const [autoAdjustMacro, setAutoAdjustMacro] = useState<AutoAdjustMacroKey>('carbs');

  const currentInput = useMemo<CustomMacroPlanInput>(() => {
    const baseContext = {
      sex,
      weightKg,
      bmrKcal: metrics.bmrKcal,
      tdeeKcal: metrics.tdeeKcal,
      goal,
      name: planName,
    };

    if (mode === 'percentage') {
      return {
        ...baseContext,
        mode: 'percentage',
        targetCalories: parseNum(caloriesInput),
        proteinPct: parseNum(proteinPctInput),
        carbsPct: parseNum(carbsPctInput),
        fatPct: parseNum(fatPctInput),
      };
    }

    if (mode === 'grams') {
      return {
        ...baseContext,
        mode: 'grams',
        proteinG: parseNum(proteinGInput),
        carbsG: parseNum(carbsGInput),
        fatG: parseNum(fatGInput),
      };
    }

    return {
      ...baseContext,
      mode: 'grams_locked_calories',
      targetCalories: parseNum(caloriesInput),
      autoAdjustMacro,
      proteinG: parseNum(proteinGInput),
      carbsG: parseNum(carbsGInput),
      fatG: parseNum(fatGInput),
    };
  }, [
    sex,
    weightKg,
    metrics.bmrKcal,
    metrics.tdeeKcal,
    goal,
    planName,
    mode,
    caloriesInput,
    proteinPctInput,
    carbsPctInput,
    fatPctInput,
    proteinGInput,
    carbsGInput,
    fatGInput,
    autoAdjustMacro,
  ]);

  const evaluation = useMemo(() => evaluateCustomMacroPlan(currentInput), [currentInput]);

  const pctSum = useMemo(() => {
    const p = parseNum(proteinPctInput);
    const c = parseNum(carbsPctInput);
    const f = parseNum(fatPctInput);
    if (!Number.isFinite(p) || !Number.isFinite(c) || !Number.isFinite(f)) return Number.NaN;
    return Math.round((p + c + f) * 10) / 10;
  }, [proteinPctInput, carbsPctInput, fatPctInput]);

  const liveGramsCalories = useMemo(() => {
    const p = parseNum(proteinGInput);
    const c = parseNum(carbsGInput);
    const f = parseNum(fatGInput);
    if (!Number.isFinite(p) || !Number.isFinite(c) || !Number.isFinite(f)) return null;
    return calculateAtwaterCalories(Math.max(0, p), Math.max(0, c), Math.max(0, f));
  }, [proteinGInput, carbsGInput, fatGInput]);

  function handleSwitchMode(nextMode: MacroCustomizationMode) {
    if (nextMode === mode) return;
    // Sincroniza os valores coerentes atuais ao trocar de modo
    if (evaluation.valid) {
      setCaloriesInput(String(evaluation.plan.targetCalories));
      setProteinPctInput(String(evaluation.plan.proteinPct));
      setCarbsPctInput(String(evaluation.plan.carbsPct));
      setFatPctInput(String(evaluation.plan.fatPct));
      setProteinGInput(String(evaluation.plan.proteinG));
      setCarbsGInput(String(evaluation.plan.carbsG));
      setFatGInput(String(evaluation.plan.fatG));
    }
    setMode(nextMode);
  }

  function handleLoadFromRecommended() {
    if (!recommendedScenario) return;
    setCaloriesInput(String(recommendedScenario.targetCalories));
    setProteinPctInput(String(recommendedScenario.proteinPct));
    setCarbsPctInput(String(recommendedScenario.carbsPct));
    setFatPctInput(String(recommendedScenario.fatPct));
    setProteinGInput(String(recommendedScenario.proteinG));
    setCarbsGInput(String(recommendedScenario.carbsG));
    setFatGInput(String(recommendedScenario.fatG));
  }

  function handleApplyPreset(proteinPct: number, carbsPct: number, fatPct: number) {
    setMode('percentage');
    setProteinPctInput(String(proteinPct));
    setCarbsPctInput(String(carbsPct));
    setFatPctInput(String(fatPct));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!evaluation.valid) return;
    await onActivateCustom(currentInput);
  }

  const safetyFloor = CALORIE_SAFETY_FLOOR[sex];

  return (
    <div className={styles.layout}>
      <Card className={styles.formCard}>
        <div className={styles.headerRow}>
          <div>
            <h2 className={styles.title}>Personalizar metas de macronutrientes</h2>
            <p className={styles.subtitle}>
              Ajuste calorias e macronutrientes manualmente mantendo coerência entre gramas e
              calorias (4 kcal/g para proteínas e carboidratos · 9 kcal/g para gorduras).
            </p>
          </div>
          {activePlan?.isCustom && <Badge variant="brand">Meta personalizada ativa</Badge>}
        </div>

        <div className={styles.modeSelector} role="group" aria-label="Modo de personalização">
          <button
            type="button"
            className={`${styles.modeButton} ${mode === 'percentage' ? styles.modeButtonActive : ''}`}
            aria-pressed={mode === 'percentage'}
            onClick={() => handleSwitchMode('percentage')}
          >
            <span className={styles.modeButtonTitle}>Por porcentagens (%)</span>
            <span className={styles.modeButtonDesc}>
              Calorias de referência definem as gramas
            </span>
          </button>

          <button
            type="button"
            className={`${styles.modeButton} ${mode === 'grams' ? styles.modeButtonActive : ''}`}
            aria-pressed={mode === 'grams'}
            onClick={() => handleSwitchMode('grams')}
          >
            <span className={styles.modeButtonTitle}>Em gramas (livre)</span>
            <span className={styles.modeButtonDesc}>
              Soma dos macros define o total calórico
            </span>
          </button>

          <button
            type="button"
            className={`${styles.modeButton} ${
              mode === 'grams_locked_calories' ? styles.modeButtonActive : ''
            }`}
            aria-pressed={mode === 'grams_locked_calories'}
            onClick={() => handleSwitchMode('grams_locked_calories')}
          >
            <span className={styles.modeButtonTitle}>Gramas + caloria fixa</span>
            <span className={styles.modeButtonDesc}>
              Preserva calorias ajustando o macro restante
            </span>
          </button>
        </div>

        <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
          <Input
            label="Nome da meta personalizada"
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder="Ex.: Emagrecimento alta proteína, Treino pesado..."
            required
          />

          {mode === 'percentage' && (
            <>
              <Input
                label="Meta calórica diária"
                type="number"
                min={safetyFloor}
                max={6000}
                step="10"
                unit="kcal"
                value={caloriesInput}
                onChange={(e) => setCaloriesInput(e.target.value)}
                hint={`Piso de segurança: ${safetyFloor} kcal/dia · Gasto diário estimado: ${metrics.tdeeKcal} kcal`}
                required
              />

              <div className={styles.presetBlock}>
                <span className={styles.presetLabel}>Sugestões rápidas de distribuição</span>
                <div className={styles.presetList}>
                  {CUSTOM_MACRO_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      className={styles.presetBtn}
                      onClick={() =>
                        handleApplyPreset(preset.proteinPct, preset.carbsPct, preset.fatPct)
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.inputsGrid}>
                <Input
                  label="Proteínas (%)"
                  type="number"
                  min={5}
                  max={70}
                  step="1"
                  unit="%"
                  value={proteinPctInput}
                  onChange={(e) => setProteinPctInput(e.target.value)}
                  required
                />
                <Input
                  label="Carboidratos (%)"
                  type="number"
                  min={5}
                  max={80}
                  step="1"
                  unit="%"
                  value={carbsPctInput}
                  onChange={(e) => setCarbsPctInput(e.target.value)}
                  required
                />
                <Input
                  label="Gorduras (%)"
                  type="number"
                  min={10}
                  max={60}
                  step="1"
                  unit="%"
                  value={fatPctInput}
                  onChange={(e) => setFatPctInput(e.target.value)}
                  required
                />
              </div>

              <div className={styles.sumRow}>
                <span>Soma das porcentagens</span>
                <span className={pctSum === 100 ? styles.sumOk : styles.sumBad}>
                  {Number.isFinite(pctSum) ? `${pctSum}%` : '—'}
                  {Number.isFinite(pctSum) && pctSum !== 100
                    ? pctSum < 100
                      ? ` (faltam ${Math.round((100 - pctSum) * 10) / 10}%)`
                      : ` (excedem ${Math.round((pctSum - 100) * 10) / 10}%)`
                    : ' · Distribuição completa'}
                </span>
              </div>
            </>
          )}

          {mode === 'grams' && (
            <>
              <div className={styles.inputsGrid}>
                <Input
                  label="Proteínas (g)"
                  type="number"
                  min={30}
                  max={500}
                  step="1"
                  unit="g"
                  value={proteinGInput}
                  onChange={(e) => setProteinGInput(e.target.value)}
                  required
                />
                <Input
                  label="Carboidratos (g)"
                  type="number"
                  min={20}
                  max={1000}
                  step="1"
                  unit="g"
                  value={carbsGInput}
                  onChange={(e) => setCarbsGInput(e.target.value)}
                  required
                />
                <Input
                  label="Gorduras (g)"
                  type="number"
                  min={20}
                  max={300}
                  step="1"
                  unit="g"
                  value={fatGInput}
                  onChange={(e) => setFatGInput(e.target.value)}
                  required
                />
              </div>

              <div className={styles.autoCalorieBox}>
                <span>Total calórico resultante (4·P + 4·C + 9·G)</span>
                <strong className={styles.autoCalorieValue}>
                  {liveGramsCalories !== null ? `${liveGramsCalories} kcal` : '—'}
                </strong>
              </div>
            </>
          )}

          {mode === 'grams_locked_calories' && (
            <>
              <div className={styles.inputsGrid}>
                <Input
                  label="Meta calórica fixa"
                  type="number"
                  min={safetyFloor}
                  max={6000}
                  step="10"
                  unit="kcal"
                  value={caloriesInput}
                  onChange={(e) => setCaloriesInput(e.target.value)}
                  required
                />
                <Select
                  label="Macronutriente ajustado automaticamente"
                  value={autoAdjustMacro}
                  onChange={(e) => setAutoAdjustMacro(e.target.value as AutoAdjustMacroKey)}
                  options={AUTO_ADJUST_OPTIONS}
                />
              </div>

              <div className={styles.inputsGrid}>
                <Input
                  label={
                    autoAdjustMacro === 'protein'
                      ? 'Proteínas (calculado automaticamente)'
                      : 'Proteínas (g)'
                  }
                  type="number"
                  min={30}
                  max={500}
                  step="1"
                  unit="g"
                  value={
                    autoAdjustMacro === 'protein'
                      ? evaluation.valid
                        ? String(evaluation.plan.proteinG)
                        : ''
                      : proteinGInput
                  }
                  onChange={(e) => setProteinGInput(e.target.value)}
                  disabled={autoAdjustMacro === 'protein'}
                  required
                />
                <Input
                  label={
                    autoAdjustMacro === 'carbs'
                      ? 'Carboidratos (calculado automaticamente)'
                      : 'Carboidratos (g)'
                  }
                  type="number"
                  min={20}
                  max={1000}
                  step="1"
                  unit="g"
                  value={
                    autoAdjustMacro === 'carbs'
                      ? evaluation.valid
                        ? String(evaluation.plan.carbsG)
                        : ''
                      : carbsGInput
                  }
                  onChange={(e) => setCarbsGInput(e.target.value)}
                  disabled={autoAdjustMacro === 'carbs'}
                  required
                />
                <Input
                  label={
                    autoAdjustMacro === 'fat'
                      ? 'Gorduras (calculado automaticamente)'
                      : 'Gorduras (g)'
                  }
                  type="number"
                  min={20}
                  max={300}
                  step="1"
                  unit="g"
                  value={
                    autoAdjustMacro === 'fat'
                      ? evaluation.valid
                        ? String(evaluation.plan.fatG)
                        : ''
                      : fatGInput
                  }
                  onChange={(e) => setFatGInput(e.target.value)}
                  disabled={autoAdjustMacro === 'fat'}
                  required
                />
              </div>
            </>
          )}

          <div className={styles.secondaryActions}>
            {recommendedScenario && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleLoadFromRecommended}
              >
                Preencher com recomendação ({recommendedScenario.name})
              </Button>
            )}
            {activePlan?.isCustom && recommendedScenario && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={() => void onRestoreRecommended()}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Restaurar recomendação automática
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card className={styles.previewCard}>
        <div className={styles.headerRow}>
          <h3 className={styles.title}>Prévia da meta personalizada</h3>
          <Badge variant={evaluation.valid ? 'brand' : 'warning'}>
            {evaluation.valid ? 'Distribuição coerente' : 'Ajuste necessário'}
          </Badge>
        </div>

        {evaluation.valid ? (
          <>
            <MacroRing
              calories={evaluation.plan.targetCalories}
              proteinG={evaluation.plan.proteinG}
              carbsG={evaluation.plan.carbsG}
              fatG={evaluation.plan.fatG}
            />

            <div className={styles.previewMeta}>
              <span>
                <strong>Diferença frente ao gasto diário ({metrics.tdeeKcal} kcal):</strong>{' '}
                {evaluation.plan.calorieDelta === 0
                  ? '0 kcal (manutenção)'
                  : evaluation.plan.calorieDelta > 0
                    ? `+${evaluation.plan.calorieDelta} kcal (+${evaluation.plan.deltaPercent}%)`
                    : `${evaluation.plan.calorieDelta} kcal (${evaluation.plan.deltaPercent}%)`}
              </span>
              <span>
                <strong>Proteína por peso corporal:</strong>{' '}
                {evaluation.plan.proteinPerKg.toFixed(1).replace('.', ',')} g/kg
              </span>
              {evaluation.plan.requestedCalories !== null &&
                evaluation.plan.requestedCalories !== evaluation.plan.targetCalories && (
                  <span>
                    <strong>Ajuste de arredondamento:</strong> ajustado de{' '}
                    {evaluation.plan.requestedCalories} kcal para{' '}
                    {evaluation.plan.targetCalories} kcal para manter gramas inteiras coerentes.
                  </span>
                )}
            </div>

            {evaluation.plan.warnings.length > 0 && (
              <div className={styles.warningList} aria-label="Avisos nutricionais">
                {evaluation.plan.warnings.map((warning) => (
                  <div key={warning} className={styles.warningBox} role="note">
                    {warning}
                  </div>
                ))}
              </div>
            )}

            <p className={styles.explanation}>{evaluation.plan.explanation}</p>
          </>
        ) : (
          <div className={styles.errorBox} role="alert">
            {evaluation.error}
          </div>
        )}

        <div className={styles.actions}>
          <Button
            fullWidth
            disabled={!evaluation.valid || saving}
            onClick={() => {
              if (evaluation.valid) {
                void onActivateCustom(currentInput);
              }
            }}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            {saving ? 'Ativando meta...' : 'Ativar meta personalizada'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
