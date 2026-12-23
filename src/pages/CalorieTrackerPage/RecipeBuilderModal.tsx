import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowLeft, ChefHat, Flame, Minus, Plus, Trash2, X } from 'lucide-react';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import type { FavoriteFoodService } from '@/application/FavoriteFoodService';
import { SavedMealError, SavedMealService } from '@/application/SavedMealService';
import { Button, Input, useToast } from '@/components/ui';
import { calculateFoodHealthScore } from '@/domain/food/foodHealthScore';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  calculateRecipePerServingTotals,
  calculateSavedMealItemNutrients,
  catalogFoodToSnapshotPer100g,
  MAX_RECIPE_YIELD_SERVINGS,
  MIN_SAVED_MEAL_NAME_LENGTH,
  resolveRecipeYieldServings,
  validateSavedMealDraft,
} from '@/domain/tracker/savedMealUtils';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
  FoodSource,
  FoodUnit,
  NutrientSnapshotPer100g,
  SavedMeal,
} from '@/domain/types';
import { useModalBackHistory } from '@/hooks/useModalBackHistory';
import { registerBlockingOverlay } from '@/shared/modalPresence';
import { AddFoodModal, type AddFoodBatchItem } from './AddFoodModal';
import styles from './RecipeBuilderModal.module.css';

interface RecipeIngredientDraft {
  localId: string;
  foodId: string;
  foodSource: FoodSource;
  foodName: string;
  unit: FoodUnit;
  gramsInput: string;
  snapshotPer100g: NutrientSnapshotPer100g;
}

export interface RecipeBuilderModalProps {
  userId: string;
  initialRecipe?: SavedMeal | null;
  trackerService: CalorieTrackerService;
  savedMealService: SavedMealService;
  favoriteService?: FavoriteFoodService;
  onSaved: (recipe: SavedMeal, isEdit: boolean) => Promise<void>;
  onClose: () => void;
}

export function RecipeBuilderModal({
  userId,
  initialRecipe = null,
  trackerService,
  savedMealService,
  favoriteService,
  onSaved,
  onClose,
}: RecipeBuilderModalProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(initialRecipe);

  const [step, setStep] = useState<1 | 2>(1);
  const [previewScope, setPreviewScope] = useState<'serving' | 'whole'>('serving');
  const [name, setName] = useState(initialRecipe?.name ?? '');
  const [notes, setNotes] = useState(initialRecipe?.notes ?? '');
  const [yieldServings, setYieldServings] = useState<number>(() =>
    resolveRecipeYieldServings(initialRecipe?.yieldServings),
  );
  const [ingredients, setIngredients] = useState<RecipeIngredientDraft[]>(() =>
    (initialRecipe?.items ?? []).map((item) => ({
      localId: item.id,
      foodId: item.foodId,
      foodSource: item.foodSource,
      foodName: item.foodName,
      unit: resolveFoodUnit({ name: item.foodName, source: item.foodSource, unit: item.unit }),
      gramsInput: String(item.grams),
      snapshotPer100g: item.snapshotPer100g,
    })),
  );

  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useModalBackHistory({
    active: !pickerOpen,
    onBack: () => {
      if (step === 2) {
        setStep(1);
        return;
      }
      onClose();
    },
  });

  useEffect(() => registerBlockingOverlay(), []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (pickerOpen) return;
      if (event.key === 'Escape') {
        if (step === 2) {
          setStep(1);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, pickerOpen, step]);

  const parsedItemsForCalc = useMemo(
    () =>
      ingredients.map((item) => {
        const parsed = Number(item.gramsInput.replace(',', '.'));
        return {
          grams: Number.isFinite(parsed) && parsed > 0 ? parsed : 0,
          snapshotPer100g: item.snapshotPer100g,
        };
      }),
    [ingredients],
  );

  const breakdown = useMemo(
    () => calculateRecipePerServingTotals(parsedItemsForCalc, yieldServings),
    [parsedItemsForCalc, yieldServings],
  );

  const syntheticFoodForHealthScore = useMemo<CatalogFood>(() => {
    const safeTotalGrams = breakdown.totalGrams > 0 ? breakdown.totalGrams : 100;
    const factor100 = 100 / safeTotalGrams;
    const totals = breakdown.totals;
    return {
      id: initialRecipe?.id ?? 'recipe-preview',
      source: 'custom',
      tacoCode: null,
      tbcaCode: null,
      name: name.trim() || 'Receita',
      category: 'Receitas caseiras',
      preparation: null,
      brandOrNotes: null,
      unit: 'g',
      servingGrams: breakdown.perServingGrams > 0 ? breakdown.perServingGrams : 100,
      servingLabel: '1 porção',
      per100g: {
        kcal: Math.round(totals.kcal * factor100 * 10) / 10,
        proteinG: Math.round(totals.proteinG * factor100 * 10) / 10,
        carbsG: Math.round(totals.carbsG * factor100 * 10) / 10,
        fatG: Math.round(totals.fatG * factor100 * 10) / 10,
        fiberG:
          totals.fiberG !== null ? Math.round(totals.fiberG * factor100 * 10) / 10 : null,
        sodiumMg:
          totals.sodiumMg !== null ? Math.round(totals.sodiumMg * factor100 * 10) / 10 : null,
        sugarG:
          totals.sugarG !== null ? Math.round(totals.sugarG * factor100 * 10) / 10 : null,
        calciumMg: null,
        ironMg: null,
        cholesterolMg: null,
        saturatedFatG: null,
      },
    };
  }, [breakdown, initialRecipe?.id, name]);

  const healthScore = useMemo(
    () => calculateFoodHealthScore(syntheticFoodForHealthScore),
    [syntheticFoodForHealthScore],
  );

  const activeMetrics =
    yieldServings > 1 && previewScope === 'serving' ? breakdown.perServing : breakdown.totals;
  const activeWeightGrams =
    yieldServings > 1 && previewScope === 'serving'
      ? breakdown.perServingGrams
      : breakdown.totalGrams;

  async function handleAppendFood(
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    food: CatalogFood,
  ) {
    setIngredients((prev) => [
      ...prev,
      {
        localId: crypto.randomUUID(),
        foodId,
        foodSource,
        foodName: food.name,
        unit: resolveFoodUnit(food),
        gramsInput: String(grams),
        snapshotPer100g: catalogFoodToSnapshotPer100g(food),
      },
    ]);
    setError(null);
  }

  async function handleAppendBatch(items: AddFoodBatchItem[]) {
    setIngredients((prev) => [
      ...prev,
      ...items.map((item) => ({
        localId: crypto.randomUUID(),
        foodId: item.foodId,
        foodSource: item.foodSource,
        foodName: item.food.name,
        unit: resolveFoodUnit(item.food),
        gramsInput: String(item.grams),
        snapshotPer100g: catalogFoodToSnapshotPer100g(item.food),
      })),
    ]);
    setError(null);
  }

  function handleChangeGrams(localId: string, nextValue: string) {
    setIngredients((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, gramsInput: nextValue } : item)),
    );
  }

  function handleRemoveIngredient(localId: string) {
    setIngredients((prev) => prev.filter((item) => item.localId !== localId));
  }

  function buildDraftPayload() {
    return {
      name,
      notes: notes.trim() || null,
      kind: 'recipe' as const,
      yieldServings,
      items: ingredients.map((item) => ({
        foodId: item.foodId,
        foodSource: item.foodSource,
        grams: Number(item.gramsInput.replace(',', '.')),
        fallbackFoodName: item.foodName,
        fallbackSnapshotPer100g: item.snapshotPer100g,
      })),
    };
  }

  function handleAdvanceToPreview() {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (cleanName.length < MIN_SAVED_MEAL_NAME_LENGTH) {
      setError(`O nome da receita deve ter pelo menos ${MIN_SAVED_MEAL_NAME_LENGTH} caracteres.`);
      return;
    }
    const check = validateSavedMealDraft(buildDraftPayload());
    if (check.error) {
      setError(check.error);
      return;
    }
    setError(null);
    setPreviewScope(yieldServings > 1 ? 'serving' : 'whole');
    setStep(2);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      handleAdvanceToPreview();
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const payload = buildDraftPayload();
      const saved =
        isEditing && initialRecipe
          ? await savedMealService.update(userId, initialRecipe.id, payload)
          : await savedMealService.create(userId, payload);

      await onSaved(saved, isEditing);
      showToast({
        message: isEditing
          ? `Receita "${saved.name}" atualizada.`
          : `Receita "${saved.name}" criada!`,
        tone: 'success',
      });
      onClose();
    } catch (err) {
      setError(err instanceof SavedMealError ? err.message : 'Não foi possível salvar a receita.');
      setSaving(false);
    }
  }

  return (
    <>
      <div
        className={styles.overlay}
        role="dialog"
        aria-modal="true"
        aria-hidden={pickerOpen}
        aria-labelledby="recipe-builder-modal-title"
        style={
          step === 2
            ? ({
                '--health-glow-rgb': healthScore.glowRgb,
                '--health-accent': healthScore.accentColor,
              } as CSSProperties)
            : undefined
        }
      >
        {step === 2 && <div className={styles.detailGlowBackdrop} aria-hidden="true" />}

        <form className={styles.sheet} onSubmit={handleSubmit} noValidate>
          {step === 1 ? (
            <>
              <header className={styles.topBar}>
                <div
                  className={styles.progressTrack}
                  role="group"
                  aria-label="Etapas da receita"
                >
                  <span className={`${styles.progressSeg} ${styles.progressSegActive}`} />
                  <span className={styles.progressSeg} />
                </div>

                <button
                  type="button"
                  className={styles.circleBtn}
                  aria-label="Fechar criador de receita"
                  onClick={onClose}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </header>

              <div className={styles.scrollBody}>
                <h2 id="recipe-builder-modal-title" className={styles.pageTitle}>
                  {isEditing ? 'Editar receita' : 'Criar uma receita'}
                </h2>

                {error && (
                  <div className={styles.alertError} role="alert">
                    {error}
                  </div>
                )}

                <Input
                  label="Nome da receita"
                  placeholder="Ex.: Panqueca proteica de banana, Bolo de aveia..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                  required
                />

                <div className={styles.yieldBlock}>
                  <span className={styles.yieldLabel}>Rendimento</span>
                  <div className={styles.yieldStepperRow} role="group" aria-label="Rendimento em porções">
                    <button
                      type="button"
                      className={styles.yieldCircleBtn}
                      aria-label="Diminuir rendimento"
                      disabled={yieldServings <= 1}
                      onClick={() => setYieldServings((prev) => Math.max(1, prev - 1))}
                    >
                      <Minus size={20} aria-hidden="true" />
                    </button>

                    <div className={styles.yieldValueWrap} aria-live="polite">
                      <strong className={styles.yieldBigNum}>{yieldServings}</strong>
                      <span className={styles.yieldUnitLabel}>
                        {yieldServings === 1 ? 'porção' : 'porções'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={styles.yieldCircleBtn}
                      aria-label="Aumentar rendimento"
                      disabled={yieldServings >= MAX_RECIPE_YIELD_SERVINGS}
                      onClick={() =>
                        setYieldServings((prev) => Math.min(MAX_RECIPE_YIELD_SERVINGS, prev + 1))
                      }
                    >
                      <Plus size={20} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <Input
                  label="Modo de preparo ou observação (opcional)"
                  placeholder="Ex.: Assar por 15 min..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <div className={styles.ingredientsHeader}>
                  <div className={styles.ingredientsTitleGroup}>
                    <ChefHat size={17} className={styles.ingredientsIcon} aria-hidden="true" />
                    <strong className={styles.ingredientsHeading}>
                      Ingredientes ({ingredients.length})
                    </strong>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setPickerOpen(true)}
                  >
                    <Plus size={15} aria-hidden="true" />
                    Adicionar ingrediente
                  </Button>
                </div>

                {ingredients.length > 0 && (
                  <div
                    className={styles.ingredientsList}
                    role="list"
                    aria-label="Ingredientes da receita"
                  >
                    {ingredients.map((item) => {
                      const parsedGrams = Number(item.gramsInput.replace(',', '.'));
                      const validGrams =
                        Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 0;
                      const itemTotals = calculateSavedMealItemNutrients({
                        grams: validGrams,
                        snapshotPer100g: item.snapshotPer100g,
                      });
                      const display = formatFoodDisplay({
                        name: item.foodName,
                        source: item.foodSource,
                      });

                      return (
                        <div key={item.localId} className={styles.ingredientCard} role="listitem">
                          <div className={styles.ingredientLeft}>
                            <strong className={styles.ingredientName}>{display.primaryName}</strong>
                            <span className={styles.ingredientSub}>
                              {Math.round(itemTotals.kcal)} kcal · P:{' '}
                              {formatNutrientValue(itemTotals.proteinG, 'g')} · C:{' '}
                              {formatNutrientValue(itemTotals.carbsG, 'g')} · G:{' '}
                              {formatNutrientValue(itemTotals.fatG, 'g')}
                            </span>
                          </div>

                          <div className={styles.ingredientRight}>
                            <div className={styles.gramsBox}>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={1}
                                max={5000}
                                step="1"
                                aria-label={`Quantidade de ${display.primaryName} em ${item.unit}`}
                                className={styles.gramsInput}
                                value={item.gramsInput}
                                onChange={(e) => handleChangeGrams(item.localId, e.target.value)}
                              />
                              <span className={styles.unitTag}>{item.unit}</span>
                            </div>

                            <button
                              type="button"
                              className={styles.removeCircleBtn}
                              aria-label={`Remover ${display.primaryName} da receita`}
                              onClick={() => handleRemoveIngredient(item.localId)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <footer className={styles.footerActions}>
                <Button type="button" variant="secondary" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="button" onClick={handleAdvanceToPreview}>
                  Próximo
                </Button>
              </footer>
            </>
          ) : (
            <>
              <div className={styles.previewScrollBody}>
                <div className={styles.healthHero}>
                  <div className={styles.healthHeroTopBar}>
                    <button
                      type="button"
                      className={styles.circleBtn}
                      aria-label="Voltar para ingredientes"
                      onClick={() => {
                        setError(null);
                        setStep(1);
                      }}
                    >
                      <ArrowLeft size={17} aria-hidden="true" />
                    </button>

                    <span className={styles.healthHeroEyebrow}>Prévia da receita</span>

                    <button
                      type="button"
                      className={styles.circleBtn}
                      aria-label="Fechar criador de receita"
                      onClick={onClose}
                    >
                      <X size={17} aria-hidden="true" />
                    </button>
                  </div>

                  <div className={styles.healthRingWrap}>
                    <svg className={styles.healthRingSvg} viewBox="0 0 96 96" aria-hidden="true">
                      <circle cx={48} cy={48} r={38} className={styles.healthRingTrack} />
                      {healthScore.score !== null && (
                        <circle
                          cx={48}
                          cy={48}
                          r={38}
                          className={styles.healthRingProgress}
                          stroke={healthScore.accentColor}
                          strokeDasharray={2 * Math.PI * 38}
                          strokeDashoffset={
                            2 * Math.PI * 38 * (1 - Math.max(0, Math.min(100, healthScore.score)) / 100)
                          }
                          transform="rotate(-90 48 48)"
                        />
                      )}
                    </svg>
                    <strong className={styles.healthScoreNumber}>
                      {healthScore.score !== null ? healthScore.score : '—'}
                    </strong>
                  </div>

                  <strong className={styles.healthScoreLabel}>{healthScore.label}</strong>

                  {healthScore.tags.length > 0 && (
                    <div className={styles.healthTagsRow}>
                      {healthScore.tags.map((tag) => (
                        <span key={tag} className={styles.healthTagPill}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.detailBodyPad}>
                  {error && (
                    <div className={styles.alertError} role="alert">
                      {error}
                    </div>
                  )}

                  <div className={styles.previewTitleSection}>
                    <h2 id="recipe-builder-modal-title" className={styles.previewTitle}>
                      {name.trim()}
                    </h2>
                    <span className={styles.previewSubtitle}>
                      {yieldServings} {yieldServings === 1 ? 'porção' : 'porções'} ·{' '}
                      {ingredients.length}{' '}
                      {ingredients.length === 1 ? 'ingrediente' : 'ingredientes'} ·{' '}
                      {formatNutrientValue(activeWeightGrams, 'g')}
                    </span>
                  </div>

                  {yieldServings > 1 && (
                    <div className={styles.portionStripTop}>
                      <span className={styles.portionStripTitle}>Visualização</span>
                      <div className={styles.portionModeSwitch} role="group" aria-label="Escala da prévia">
                        <button
                          type="button"
                          aria-pressed={previewScope === 'serving'}
                          className={`${styles.portionModeBtn} ${
                            previewScope === 'serving' ? styles.portionModeBtnActive : ''
                          }`}
                          onClick={() => setPreviewScope('serving')}
                        >
                          1 porção (1/{yieldServings})
                        </button>
                        <button
                          type="button"
                          aria-pressed={previewScope === 'whole'}
                          className={`${styles.portionModeBtn} ${
                            previewScope === 'whole' ? styles.portionModeBtnActive : ''
                          }`}
                          onClick={() => setPreviewScope('whole')}
                        >
                          Receita inteira
                        </button>
                      </div>
                    </div>
                  )}

                  <div className={styles.nutritionHeroCard}>
                    <div className={styles.nutritionEnergyCol}>
                      <Flame size={20} aria-hidden="true" className={styles.nutritionFlameIcon} />
                      <strong className={styles.nutritionEnergyValue}>
                        {Math.round(activeMetrics.kcal).toLocaleString('pt-BR')}
                      </strong>
                      <span className={styles.nutritionEnergyUnit}>kcal</span>
                      <span className={styles.nutritionEnergyLabel}>
                        {yieldServings > 1 && previewScope === 'serving'
                          ? 'Por 1 porção'
                          : 'Calorias totais'}
                      </span>
                    </div>

                    <div className={styles.nutritionBarsCol}>
                      {[
                        {
                          label: 'Proteína',
                          val: activeMetrics.proteinG,
                          refMax: 50,
                          fillClass: styles.barFillProtein,
                        },
                        {
                          label: 'Carboidratos',
                          val: activeMetrics.carbsG,
                          refMax: 80,
                          fillClass: styles.barFillCarbs,
                        },
                        {
                          label: 'Gorduras',
                          val: activeMetrics.fatG,
                          refMax: 30,
                          fillClass: styles.barFillFat,
                        },
                        {
                          label: 'Fibra',
                          val: activeMetrics.fiberG ?? 0,
                          refMax: 15,
                          fillClass: styles.barFillFiber,
                        },
                      ].map((row) => {
                        const pct = Math.min(100, Math.round((row.val / row.refMax) * 100));
                        return (
                          <div key={row.label} className={styles.nutriBarItem}>
                            <div className={styles.nutriBarTop}>
                              <span className={styles.nutriBarLabel}>{row.label}</span>
                              <strong className={styles.nutriBarValue}>
                                {formatNutrientValue(row.val, 'g')}
                              </strong>
                            </div>
                            <div className={styles.nutriBarTrack}>
                              <div
                                className={`${styles.nutriBarFill} ${row.fillClass}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className={styles.subNutrientsGrid}>
                    <div className={styles.subNutrientCard}>
                      <span className={styles.subNutrientLabel}>Peso</span>
                      <strong className={styles.subNutrientValue}>
                        {formatNutrientValue(activeWeightGrams, 'g')}
                      </strong>
                    </div>
                    <div className={styles.subNutrientCard}>
                      <span className={styles.subNutrientLabel}>Açúcares</span>
                      <strong className={styles.subNutrientValue}>
                        {activeMetrics.sugarG !== null
                          ? formatNutrientValue(activeMetrics.sugarG, 'g')
                          : '—'}
                      </strong>
                    </div>
                    <div className={styles.subNutrientCard}>
                      <span className={styles.subNutrientLabel}>Sódio</span>
                      <strong className={styles.subNutrientValue}>
                        {activeMetrics.sodiumMg !== null
                          ? formatNutrientValue(activeMetrics.sodiumMg, 'mg')
                          : '—'}
                      </strong>
                    </div>
                  </div>

                  {notes.trim() && (
                    <div className={styles.notesCard}>
                      <span className={styles.notesLabel}>Preparo / Observação</span>
                      <p className={styles.notesText}>{notes.trim()}</p>
                    </div>
                  )}
                </div>
              </div>

              <footer className={styles.footerActions}>
                <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  <ChefHat size={16} aria-hidden="true" />
                  {saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Salvar receita'}
                </Button>
              </footer>
            </>
          )}
        </form>
      </div>

      {pickerOpen && (
        <AddFoodModal
          userId={userId}
          mealName={name.trim() || 'receita'}
          trackerService={trackerService}
          favoriteService={favoriteService}
          hideRecipesFilter
          nested
          onConfirm={handleAppendFood}
          onConfirmBatch={handleAppendBatch}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
