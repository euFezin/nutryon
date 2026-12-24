import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CalorieTrackerError,
  CalorieTrackerService,
} from '@/application/CalorieTrackerService';
import { CustomFoodError, CustomFoodService } from '@/application/CustomFoodService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import {
  Badge,
  Button,
  buttonClassName,
  Card,
  ConfirmInline,
  Input,
  Modal,
  Select,
  useToast,
} from '@/components/ui';
import {
  CUSTOM_FOOD_CATEGORIES,
  getAtwaterDiscrepancyWarning,
  validateAndNormalizeCustomFood,
  type CustomFoodEntryMode,
} from '@/domain/tracker/customFoodValidators';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type { CustomFood, FoodUnit, MealSection } from '@/domain/types';
import { scrollToElement } from '@/utils/scrollToElement';
import styles from './CustomFoodsSection.module.css';

export interface CustomFoodsSectionProps {
  onCountChange?: (count: number) => void;
  initialName?: string;
  initialCategory?: string;
  initialMode?: CustomFoodEntryMode;
  initialServingLabel?: string;
  initialServingGrams?: string;
}

const CATEGORY_OPTIONS = CUSTOM_FOOD_CATEGORIES.map((cat) => ({
  value: cat,
  label: cat,
}));

const UNIT_OPTIONS: Array<{ value: FoodUnit; label: string }> = [
  { value: 'g', label: 'Gramas (g)' },
  { value: 'ml', label: 'Mililitros (ml)' },
];

function resolveInitialCategory(candidate?: string): string {
  if (
    candidate &&
    (CUSTOM_FOOD_CATEGORIES as readonly string[]).includes(candidate)
  ) {
    return candidate;
  }
  return CUSTOM_FOOD_CATEGORIES[0];
}

function parseNumber(raw: string): number {
  return Number(raw.replace(',', '.'));
}

export function CustomFoodsSection({
  onCountChange,
  initialName,
  initialCategory,
  initialMode,
  initialServingLabel,
  initialServingGrams,
}: CustomFoodsSectionProps) {
  const { user } = useAuth();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const service = useMemo(
    () => new CustomFoodService(repositories.customFoods),
    [repositories.customFoods],
  );
  const trackerService = useMemo(
    () =>
      new CalorieTrackerService(
        repositories.mealLogs,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
        repositories.aiCatalog,
        repositories.tnibCatalog,
      ),
    [
      repositories.mealLogs,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
      repositories.aiCatalog,
      repositories.tnibCatalog,
    ],
  );

  const [foods, setFoods] = useState<CustomFood[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [todayMeals, setTodayMeals] = useState<MealSection[]>([]);
  const [loggingFood, setLoggingFood] = useState<CustomFood | null>(null);
  const [logMealId, setLogMealId] = useState('meal-breakfast');
  const [logGrams, setLogGrams] = useState('100');
  const [logError, setLogError] = useState<string | null>(null);
  const [loggingSubmitting, setLoggingSubmitting] = useState(false);
  const [diaryAddedNotice, setDiaryAddedNotice] = useState<string | null>(null);

  const [mode, setMode] = useState<CustomFoodEntryMode>(
    initialMode === 'perServing' ? 'perServing' : 'per100g',
  );
  const [unit, setUnit] = useState<FoodUnit>('g');
  const [name, setName] = useState(initialName ?? '');
  const [brandOrNotes, setBrandOrNotes] = useState('');
  const [category, setCategory] = useState<string>(resolveInitialCategory(initialCategory));
  const [servingLabel, setServingLabel] = useState(initialServingLabel ?? '');
  const [servingGrams, setServingGrams] = useState(initialServingGrams ?? '');
  const [kcal, setKcal] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [fiberG, setFiberG] = useState('');
  const [sodiumMg, setSodiumMg] = useState('');
  const [sugarG, setSugarG] = useState('');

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

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    async function loadTodayMeals() {
      const log = await trackerService.getDailyLog(user!.id, toLocalISODate());
      if (!mounted) return;
      setTodayMeals(log.meals);
      setLogMealId((prev) =>
        log.meals.some((m) => m.id === prev) ? prev : (log.meals[0]?.id ?? 'meal-breakfast'),
      );
    }
    void loadTodayMeals();
    return () => {
      mounted = false;
    };
  }, [trackerService, user]);

  function openLogModal(food: CustomFood) {
    setLoggingFood(food);
    setLogGrams(food.servingGrams !== null ? String(food.servingGrams) : '100');
    setLogError(null);
  }

  async function handleConfirmLogToDiary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !loggingFood) return;
    setLogError(null);
    setLoggingSubmitting(true);
    try {
      const parsed = parseNumber(logGrams);
      const updated = await trackerService.addFoodToMeal(
        user.id,
        toLocalISODate(),
        logMealId,
        loggingFood.id,
        parsed,
        'custom',
      );
      const meal = updated.meals.find((m) => m.id === logMealId);
      const loggingUnit = resolveFoodUnit(loggingFood);
      setDiaryAddedNotice(
        `${loggingFood.name} (${parsed} ${loggingUnit}) adicionado em ${meal?.name ?? 'sua refeição'} de hoje.`,
      );
      setLoggingFood(null);
    } catch (err) {
      setLogError(
        err instanceof CalorieTrackerError
          ? err.message
          : 'Não foi possível adicionar o alimento ao diário.',
      );
    } finally {
      setLoggingSubmitting(false);
    }
  }

  function resetForm() {
    setEditingId(null);
    setMode('per100g');
    setUnit('g');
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
    setSugarG('');
  }

  const parsedDraft = useMemo(() => {
    const k = parseNumber(kcal);
    const p = parseNumber(proteinG);
    const c = parseNumber(carbsG);
    const f = parseNumber(fatG);
    const sg = servingGrams.trim() !== '' ? parseNumber(servingGrams) : null;
    const fib = fiberG.trim() !== '' ? parseNumber(fiberG) : null;
    const sod = sodiumMg.trim() !== '' ? parseNumber(sodiumMg) : null;
    const sug = sugarG.trim() !== '' ? parseNumber(sugarG) : null;

    const preview =
      name.trim().length >= 2 && kcal.trim() !== ''
        ? validateAndNormalizeCustomFood({
            name,
            brandOrNotes,
            category,
            unit,
            mode,
            servingLabel,
            servingGrams: sg,
            kcal: k,
            proteinG: p,
            carbsG: c,
            fatG: f,
            fiberG: fib,
            sodiumMg: sod,
            sugarG: sug,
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
    sugarG,
    unit,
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
        unit,
        mode,
        servingLabel,
        servingGrams: servingGrams.trim() !== '' ? parseNumber(servingGrams) : null,
        kcal: parseNumber(kcal),
        proteinG: parseNumber(proteinG),
        carbsG: parseNumber(carbsG),
        fatG: parseNumber(fatG),
        fiberG: fiberG.trim() !== '' ? parseNumber(fiberG) : null,
        sodiumMg: sodiumMg.trim() !== '' ? parseNumber(sodiumMg) : null,
        sugarG: sugarG.trim() !== '' ? parseNumber(sugarG) : null,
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
    const resolvedUnit = resolveFoodUnit(food);
    setEditingId(food.id);
    setMode('per100g');
    setUnit(resolvedUnit);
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
    setSugarG(
      food.per100g.sugarG !== undefined && food.per100g.sugarG !== null
        ? String(food.per100g.sugarG)
        : '',
    );
    setError(null);
    setStatusMessage(`Editando "${food.name}" (valores normalizados por 100 ${resolvedUnit}).`);
    scrollToElement(formCardRef.current, 'start');
    const nameInput = formCardRef.current?.querySelector<HTMLInputElement>('input');
    nameInput?.focus({ preventScroll: true });
  }

  function handleDuplicate(food: CustomFood) {
    const resolvedUnit = resolveFoodUnit(food);
    setEditingId(null);
    setMode('per100g');
    setUnit(resolvedUnit);
    setName(`${food.name} (cópia)`);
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
    setSugarG(
      food.per100g.sugarG !== undefined && food.per100g.sugarG !== null
        ? String(food.per100g.sugarG)
        : '',
    );
    setError(null);
    setStatusMessage(`Duplicando "${food.name}". Ajuste os dados e clique em Salvar alimento.`);
    scrollToElement(formCardRef.current, 'start');
    const nameInput = formCardRef.current?.querySelector<HTMLInputElement>('input');
    nameInput?.focus({ preventScroll: true });
  }

  async function handleDelete(food: CustomFood) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      await service.delete(user.id, food.id);
      if (editingId === food.id) resetForm();
      await loadFoods();
      const msg = `Alimento "${food.name}" excluído. Registros anteriores do diário preservam os valores salvos.`;
      setStatusMessage(msg);
      showToast({ message: `Alimento "${food.name}" excluído.`, tone: 'info' });
    } catch (err) {
      setError(err instanceof CustomFoodError ? err.message : 'Erro ao excluir alimento.');
    }
  }

  return (
    <div className={styles.layout}>
      <div ref={formCardRef}>
      <Card>
        <h2 className={styles.sectionTitle}>
          {editingId ? 'Editar alimento personalizado' : 'Cadastrar alimento personalizado'}
        </h2>
        <p className={styles.sectionSubtitle}>
          Cadastre itens que não constam nas tabelas oficiais TACO e TBCA/USP. Os registros
          oficiais nunca são alterados.
        </p>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {!editingId && initialName && initialMode === 'perServing' && (
            <div className={styles.alertWarning} role="note">
              Identificação e porção sugeridas pré-preenchidas. Informe calorias, proteínas,
              carboidratos e gorduras exatamente como constam no rótulo do seu produto.
            </div>
          )}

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
              Informar por 100 {unit}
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
            placeholder={unit === 'ml' ? 'Ex.: Suco verde natural' : 'Ex.: Whey Protein Concentrado'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className={styles.grid3}>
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
            <Select
              label="Unidade de medida"
              value={unit}
              onChange={(e) => setUnit(e.target.value === 'ml' ? 'ml' : 'g')}
              options={UNIT_OPTIONS}
            />
          </div>

          <div className={styles.grid2}>
            <Input
              label={
                mode === 'perServing' ? 'Descrição da porção' : 'Porção de referência (opcional)'
              }
              placeholder={unit === 'ml' ? 'Ex.: 1 copo, 1 garrafa' : 'Ex.: 1 scoop, 1 fatia, 1 pote'}
              value={servingLabel}
              onChange={(e) => setServingLabel(e.target.value)}
            />
            <Input
              label={
                mode === 'perServing'
                  ? unit === 'ml'
                    ? 'Volume da porção'
                    : 'Peso da porção'
                  : unit === 'ml'
                    ? 'Volume da porção (opcional)'
                    : 'Peso da porção (opcional)'
              }
              type="number"
              step="0.5"
              min={1}
              max={2000}
              unit={unit}
              placeholder={unit === 'ml' ? 'Ex.: 200' : 'Ex.: 30'}
              value={servingGrams}
              onChange={(e) => setServingGrams(e.target.value)}
              required={mode === 'perServing'}
            />
          </div>

          <div className={styles.grid2}>
            <Input
              label={
                mode === 'perServing' ? 'Calorias (por porção)' : `Calorias (por 100 ${unit})`
              }
              type="number"
              step="0.1"
              min={0}
              unit="kcal"
              value={kcal}
              onChange={(e) => setKcal(e.target.value)}
              required
            />
            <Input
              label={
                mode === 'perServing' ? 'Proteínas (por porção)' : `Proteínas (por 100 ${unit})`
              }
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
                mode === 'perServing'
                  ? 'Carboidratos (por porção)'
                  : `Carboidratos (por 100 ${unit})`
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
              label={
                mode === 'perServing' ? 'Gorduras (por porção)' : `Gorduras (por 100 ${unit})`
              }
              type="number"
              step="0.1"
              min={0}
              unit="g"
              value={fatG}
              onChange={(e) => setFatG(e.target.value)}
              required
            />
          </div>

          <div className={styles.grid3}>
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
            <Input
              label="Açúcares totais (opcional)"
              type="number"
              step="0.1"
              min={0}
              unit="g"
              value={sugarG}
              onChange={(e) => setSugarG(e.target.value)}
            />
          </div>

          {mode === 'perServing' && parsedDraft.preview?.data && (
            <div className={styles.previewBox}>
              Equivalente por 100 {unit}:{' '}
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
      </div>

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

        {diaryAddedNotice && (
          <div className={styles.alertSuccess} role="status" style={{ marginBottom: 'var(--space-3)' }}>
            <span>{diaryAddedNotice}</span>{' '}
            <Link to="/rastreador" className={buttonClassName({ variant: 'secondary', size: 'sm' })}>
              Ver no Rastreador
            </Link>
          </div>
        )}

        {foods.length === 0 ? (
          <p className={styles.empty}>
            Nenhum alimento personalizado cadastrado ainda. Preencha o formulário de cadastro para
            adicionar seus próprios alimentos fora das tabelas TACO e TBCA/USP.
          </p>
        ) : (
          <div className={styles.list}>
            {foods.map((food) => {
              const foodUnit = resolveFoodUnit(food);
              return (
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
                      aria-label={`Adicionar ${food.name} ao diário de hoje`}
                      onClick={() => openLogModal(food)}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Registrar hoje
                    </Button>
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
                      variant="secondary"
                      aria-label={`Duplicar ${food.name}`}
                      onClick={() => handleDuplicate(food)}
                    >
                      <Copy size={14} aria-hidden="true" />
                      Duplicar
                    </Button>
                    <ConfirmInline
                      triggerLabel={`Excluir ${food.name}`}
                      triggerContent={<Trash2 size={14} aria-hidden="true" />}
                      onConfirm={() => handleDelete(food)}
                    />
                  </div>
                </div>

                <div className={styles.badges}>
                  <Badge variant="warning">Personalizado</Badge>
                  <Badge variant="neutral">{food.category}</Badge>
                  {food.servingGrams !== null && (
                    <Badge variant="brand">
                      {food.servingLabel ?? '1 porção'} ({food.servingGrams} {foodUnit})
                    </Badge>
                  )}
                </div>

                <p className={styles.macroLine}>
                  <strong>Por 100 {foodUnit}:</strong> {formatNutrientValue(food.per100g.kcal, 'kcal')} · P:{' '}
                  {formatNutrientValue(food.per100g.proteinG, 'g')} · C:{' '}
                  {formatNutrientValue(food.per100g.carbsG, 'g')} · G:{' '}
                  {formatNutrientValue(food.per100g.fatG, 'g')}
                </p>
                {(food.per100g.fiberG !== null ||
                  food.per100g.sodiumMg !== null ||
                  (food.per100g.sugarG !== undefined && food.per100g.sugarG !== null)) && (
                  <p className={styles.microLine}>
                    {[
                      food.per100g.fiberG !== null
                        ? `Fibras: ${formatNutrientValue(food.per100g.fiberG, 'g')}`
                        : null,
                      food.per100g.sodiumMg !== null
                        ? `Sódio: ${formatNutrientValue(food.per100g.sodiumMg, 'mg')}`
                        : null,
                      food.per100g.sugarG !== undefined && food.per100g.sugarG !== null
                        ? `Açúcares: ${formatNutrientValue(food.per100g.sugarG, 'g')}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
              );
            })}
          </div>
        )}
      </Card>

      {loggingFood && (
        <Modal
          title={`Adicionar "${loggingFood.name}" hoje`}
          subtitle="O alimento será registrado diretamente no seu Rastreador de Calorias de hoje."
          size="sm"
          mobileMode="sheet"
          closeLabel="Fechar janela de registro no diário"
          onClose={() => setLoggingFood(null)}
        >
          <form className={styles.form} onSubmit={handleConfirmLogToDiary} noValidate>
            {logError && (
              <div className={styles.alertError} role="alert">
                {logError}
              </div>
            )}
            <Select
              label="Refeição de hoje"
              value={logMealId}
              onChange={(e) => setLogMealId(e.target.value)}
              options={todayMeals.map((m) => ({ value: m.id, label: m.name }))}
            />
            <Input
              label="Quantidade consumida"
              type="number"
              min={1}
              max={5000}
              step="1"
              unit={resolveFoodUnit(loggingFood)}
              value={logGrams}
              onChange={(e) => setLogGrams(e.target.value)}
              required
            />
            <div className={styles.formActions}>
              <Button type="submit" disabled={loggingSubmitting}>
                {loggingSubmitting ? 'Adicionando...' : 'Adicionar ao diário'}
              </Button>
              <Button variant="secondary" onClick={() => setLoggingFood(null)}>
                Cancelar
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
