import { useMemo, useRef, useState, type FormEvent } from 'react';
import { BookmarkPlus, ChefHat, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import type { FavoriteFoodService } from '@/application/FavoriteFoodService';
import { SavedMealError, SavedMealService } from '@/application/SavedMealService';
import { Badge, Button, Card, ConfirmInline, Input, Select, useToast } from '@/components/ui';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  calculateRecipeBreakdown,
  calculateSavedMealItemNutrients,
  calculateSavedMealTotals,
  catalogFoodToSnapshotPer100g,
  MAX_RECIPE_YIELD_SERVINGS,
  resolveRecipeYieldServings,
} from '@/domain/tracker/savedMealUtils';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
  FoodSource,
  MealSection,
  NutrientSnapshotPer100g,
  SavedMeal,
} from '@/domain/types';
import { scrollToElement } from '@/utils/scrollToElement';
import { AddFoodModal, type AddFoodBatchItem } from './AddFoodModal';
import { RecipeBuilderModal } from './RecipeBuilderModal';
import styles from './SavedMealsSection.module.css';

interface DraftItem {
  localId: string;
  foodId: string;
  foodSource: FoodSource;
  foodName: string;
  gramsInput: string;
  snapshotPer100g: NutrientSnapshotPer100g;
}

export interface SavedMealsSectionProps {
  userId: string;
  savedMeals: SavedMeal[];
  dayMeals: MealSection[];
  selectedDateLabel: string;
  trackerService: CalorieTrackerService;
  savedMealService: SavedMealService;
  favoriteService?: FavoriteFoodService;
  onSavedMealsChanged: () => Promise<void>;
  onApplyToDay: (savedMealId: string, targetMealId: string, scaleFactor?: number) => Promise<void>;
}

export function SavedMealsSection({
  userId,
  savedMeals,
  dayMeals,
  selectedDateLabel,
  trackerService,
  savedMealService,
  favoriteService,
  onSavedMealsChanged,
  onApplyToDay,
}: SavedMealsSectionProps) {
  const { showToast } = useToast();
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [showAddFoodModal, setShowAddFoodModal] = useState(false);
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<SavedMeal | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [targetMealsBySavedId, setTargetMealsBySavedId] = useState<Record<string, string>>({});
  const [servingsByRecipeId, setServingsByRecipeId] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const defaultTargetMealId = dayMeals[0]?.id ?? 'meal-breakfast';

  const dayMealOptions = useMemo(
    () => dayMeals.map((meal) => ({ value: meal.id, label: meal.name })),
    [dayMeals],
  );

  const parsedDraftForTotals = useMemo(
    () =>
      draftItems.map((item) => {
        const parsed = Number(item.gramsInput.replace(',', '.'));
        return {
          grams: Number.isFinite(parsed) && parsed > 0 ? parsed : 0,
          snapshotPer100g: item.snapshotPer100g,
        };
      }),
    [draftItems],
  );

  const draftTotals = useMemo(
    () => calculateSavedMealTotals(parsedDraftForTotals),
    [parsedDraftForTotals],
  );

  const filteredMeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedMeals;
    return savedMeals.filter((meal) => {
      const haystack = `${meal.name} ${meal.notes ?? ''} ${meal.items.map((i) => i.foodName).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [savedMeals, searchQuery]);

  function resetForm() {
    setEditingId(null);
    setName('');
    setNotes('');
    setDraftItems([]);
    setError(null);
  }

  function startEdit(meal: SavedMeal) {
    if (meal.kind === 'recipe') {
      setEditingRecipe(meal);
      setRecipeModalOpen(true);
      return;
    }
    setEditingId(meal.id);
    setName(meal.name);
    setNotes(meal.notes ?? '');
    setDraftItems(
      meal.items.map((item) => ({
        localId: item.id,
        foodId: item.foodId,
        foodSource: item.foodSource,
        foodName: item.foodName,
        gramsInput: String(item.grams),
        snapshotPer100g: item.snapshotPer100g,
      })),
    );
    setError(null);
    scrollToElement(formCardRef.current, 'start');
    const nameInput = formCardRef.current?.querySelector<HTMLInputElement>('input');
    nameInput?.focus({ preventScroll: true });
  }

  async function handleAppendBatchToDraft(items: AddFoodBatchItem[]) {
    setDraftItems((prev) => [
      ...prev,
      ...items.map((item) => ({
        localId: crypto.randomUUID(),
        foodId: item.foodId,
        foodSource: item.foodSource,
        foodName: item.food.name,
        gramsInput: String(item.grams),
        snapshotPer100g: catalogFoodToSnapshotPer100g(item.food),
      })),
    ]);
  }

  async function handleAppendFoodToDraft(
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    food: CatalogFood,
  ) {
    setDraftItems((prev) => [
      ...prev,
      {
        localId: crypto.randomUUID(),
        foodId,
        foodSource,
        foodName: food.name,
        gramsInput: String(grams),
        snapshotPer100g: catalogFoodToSnapshotPer100g(food),
      },
    ]);
  }

  function handleDraftGramsChange(localId: string, value: string) {
    setDraftItems((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, gramsInput: value } : item)),
    );
  }

  function handleRemoveDraftItem(localId: string) {
    setDraftItems((prev) => prev.filter((item) => item.localId !== localId));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        name,
        notes: notes || null,
        items: draftItems.map((item) => ({
          foodId: item.foodId,
          foodSource: item.foodSource,
          grams: Number(item.gramsInput.replace(',', '.')),
          fallbackFoodName: item.foodName,
          fallbackSnapshotPer100g: item.snapshotPer100g,
        })),
      };

      if (editingId) {
        await savedMealService.update(userId, editingId, payload);
        showToast({ message: `Modelo "${name.trim()}" atualizado.`, tone: 'success' });
      } else {
        await savedMealService.create(userId, payload);
        showToast({ message: `Modelo "${name.trim()}" salvo com sucesso.`, tone: 'success' });
      }

      await onSavedMealsChanged();
      resetForm();
    } catch (err) {
      setError(err instanceof SavedMealError ? err.message : 'Erro ao salvar modelo de refeição.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(savedMeal: SavedMeal) {
    setError(null);
    try {
      await savedMealService.delete(userId, savedMeal.id);
      if (editingId === savedMeal.id) {
        resetForm();
      }
      await onSavedMealsChanged();
      showToast({ message: `Modelo "${savedMeal.name}" excluído.`, tone: 'info' });
    } catch (err) {
      setError(err instanceof SavedMealError ? err.message : 'Erro ao excluir refeição salva.');
    }
  }

  async function handleQuickApply(meal: SavedMeal) {
    const targetMealId = targetMealsBySavedId[meal.id] ?? defaultTargetMealId;
    const yieldServings = resolveRecipeYieldServings(meal.yieldServings);
    const chosenServings = servingsByRecipeId[meal.id] ?? 1;
    const scaleFactor = meal.kind === 'recipe' ? chosenServings / yieldServings : 1;

    setError(null);
    setApplyingId(meal.id);
    try {
      await onApplyToDay(meal.id, targetMealId, scaleFactor);
    } catch (err) {
      setError(err instanceof SavedMealError ? err.message : 'Erro ao aplicar refeição salva.');
    } finally {
      setApplyingId(null);
    }
  }

  return (
    <div className={styles.section}>
      <div ref={formCardRef}>
      <Card className={styles.surfaceCard}>
        <div className={styles.formHeader}>
          <div>
            <h2 className={styles.sectionTitle}>
              {editingId ? 'Editar refeição salva' : 'Criar modelo de refeição'}
            </h2>
          </div>
          <div className={styles.formHeaderActions}>
            {!editingId && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingRecipe(null);
                  setRecipeModalOpen(true);
                }}
              >
                <ChefHat size={15} aria-hidden="true" />
                Criar uma receita
              </Button>
            )}
            {editingId && (
              <Button variant="ghost" size="sm" onClick={resetForm}>
                Cancelar edição
              </Button>
            )}
          </div>
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.formGrid}>
            <Input
              label="Nome do modelo"
              placeholder="Ex.: Café da manhã proteico, Marmita padrão..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Observação (opcional)"
              placeholder="Ex.: Dias de treino, preparo rápido..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className={styles.draftItemsHeader}>
            <span className={styles.draftItemsLabel}>
              Alimentos do modelo ({draftItems.length})
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowAddFoodModal(true)}
            >
              <Plus size={15} aria-hidden="true" />
              Adicionar alimento ao modelo
            </Button>
          </div>

          {draftItems.length === 0 ? (
            <p className={styles.emptyText}>
              Nenhum alimento adicionado ainda. Clique em &quot;Adicionar alimento ao modelo&quot;
              para montar sua refeição.
            </p>
          ) : (
            <>
              <div className={styles.draftList}>
                {draftItems.map((item) => {
                  const parsedGrams = Number(item.gramsInput.replace(',', '.'));
                  const validGrams =
                    Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 0;
                  const itemTotals = calculateSavedMealItemNutrients({
                    grams: validGrams,
                    snapshotPer100g: item.snapshotPer100g,
                  });
                  const display = formatFoodDisplay({
                    name: item.foodName,
                    source: item.foodSource ?? 'taco',
                  });

                  return (
                    <div key={item.localId} className={styles.draftRow}>
                      <div className={styles.draftInfo}>
                        <span
                          className={styles.draftName}
                          title={
                            display.originalName !== display.primaryName
                              ? display.originalName
                              : undefined
                          }
                        >
                          {display.primaryName}
                          {item.foodSource === 'custom' && (
                            <Badge variant="warning">Personalizado</Badge>
                          )}
                          {item.foodSource === 'supplement' && (
                            <Badge
                              variant="info"
                              title="Referência genérica estimada a partir da média de rótulos comerciais."
                            >
                              Genérico · Estimativa
                            </Badge>
                          )}
                          {item.foodSource === 'tbca' && (
                            <Badge variant="brand">TBCA/USP</Badge>
                          )}
                        </span>
                        {display.secondaryDetails && (
                          <span className={styles.draftDetails}>{display.secondaryDetails}</span>
                        )}
                        <span className={styles.draftMacros}>
                          {formatNutrientValue(itemTotals.kcal, 'kcal')} · P:{' '}
                          {formatNutrientValue(itemTotals.proteinG, 'g')} · C:{' '}
                          {formatNutrientValue(itemTotals.carbsG, 'g')} · G:{' '}
                          {formatNutrientValue(itemTotals.fatG, 'g')}
                        </span>
                      </div>

                      <div className={styles.draftControls}>
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          step="1"
                          aria-label={`Gramas de ${display.primaryName} no modelo`}
                          className={styles.gramsInput}
                          value={item.gramsInput}
                          onChange={(e) => handleDraftGramsChange(item.localId, e.target.value)}
                        />
                        <span className={styles.gramsUnit}>g</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Remover ${display.primaryName} do modelo`}
                          onClick={() => handleRemoveDraftItem(item.localId)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className={styles.totalsBar} aria-label="Totais calculados do modelo">
                <div className={styles.totalBox}>
                  <span className={styles.totalLabel}>Total calórico</span>
                  <strong className={styles.totalValue}>
                    {formatNutrientValue(draftTotals.kcal, 'kcal')}
                  </strong>
                </div>
                <div className={styles.totalBox}>
                  <span className={styles.totalLabel}>Proteínas</span>
                  <strong className={`${styles.totalValue} ${styles.proteinAccent}`}>
                    {formatNutrientValue(draftTotals.proteinG, 'g')}
                  </strong>
                </div>
                <div className={styles.totalBox}>
                  <span className={styles.totalLabel}>Carboidratos</span>
                  <strong className={`${styles.totalValue} ${styles.carbsAccent}`}>
                    {formatNutrientValue(draftTotals.carbsG, 'g')}
                  </strong>
                </div>
                <div className={styles.totalBox}>
                  <span className={styles.totalLabel}>Gorduras</span>
                  <strong className={`${styles.totalValue} ${styles.fatAccent}`}>
                    {formatNutrientValue(draftTotals.fatG, 'g')}
                  </strong>
                </div>
              </div>
            </>
          )}

          <div className={styles.formActions}>
            {editingId && (
              <Button type="button" variant="secondary" onClick={resetForm}>
                Cancelar
              </Button>
            )}
            <Button type="submit" disabled={saving}>
              <BookmarkPlus size={16} aria-hidden="true" />
              {saving
                ? 'Salvando...'
                : editingId
                  ? 'Salvar alterações do modelo'
                  : 'Salvar modelo de refeição'}
            </Button>
          </div>
        </form>
      </Card>
      </div>

      <Card className={styles.surfaceCard}>
        <div className={styles.listHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Meus modelos salvos ({savedMeals.length})</h2>
            <p className={styles.sectionSubtitle}>
              Aplique diretamente em {selectedDateLabel} ou edite quantidades quando precisar.
            </p>
          </div>
          {savedMeals.length > 0 && (
            <div className={styles.searchWrap}>
              <Input
                label="Filtrar modelos salvos"
                type="search"
                placeholder="Buscar por nome ou alimento..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}
        </div>

        {filteredMeals.length === 0 ? (
          <p className={styles.emptyText}>
            {savedMeals.length === 0
              ? 'Você ainda não salvou nenhum modelo. Monte uma combinação frequente acima (como café da manhã ou marmita) ou use "Salvar modelo" em qualquer refeição do seu dia para reutilizar com um clique.'
              : 'Nenhum modelo encontrado para esse filtro.'}
          </p>
        ) : (
          <div className={styles.mealsGrid}>
            {filteredMeals.map((meal) => {
              const isRecipe = meal.kind === 'recipe';
              const yieldServings = resolveRecipeYieldServings(meal.yieldServings);
              const breakdown = calculateRecipeBreakdown(meal.items, yieldServings);
              const displayMacros = isRecipe ? breakdown.perServing : breakdown.totals;
              const selectedServings = servingsByRecipeId[meal.id] ?? 1;
              const selectedTarget = targetMealsBySavedId[meal.id] ?? defaultTargetMealId;

              return (
                <article key={meal.id} className={styles.savedCard}>
                  <div className={styles.savedCardTop}>
                    <div>
                      <div className={styles.savedCardTitleRow}>
                        <h3 className={styles.savedCardTitle}>{meal.name}</h3>
                        {isRecipe ? (
                          <Badge variant="brand">
                            Receita · {yieldServings} {yieldServings === 1 ? 'porção' : 'porções'}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">
                            Modelo de refeição · {meal.items.length}{' '}
                            {meal.items.length === 1 ? 'item' : 'itens'}
                          </Badge>
                        )}
                      </div>
                      {meal.notes && <p className={styles.savedCardNotes}>{meal.notes}</p>}
                    </div>
                    <span className={styles.savedCardMacros}>
                      {isRecipe && yieldServings > 1 ? '1 porção: ' : ''}
                      {formatNutrientValue(displayMacros.kcal, 'kcal')} · P:{' '}
                      {formatNutrientValue(displayMacros.proteinG, 'g')} · C:{' '}
                      {formatNutrientValue(displayMacros.carbsG, 'g')} · G:{' '}
                      {formatNutrientValue(displayMacros.fatG, 'g')}
                    </span>
                  </div>

                  <ul className={styles.savedCardItems}>
                    {meal.items.map((item) => {
                      const itemTotals = calculateSavedMealItemNutrients(item);
                      const display = formatFoodDisplay({
                        name: item.foodName,
                        source: item.foodSource ?? 'taco',
                      });
                      const itemUnit = resolveFoodUnit({
                        name: item.foodName,
                        source: item.foodSource,
                        unit: item.unit,
                      });
                      return (
                        <li key={item.id} className={styles.savedCardItem}>
                          <div className={styles.savedCardItemInfo}>
                            <span
                              title={
                                display.originalName !== display.primaryName
                                  ? display.originalName
                                  : undefined
                              }
                            >
                              {display.primaryName} ({item.grams} {itemUnit}){' '}
                              {item.foodSource === 'custom' && (
                                <Badge variant="warning">Personalizado</Badge>
                              )}
                              {item.foodSource === 'supplement' && (
                                <Badge
                                  variant="info"
                                  title="Referência genérica estimada a partir da média de rótulos comerciais."
                                >
                                  Genérico · Estimativa
                                </Badge>
                              )}
                            </span>
                            {display.secondaryDetails && (
                              <span className={styles.savedCardItemDetails}>
                                {display.secondaryDetails}
                              </span>
                            )}
                          </div>
                          <span>{formatNutrientValue(itemTotals.kcal, 'kcal')}</span>
                        </li>
                      );
                    })}
                  </ul>

                  <div className={styles.savedCardFooter}>
                    <div className={styles.applyControls}>
                      <div className={styles.applySelectWrap}>
                        <Select
                          label={`Destino para ${meal.name}`}
                          value={selectedTarget}
                          onChange={(e) =>
                            setTargetMealsBySavedId((prev) => ({
                              ...prev,
                              [meal.id]: e.target.value,
                            }))
                          }
                          options={dayMealOptions}
                        />
                      </div>
                      {isRecipe && yieldServings > 1 && (
                        <div className={styles.recipePortionStepper} role="group" aria-label={`Porções de ${meal.name}`}>
                          <button
                            type="button"
                            className={styles.recipePortionBtn}
                            aria-label={`Diminuir porções de ${meal.name}`}
                            disabled={selectedServings <= 1}
                            onClick={() =>
                              setServingsByRecipeId((prev) => ({
                                ...prev,
                                [meal.id]: Math.max(1, (prev[meal.id] ?? 1) - 1),
                              }))
                            }
                          >
                            <Minus size={13} aria-hidden="true" />
                          </button>
                          <span className={styles.recipePortionVal}>
                            {selectedServings} {selectedServings === 1 ? 'porção' : 'porções'}
                          </span>
                          <button
                            type="button"
                            className={styles.recipePortionBtn}
                            aria-label={`Aumentar porções de ${meal.name}`}
                            disabled={selectedServings >= MAX_RECIPE_YIELD_SERVINGS}
                            onClick={() =>
                              setServingsByRecipeId((prev) => ({
                                ...prev,
                                [meal.id]: Math.min(
                                  MAX_RECIPE_YIELD_SERVINGS,
                                  (prev[meal.id] ?? 1) + 1,
                                ),
                              }))
                            }
                          >
                            <Plus size={13} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <Button
                        size="sm"
                        disabled={applyingId === meal.id}
                        onClick={() => handleQuickApply(meal)}
                      >
                        <Plus size={15} aria-hidden="true" />
                        {applyingId === meal.id ? 'Aplicando...' : 'Adicionar à refeição'}
                      </Button>
                    </div>

                    <div className={styles.cardActionButtons}>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Editar modelo ${meal.name}`}
                        onClick={() => startEdit(meal)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Editar
                      </Button>
                      <ConfirmInline
                        triggerLabel={`Excluir modelo ${meal.name}`}
                        triggerContent={<Trash2 size={14} aria-hidden="true" />}
                        onConfirm={() => handleDelete(meal)}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      {showAddFoodModal && (
        <AddFoodModal
          userId={userId}
          mealName={name.trim() || 'modelo de refeição'}
          trackerService={trackerService}
          favoriteService={favoriteService}
          hideRecipesFilter
          onConfirm={handleAppendFoodToDraft}
          onConfirmBatch={handleAppendBatchToDraft}
          onClose={() => setShowAddFoodModal(false)}
        />
      )}

      {recipeModalOpen && (
        <RecipeBuilderModal
          userId={userId}
          initialRecipe={editingRecipe}
          trackerService={trackerService}
          savedMealService={savedMealService}
          favoriteService={favoriteService}
          onSaved={async () => {
            await onSavedMealsChanged();
          }}
          onClose={() => {
            setRecipeModalOpen(false);
            setEditingRecipe(null);
          }}
        />
      )}
    </div>
  );
}
