import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { CustomFoodError, CustomFoodService } from '@/application/CustomFoodService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Button, Card, Input, Select } from '@/components/ui';
import {
  CUSTOM_FOOD_CATEGORIES,
  getAtwaterDiscrepancyWarning,
  validateAndNormalizeCustomFood,
  type CustomFoodEntryMode,
} from '@/domain/tracker/customFoodValidators';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type { CustomFood } from '@/domain/types';
import styles from './CustomFoodsSection.module.css';

export interface CustomFoodsSectionProps {
  onCountChange?: (count: number) => void;
  initialName?: string;
}

const CATEGORY_OPTIONS = CUSTOM_FOOD_CATEGORIES.map((cat) => ({
  value: cat,
  label: cat,
}));

function parseNumber(raw: string): number {
  return Number(raw.replace(',', '.'));
}

export function CustomFoodsSection({ onCountChange, initialName }: CustomFoodsSectionProps) {
  const { user } = useAuth();
  const repositories = useRepositories();
  const service = useMemo(
    () => new CustomFoodService(repositories.customFoods),
    [repositories.customFoods],
  );

  const [foods, setFoods] = useState<CustomFood[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [mode, setMode] = useState<CustomFoodEntryMode>('per100g');
  const [name, setName] = useState(initialName ?? '');
  const [brandOrNotes, setBrandOrNotes] = useState('');
  const [category, setCategory] = useState<string>(CUSTOM_FOOD_CATEGORIES[0]);
  const [servingLabel, setServingLabel] = useState('');
  const [servingGrams, setServingGrams] = useState('');
  const [kcal, setKcal] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [fiberG, setFiberG] = useState('');
  const [sodiumMg, setSodiumMg] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadFoods = useCallback(async () => {
    if (!user) return;
    const [all, filtered] = await Promise.all([
      service.listByUser(user.id),
      service.searchByUser(user.id, searchQuery),
    ]);
    setFoods(filtered);
    onCountChange?.(all.length);
  }, [onCountChange, searchQuery, service, user]);

  useEffect(() => {
    void loadFoods();
  }, [loadFoods]);

  function resetForm() {
    setEditingId(null);
    setMode('per100g');
    setName('');
    setBrandOrNotes('');
    setCategory(CUSTOM_FOOD_CATEGORIES[0]);
    setServingLabel('');
    setServingGrams('');
    setKcal('');
    setProteinG('');
    setCarbsG('');
    setFatG('');
    setFiberG('');
    setSodiumMg('');
  }

  const parsedDraft = useMemo(() => {
    const k = parseNumber(kcal);
    const p = parseNumber(proteinG);
    const c = parseNumber(carbsG);
    const f = parseNumber(fatG);
    const sg = servingGrams.trim() !== '' ? parseNumber(servingGrams) : null;
    const fib = fiberG.trim() !== '' ? parseNumber(fiberG) : null;
    const sod = sodiumMg.trim() !== '' ? parseNumber(sodiumMg) : null;

    const preview =
      name.trim().length >= 2 && kcal.trim() !== ''
        ? validateAndNormalizeCustomFood({
            name,
            brandOrNotes,
            category,
            mode,
            servingLabel,
            servingGrams: sg,
            kcal: k,
            proteinG: p,
            carbsG: c,
            fatG: f,
            fiberG: fib,
            sodiumMg: sod,
          })
        : null;

    const atwaterWarning =
      kcal.trim() !== '' && proteinG.trim() !== '' && carbsG.trim() !== '' && fatG.trim() !== ''
        ? getAtwaterDiscrepancyWarning(k, p, c, f)
        : null;

    return { preview, atwaterWarning };
  }, [
    brandOrNotes,
    carbsG,
    category,
    fatG,
    fiberG,
    kcal,
    mode,
    name,
    proteinG,
    servingGrams,
    servingLabel,
    sodiumMg,
  ]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    setSaving(true);

    try {
      const payload = {
        name,
        brandOrNotes,
        category,
        mode,
        servingLabel,
        servingGrams: servingGrams.trim() !== '' ? parseNumber(servingGrams) : null,
        kcal: parseNumber(kcal),
        proteinG: parseNumber(proteinG),
        carbsG: parseNumber(carbsG),
        fatG: parseNumber(fatG),
        fiberG: fiberG.trim() !== '' ? parseNumber(fiberG) : null,
        sodiumMg: sodiumMg.trim() !== '' ? parseNumber(sodiumMg) : null,
      };

      if (editingId) {
        const updated = await service.update(user.id, editingId, payload);
        setStatusMessage(`Alimento "${updated.name}" atualizado com sucesso.`);
      } else {
        const created = await service.create(user.id, payload);
        setStatusMessage(`Alimento "${created.name}" cadastrado em Meus alimentos.`);
      }

      resetForm();
      await loadFoods();
    } catch (err) {
      setError(err instanceof CustomFoodError ? err.message : 'Erro ao salvar alimento.');
    } finally {
      setSaving(false);
    }
  }

  function handleStartEdit(food: CustomFood) {
    setEditingId(food.id);
    setMode('per100g');
    setName(food.name);
    setBrandOrNotes(food.brandOrNotes ?? '');
    setCategory(food.category);
    setServingLabel(food.servingLabel ?? '');
    setServingGrams(food.servingGrams !== null ? String(food.servingGrams) : '');
    setKcal(String(food.per100g.kcal));
    setProteinG(String(food.per100g.proteinG));
    setCarbsG(String(food.per100g.carbsG));
    setFatG(String(food.per100g.fatG));
    setFiberG(food.per100g.fiberG !== null ? String(food.per100g.fiberG) : '');
    setSodiumMg(food.per100g.sodiumMg !== null ? String(food.per100g.sodiumMg) : '');
    setError(null);
    setStatusMessage(`Editando "${food.name}" (valores normalizados por 100 g).`);
  }

  async function handleDelete(food: CustomFood) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      await service.delete(user.id, food.id);
      if (editingId === food.id) resetForm();
      await loadFoods();
      setStatusMessage(
        `Alimento "${food.name}" excluído. Registros anteriores do diário preservam os valores salvos.`,
      );
    } catch (err) {
      setError(err instanceof CustomFoodError ? err.message : 'Erro ao excluir alimento.');
    }
  }

  return (
    <div className={styles.layout}>
      <Card>
        <h2 className={styles.sectionTitle}>
          {editingId ? 'Editar alimento personalizado' : 'Cadastrar alimento personalizado'}
        </h2>
        <p className={styles.sectionSubtitle}>
          Cadastre itens que não constam na Tabela TACO oficial. Os registros oficiais da TACO nunca
          são alterados.
        </p>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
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

          <div className={styles.modeTabs} role="group" aria-label="Base de entrada nutricional">
            <button
              type="button"
              className={`${styles.modeBtn} ${mode === 'per100g' ? styles.modeBtnActive : ''}`}
              onClick={() => setMode('per100g')}
            >
              Informar por 100 g
            </button>
            <button
              type="button"
              className={`${styles.modeBtn} ${mode === 'perServing' ? styles.modeBtnActive : ''}`}
              onClick={() => setMode('perServing')}
            >
              Informar por porção
            </button>
          </div>

          <Input
            label="Nome do alimento"
            placeholder="Ex.: Whey Protein Concentrado"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className={styles.grid2}>
            <Input
              label="Marca ou observação (opcional)"
              placeholder="Ex.: Sabor baunilha"
              value={brandOrNotes}
              onChange={(e) => setBrandOrNotes(e.target.value)}
            />
            <Select
              label="Categoria"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={CATEGORY_OPTIONS}
            />
          </div>

          <div className={styles.grid2}>
            <Input
              label={
                mode === 'perServing' ? 'Descrição da porção' : 'Porção de referência (opcional)'
              }
              placeholder="Ex.: 1 scoop, 1 fatia, 1 pote"
              value={servingLabel}
              onChange={(e) => setServingLabel(e.target.value)}
            />
            <Input
              label={mode === 'perServing' ? 'Peso da porção' : 'Peso da porção (opcional)'}
              type="number"
              step="0.5"
              min={1}
              max={2000}
              unit="g"
              placeholder="Ex.: 30"
              value={servingGrams}
              onChange={(e) => setServingGrams(e.target.value)}
              required={mode === 'perServing'}
            />
          </div>

          <div className={styles.grid2}>
            <Input
              label={mode === 'perServing' ? 'Calorias (por porção)' : 'Calorias (por 100 g)'}
              type="number"
              step="0.1"
              min={0}
              unit="kcal"
              value={kcal}
              onChange={(e) => setKcal(e.target.value)}
              required
            />
            <Input
              label={mode === 'perServing' ? 'Proteínas (por porção)' : 'Proteínas (por 100 g)'}
              type="number"
              step="0.1"
              min={0}
              unit="g"
              value={proteinG}
              onChange={(e) => setProteinG(e.target.value)}
              required
            />
            <Input
              label={
                mode === 'perServing' ? 'Carboidratos (por porção)' : 'Carboidratos (por 100 g)'
              }
              type="number"
              step="0.1"
              min={0}
              unit="g"
              value={carbsG}
              onChange={(e) => setCarbsG(e.target.value)}
              required
            />
            <Input
              label={mode === 'perServing' ? 'Gorduras (por porção)' : 'Gorduras (por 100 g)'}
              type="number"
              step="0.1"
              min={0}
              unit="g"
              value={fatG}
              onChange={(e) => setFatG(e.target.value)}
              required
            />
          </div>

          <div className={styles.grid2}>
            <Input
              label="Fibras (opcional)"
              type="number"
              step="0.1"
              min={0}
              unit="g"
              value={fiberG}
              onChange={(e) => setFiberG(e.target.value)}
            />
            <Input
              label="Sódio (opcional)"
              type="number"
              step="0.1"
              min={0}
              unit="mg"
              value={sodiumMg}
              onChange={(e) => setSodiumMg(e.target.value)}
            />
          </div>

          {mode === 'perServing' && parsedDraft.preview?.data && (
            <div className={styles.previewBox}>
              Equivalente por 100 g:{' '}
              <strong>{formatNutrientValue(parsedDraft.preview.data.per100g.kcal, 'kcal')}</strong>{' '}
              · P: {formatNutrientValue(parsedDraft.preview.data.per100g.proteinG, 'g')} · C:{' '}
              {formatNutrientValue(parsedDraft.preview.data.per100g.carbsG, 'g')} · G:{' '}
              {formatNutrientValue(parsedDraft.preview.data.per100g.fatG, 'g')}
            </div>
          )}

          {parsedDraft.atwaterWarning && (
            <div className={styles.warningBox}>{parsedDraft.atwaterWarning}</div>
          )}

          <div className={styles.formActions}>
            <Button type="submit" disabled={saving}>
              {saving
                ? 'Salvando...'
                : editingId
                  ? 'Atualizar alimento'
                  : 'Salvar alimento personalizado'}
            </Button>
            {editingId && (
              <Button variant="ghost" onClick={resetForm}>
                Cancelar edição
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <div className={styles.listHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Meus alimentos cadastrados</h2>
            <p className={styles.sectionSubtitle}>
              Disponíveis imediatamente no Rastreador de Calorias com identificação clara de origem.
            </p>
          </div>
          <Input
            label="Filtrar meus alimentos"
            type="search"
            placeholder="Buscar por nome, marca ou categoria..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {foods.length === 0 ? (
          <p className={styles.empty}>
            Nenhum alimento personalizado cadastrado ainda. Use o formulário ao lado para adicionar
            itens fora da Tabela TACO.
          </p>
        ) : (
          <div className={styles.list}>
            {foods.map((food) => (
              <div key={food.id} className={styles.itemCard}>
                <div className={styles.itemTop}>
                  <div>
                    <div className={styles.itemName}>{food.name}</div>
                    {food.brandOrNotes && (
                      <div className={styles.itemBrand}>{food.brandOrNotes}</div>
                    )}
                  </div>
                  <div className={styles.itemActions}>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Editar ${food.name}`}
                      onClick={() => handleStartEdit(food)}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Excluir ${food.name}`}
                      onClick={() => handleDelete(food)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div className={styles.badges}>
                  <Badge variant="warning">Personalizado</Badge>
                  <Badge variant="neutral">{food.category}</Badge>
                  {food.servingGrams !== null && (
                    <Badge variant="brand">
                      {food.servingLabel ?? '1 porção'} ({food.servingGrams} g)
                    </Badge>
                  )}
                </div>

                <p className={styles.macroLine}>
                  <strong>Por 100 g:</strong> {formatNutrientValue(food.per100g.kcal, 'kcal')} · P:{' '}
                  {formatNutrientValue(food.per100g.proteinG, 'g')} · C:{' '}
                  {formatNutrientValue(food.per100g.carbsG, 'g')} · G:{' '}
                  {formatNutrientValue(food.per100g.fatG, 'g')}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
