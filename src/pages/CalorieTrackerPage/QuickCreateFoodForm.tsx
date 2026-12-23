import { useState, type FormEvent } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import {
  CUSTOM_FOOD_BOUNDS,
  CUSTOM_FOOD_CATEGORIES,
  type CustomFoodDraftInput,
  type CustomFoodEntryMode,
} from '@/domain/tracker/customFoodValidators';
import type { CustomFood, FoodUnit } from '@/domain/types';
import styles from './QuickCreateFoodForm.module.css';

export interface QuickCreateFoodPrefill {
  name?: string;
  category?: string;
  mode?: CustomFoodEntryMode;
  servingLabel?: string;
  servingGrams?: number;
}

export interface QuickCreateFoodFormProps {
  initialName?: string;
  initialPrefill?: QuickCreateFoodPrefill | null;
  onCreate: (input: CustomFoodDraftInput) => Promise<CustomFood>;
  onCancel: () => void;
}

const CATEGORY_OPTIONS = CUSTOM_FOOD_CATEGORIES.map((category) => ({
  value: category,
  label: category,
}));

function parseDecimalInput(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

export function QuickCreateFoodForm({
  initialName = '',
  initialPrefill = null,
  onCreate,
  onCancel,
}: QuickCreateFoodFormProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(initialPrefill?.name ?? initialName);
  const [category, setCategory] = useState<string>(
    initialPrefill?.category &&
      (CUSTOM_FOOD_CATEGORIES as readonly string[]).includes(initialPrefill.category)
      ? initialPrefill.category
      : CUSTOM_FOOD_CATEGORIES[0],
  );
  const [unit, setUnit] = useState<FoodUnit>('g');
  const [mode, setMode] = useState<CustomFoodEntryMode>(initialPrefill?.mode ?? 'per100g');
  const [servingLabel, setServingLabel] = useState(initialPrefill?.servingLabel ?? '');
  const [servingGrams, setServingGrams] = useState(
    initialPrefill?.servingGrams !== undefined ? String(initialPrefill.servingGrams) : '',
  );
  const [kcal, setKcal] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const baseLabel = mode === 'perServing' ? 'na porção' : `por 100 ${unit}`;

  function handleAdvanceStep() {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (cleanName.length < CUSTOM_FOOD_BOUNDS.minNameLength) {
      setError(`Informe um nome com pelo menos ${CUSTOM_FOOD_BOUNDS.minNameLength} caracteres.`);
      return;
    }
    setError(null);
    setStep(2);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      handleAdvanceStep();
      return;
    }

    setError(null);
    const parsedKcal = parseDecimalInput(kcal);
    const parsedProtein = parseDecimalInput(proteinG);
    const parsedCarbs = parseDecimalInput(carbsG);
    const parsedFat = parseDecimalInput(fatG);
    const parsedServing = servingGrams.trim() ? parseDecimalInput(servingGrams) : null;

    setSaving(true);
    try {
      await onCreate({
        name,
        category,
        unit,
        mode,
        servingLabel: servingLabel.trim() || null,
        servingGrams: parsedServing,
        kcal: parsedKcal,
        proteinG: parsedProtein,
        carbsG: parsedCarbs,
        fatG: parsedFat,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível criar o alimento personalizado.',
      );
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <header className={styles.topBar}>
        {step === 2 ? (
          <button
            type="button"
            className={styles.circleBtn}
            aria-label="Voltar para nome e categoria"
            onClick={() => {
              setError(null);
              setStep(1);
            }}
          >
            <ArrowLeft size={17} aria-hidden="true" />
          </button>
        ) : (
          <span className={styles.topBarSpacer} aria-hidden="true" />
        )}

        <div className={styles.progressTrack} role="group" aria-label="Etapas do cadastro de alimento">
          <button
            type="button"
            className={`${styles.progressSeg} ${styles.progressSegActive}`}
            aria-label="Etapa 1: Nome e categoria"
            aria-current={step === 1 ? 'step' : undefined}
            onClick={() => {
              setError(null);
              setStep(1);
            }}
          />
          <button
            type="button"
            className={`${styles.progressSeg} ${step === 2 ? styles.progressSegActive : ''}`}
            aria-label="Etapa 2: Unidade e valores"
            aria-current={step === 2 ? 'step' : undefined}
            onClick={handleAdvanceStep}
          />
        </div>

        <button
          type="button"
          className={styles.circleBtn}
          aria-label="Fechar criação de alimento"
          onClick={onCancel}
        >
          <X size={17} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.scrollBody}>
        <div className={styles.stepHeader}>
          <h3 className={styles.title}>
            {step === 1 ? 'Novo alimento' : 'Valores nutricionais'}
          </h3>
        </div>

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

        {step === 1 ? (
          <div className={styles.stepBody}>
            <Input
              label="Nome do alimento"
              placeholder="Ex.: Pão integral da padaria, Whey..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />

            <Select
              label="Categoria"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={CATEGORY_OPTIONS}
            />
          </div>
        ) : (
          <div className={styles.stepBody}>
            <div className={styles.segmentedSection}>
              <span className={styles.fieldLabel}>Unidade</span>
              <div className={styles.segmentedGrid} role="group" aria-label="Unidade">
                <button
                  type="button"
                  aria-pressed={unit === 'g'}
                  className={`${styles.segBtn} ${unit === 'g' ? styles.segBtnActive : ''}`}
                  onClick={() => setUnit('g')}
                >
                  Gramas (g)
                </button>
                <button
                  type="button"
                  aria-pressed={unit === 'ml'}
                  className={`${styles.segBtn} ${unit === 'ml' ? styles.segBtnActive : ''}`}
                  onClick={() => setUnit('ml')}
                >
                  Mililitros (ml)
                </button>
              </div>
            </div>

            <div className={styles.segmentedSection}>
              <span className={styles.fieldLabel}>Informar valores</span>
              <div className={styles.segmentedGrid} role="group" aria-label="Informar valores">
                <button
                  type="button"
                  aria-pressed={mode === 'per100g'}
                  className={`${styles.segBtn} ${mode === 'per100g' ? styles.segBtnActive : ''}`}
                  onClick={() => setMode('per100g')}
                >
                  Por 100 {unit}
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'perServing'}
                  className={`${styles.segBtn} ${mode === 'perServing' ? styles.segBtnActive : ''}`}
                  onClick={() => setMode('perServing')}
                >
                  Por porção
                </button>
              </div>
            </div>

            {mode === 'perServing' && (
              <div className={styles.rowTwo}>
                <Input
                  label={`Peso da porção (${unit})`}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={2000}
                  step="0.5"
                  unit={unit}
                  placeholder="Ex.: 30"
                  value={servingGrams}
                  onChange={(e) => setServingGrams(e.target.value)}
                  required
                />
                <Input
                  label="Descrição da porção (opcional)"
                  placeholder="Ex.: 1 scoop, 2 fatias"
                  value={servingLabel}
                  onChange={(e) => setServingLabel(e.target.value)}
                />
              </div>
            )}

            <div className={styles.macroGrid}>
              <Input
                label={`Calorias (${baseLabel})`}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                unit="kcal"
                placeholder="0"
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
                required
              />
              <Input
                label={`Proteínas (${baseLabel})`}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                unit="g"
                placeholder="0"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
                required
              />
              <Input
                label={`Carboidratos (${baseLabel})`}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                unit="g"
                placeholder="0"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
                required
              />
              <Input
                label={`Gorduras (${baseLabel})`}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                unit="g"
                placeholder="0"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
                required
              />
            </div>
          </div>
        )}
      </div>

      <footer className={styles.actions}>
        {step === 1 ? (
          <>
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="button" onClick={handleAdvanceStep}>
              Próximo
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => {
                setError(null);
                setStep(1);
              }}
            >
              Voltar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar e selecionar'}
            </Button>
          </>
        )}
      </footer>
    </form>
  );
}
