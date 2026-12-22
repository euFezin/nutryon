import { useState, type FormEvent } from 'react';
import { Button, Input, Select } from '@/components/ui';
import {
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

const UNIT_OPTIONS = [
  { value: 'g', label: 'Gramas (g)' },
  { value: 'ml', label: 'Mililitros (ml)' },
];

const MODE_OPTIONS = [
  { value: 'per100g', label: 'Por 100 g / ml' },
  { value: 'perServing', label: 'Por porção do rótulo' },
];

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      <div className={styles.header}>
        <div>
          <h3 className={styles.title}>Criar alimento rápido</h3>
          <p className={styles.subtitle}>
            Salva em &quot;Meus alimentos&quot; e já seleciona para adicionar na refeição.
          </p>
        </div>
      </div>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <div className={styles.gridMain}>
        <Input
          label="Nome do alimento"
          placeholder="Ex.: Pão integral da padaria, Whey marca X..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        <div className={styles.rowTwo}>
          <Select
            label="Unidade"
            value={unit}
            onChange={(e) => setUnit(e.target.value === 'ml' ? 'ml' : 'g')}
            options={UNIT_OPTIONS}
          />
          <Select
            label="Informar valores"
            value={mode}
            onChange={(e) =>
              setMode(e.target.value === 'perServing' ? 'perServing' : 'per100g')
            }
            options={MODE_OPTIONS}
          />
        </div>

        <Select
          label="Categoria"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={CATEGORY_OPTIONS}
        />

        {mode === 'perServing' && (
          <div className={styles.rowTwo}>
            <Input
              label={`Peso da porção (${unit})`}
              type="number"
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

      <div className={styles.actions}>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          Voltar à busca
        </Button>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Salvando...' : 'Salvar e selecionar'}
        </Button>
      </div>
    </form>
  );
}
