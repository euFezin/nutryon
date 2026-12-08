import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookmarkPlus, BookMarked, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CalorieTrackerError,
  CalorieTrackerService,
} from '@/application/CalorieTrackerService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { SavedMealError, SavedMealService } from '@/application/SavedMealService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Button, Card, Input, ProgressBar } from '@/components/ui';
import {
  formatPtBrDisplayDate,
  isValidISODate,
  shiftISODate,
  toLocalISODate,
} from '@/domain/tracker/dateUtils';
import {
  calculateDailyBalance,
  calculateDailyTotals,
  calculateMealTotals,
} from '@/domain/tracker/mealAggregator';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  DailyMealLog,
  FoodSource,
  ISODateString,
  MealSection,
  NutritionPlan,
  SavedMeal,
} from '@/domain/types';
import { AddFoodModal } from './AddFoodModal';
import { ApplySavedMealModal, SaveMealTemplateModal } from './SavedMealModals';
import { SavedMealsSection } from './SavedMealsSection';
import styles from './CalorieTrackerPage.module.css';

type TrackerTab = 'day' | 'templates';

export function CalorieTrackerPage() {
  const { user } = useAuth();
  const repositories = useRepositories();

  const trackerService = useMemo(
    () =>
      new CalorieTrackerService(
        repositories.mealLogs,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
      ),
    [
      repositories.mealLogs,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
    ],
  );

  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const savedMealService = useMemo(
    () =>
      new SavedMealService(
        repositories.savedMeals,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.mealLogs,
        repositories.tbcaCatalog,
      ),
    [
      repositories.savedMeals,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.mealLogs,
      repositories.tbcaCatalog,
    ],
  );

  const today = toLocalISODate();
  const [activeTab, setActiveTab] = useState<TrackerTab>('day');
  const [selectedDate, setSelectedDate] = useState<ISODateString>(today);
  const [dailyLog, setDailyLog] = useState<DailyMealLog | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [addingToMeal, setAddingToMeal] = useState<MealSection | null>(null);
  const [applyingTemplateToMeal, setApplyingTemplateToMeal] = useState<MealSection | null>(null);
  const [savingTemplateFromMeal, setSavingTemplateFromMeal] = useState<MealSection | null>(null);
  const [editingItem, setEditingItem] = useState<{
    mealId: string;
    itemId: string;
    grams: string;
  } | null>(null);

  const [customMealName, setCustomMealName] = useState('');

  const loadSavedMeals = useCallback(async () => {
    if (!user) return;
    const list = await savedMealService.listByUser(user.id);
    setSavedMeals(list);
  }, [user, savedMealService]);

  const loadDay = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [log, plan, templates] = await Promise.all([
        trackerService.getDailyLog(user.id, selectedDate),
        nutritionService.getActivePlan(user.id),
        savedMealService.listByUser(user.id),
      ]);
      setDailyLog(log);
      setActivePlan(plan);
      setSavedMeals(templates);
    } finally {
      setLoading(false);
    }
  }, [user, selectedDate, trackerService, nutritionService, savedMealService]);

  useEffect(() => {
    void loadDay();
  }, [loadDay]);

  const dailyTotals = useMemo(
    () => (dailyLog ? calculateDailyTotals(dailyLog.meals) : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }),
    [dailyLog],
  );

  const balance = useMemo(
    () =>
      calculateDailyBalance(
        dailyTotals,
        activePlan
          ? {
              targetCalories: activePlan.targetCalories,
              proteinG: activePlan.proteinG,
              carbsG: activePlan.carbsG,
              fatG: activePlan.fatG,
            }
          : null,
      ),
    [dailyTotals, activePlan],
  );

  async function handleAddFood(
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    _food?: unknown,
    targetMealId?: string,
  ) {
    if (!user) return;
    const mealId = targetMealId ?? addingToMeal?.id;
    if (!mealId) return;
    const updated = await trackerService.addFoodToMeal(
      user.id,
      selectedDate,
      mealId,
      foodId,
      grams,
      foodSource,
    );
    setDailyLog(updated);
  }

  async function handleCreateMealFromModal(mealName: string): Promise<MealSection> {
    if (!user) {
      throw new CalorieTrackerError('Sessão inválida.');
    }
    const updated = await trackerService.addCustomMeal(user.id, selectedDate, mealName);
    setDailyLog(updated);
    const created = updated.meals[updated.meals.length - 1];
    setAddingToMeal(created);
    return created;
  }

  async function handleSaveEditedGrams(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !editingItem) return;
    setError(null);

    try {
      const parsed = Number(editingItem.grams.replace(',', '.'));
      const updated = await trackerService.updateFoodItemGrams(
        user.id,
        selectedDate,
        editingItem.mealId,
        editingItem.itemId,
        parsed,
      );
      setDailyLog(updated);
      setEditingItem(null);
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao atualizar quantidade.');
    }
  }

  async function handleRemoveItem(mealId: string, itemId: string) {
    if (!user) return;
    setError(null);
    const updated = await trackerService.removeFoodItem(user.id, selectedDate, mealId, itemId);
    setDailyLog(updated);
  }

  async function handleAddCustomMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);

    try {
      const updated = await trackerService.addCustomMeal(user.id, selectedDate, customMealName);
      setDailyLog(updated);
      setCustomMealName('');
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao criar refeição.');
    }
  }

  async function handleRemoveCustomMeal(mealId: string) {
    if (!user) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await trackerService.removeCustomMeal(user.id, selectedDate, mealId);
      setDailyLog(updated);
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao remover refeição.');
    }
  }

  async function handleSaveMealAsTemplate(templateName: string, templateNotes: string | null) {
    if (!user || !savingTemplateFromMeal) return;
    setError(null);
    const created = await savedMealService.createFromMealSection(
      user.id,
      savingTemplateFromMeal,
      templateName,
      templateNotes,
    );
    await loadSavedMeals();
    setNotice(`Modelo "${created.name}" salvo com sucesso.`);
  }

  async function handleApplyTemplateToMeal(
    savedMealId: string,
    targetMealId: string,
    scaleFactor: number = 1,
  ) {
    if (!user) return;
    setError(null);
    try {
      const updated = await savedMealService.applyToDailyMeal(
        user.id,
        selectedDate,
        targetMealId,
        savedMealId,
        scaleFactor,
      );
      setDailyLog(updated);
      const template = savedMeals.find((m) => m.id === savedMealId);
      const targetMeal = updated.meals.find((m) => m.id === targetMealId);
      setNotice(
        `Modelo "${template?.name ?? 'Refeição salva'}" adicionado em ${targetMeal?.name ?? 'refeição'}.`,
      );
      setActiveTab('day');
    } catch (err) {
      setError(err instanceof SavedMealError ? err.message : 'Erro ao aplicar refeição salva.');
      throw err;
    }
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Rastreador Diário · Tabela TACO</Badge>
            <h1 className={styles.title}>Rastreador de Calorias</h1>
            <p className={styles.subtitle}>{formatPtBrDisplayDate(selectedDate)}</p>
          </div>

          <div className={styles.dateNav} aria-label="Selecionar data do rastreador">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Dia anterior"
              onClick={() => setSelectedDate((d) => shiftISODate(d, -1))}
            >
              <ChevronLeft size={16} />
            </Button>
            <input
              type="date"
              aria-label="Data selecionada"
              className={styles.dateInput}
              value={selectedDate}
              onChange={(e) => {
                if (isValidISODate(e.target.value)) {
                  setSelectedDate(e.target.value);
                }
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              aria-label="Próximo dia"
              onClick={() => setSelectedDate((d) => shiftISODate(d, 1))}
            >
              <ChevronRight size={16} />
            </Button>
            {selectedDate !== today && (
              <Button variant="ghost" size="sm" onClick={() => setSelectedDate(today)}>
                Hoje
              </Button>
            )}
          </div>
        </header>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {notice && (
          <div className={styles.alertSuccess} role="status">
            {notice}
          </div>
        )}

        <div className={styles.tabBar} role="tablist" aria-label="Visualização do rastreador">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'day'}
            className={`${styles.tabButton} ${activeTab === 'day' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('day')}
          >
            Registro do dia
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'templates'}
            className={`${styles.tabButton} ${
              activeTab === 'templates' ? styles.tabButtonActive : ''
            }`}
            onClick={() => setActiveTab('templates')}
          >
            Refeições salvas ({savedMeals.length})
          </button>
        </div>

        {activeTab === 'templates' && user && dailyLog ? (
          <SavedMealsSection
            userId={user.id}
            savedMeals={savedMeals}
            dayMeals={dailyLog.meals}
            selectedDateLabel={formatPtBrDisplayDate(selectedDate)}
            trackerService={trackerService}
            savedMealService={savedMealService}
            onSavedMealsChanged={loadSavedMeals}
            onApplyToDay={(savedMealId, targetMealId) =>
              handleApplyTemplateToMeal(savedMealId, targetMealId, 1)
            }
          />
        ) : (
          <>

        <Card>
          <div className={styles.summaryGrid}>
            <div className={styles.summaryStat}>
              <span className={styles.statLabel}>Consumido no dia</span>
              <strong className={styles.statValue}>
                {formatNutrientValue(balance.consumed.kcal, 'kcal')}
              </strong>
            </div>

            <div className={styles.summaryStat}>
              <span className={styles.statLabel}>Meta diária</span>
              <strong className={styles.statValue}>
                {balance.target ? `${balance.target.targetCalories} kcal` : 'Não definida'}
              </strong>
            </div>

            <div className={styles.summaryStat}>
              <span className={styles.statLabel}>
                {balance.exceededCalories ? 'Excedente calórico' : 'Restante para a meta'}
              </span>
              <strong
                className={`${styles.statValue} ${
                  balance.remaining
                    ? balance.exceededCalories
                      ? styles.statExceeded
                      : styles.statRemaining
                    : ''
                }`}
              >
                {balance.remaining
                  ? formatNutrientValue(Math.abs(balance.remaining.kcal), 'kcal')
                  : '—'}
              </strong>
            </div>
          </div>

          <div className={styles.macroBars}>
            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Calorias</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.kcal, '')}
                  {balance.target ? ` / ${balance.target.targetCalories} kcal` : ' kcal'}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.kcal}
                max={balance.target?.targetCalories ?? Math.max(balance.consumed.kcal, 1)}
                tone={balance.exceededCalories ? 'danger' : 'brand'}
                label="Progresso de calorias do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Proteínas</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.proteinG, 'g')}
                  {balance.target ? ` / ${balance.target.proteinG}g` : ''}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.proteinG}
                max={balance.target?.proteinG ?? Math.max(balance.consumed.proteinG, 1)}
                tone="protein"
                label="Progresso de proteínas do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Carboidratos</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.carbsG, 'g')}
                  {balance.target ? ` / ${balance.target.carbsG}g` : ''}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.carbsG}
                max={balance.target?.carbsG ?? Math.max(balance.consumed.carbsG, 1)}
                tone="carbs"
                label="Progresso de carboidratos do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Gorduras</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.fatG, 'g')}
                  {balance.target ? ` / ${balance.target.fatG}g` : ''}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.fatG}
                max={balance.target?.fatG ?? Math.max(balance.consumed.fatG, 1)}
                tone="fat"
                label="Progresso de gorduras do dia"
              />
            </div>
          </div>

          {!activePlan && (
            <div className={styles.noPlanBanner}>
              <span>
                Ative um plano na Calculadora Metabólica para acompanhar quanto falta para suas
                metas diárias.
              </span>
              <Link to="/calculadora">
                <Button size="sm" variant="secondary">
                  Definir meta na calculadora
                </Button>
              </Link>
            </div>
          )}
        </Card>

        {loading || !dailyLog ? (
          <Card>
            <p className={styles.emptyMeal}>Carregando refeições do dia...</p>
          </Card>
        ) : (
          <div className={styles.mealsStack}>
            {dailyLog.meals.map((meal) => {
              const totals = calculateMealTotals(meal);
              return (
                <Card key={meal.id}>
                  <div className={styles.mealHeader}>
                    <div className={styles.mealTitleGroup}>
                      <h2 className={styles.mealTitle}>{meal.name}</h2>
                      <span className={styles.mealTotals}>
                        {formatNutrientValue(totals.kcal, 'kcal')} · P:{' '}
                        {formatNutrientValue(totals.proteinG, 'g')} · C:{' '}
                        {formatNutrientValue(totals.carbsG, 'g')} · G:{' '}
                        {formatNutrientValue(totals.fatG, 'g')}
                      </span>
                    </div>

                    <div className={styles.mealActions}>
                      <Button size="sm" onClick={() => setAddingToMeal(meal)}>
                        <Plus size={15} aria-hidden="true" />
                        Adicionar alimento
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Usar modelo em ${meal.name}`}
                        onClick={() => setApplyingTemplateToMeal(meal)}
                      >
                        <BookMarked size={15} aria-hidden="true" />
                        Usar modelo
                      </Button>
                      {meal.items.length > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Salvar ${meal.name} como modelo`}
                          onClick={() => setSavingTemplateFromMeal(meal)}
                        >
                          <BookmarkPlus size={15} aria-hidden="true" />
                          Salvar modelo
                        </Button>
                      )}
                      {meal.slot === 'custom' && (
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={`Remover refeição ${meal.name}`}
                          onClick={() => handleRemoveCustomMeal(meal.id)}
                        >
                          <Trash2 size={15} />
                        </Button>
                      )}
                    </div>
                  </div>

                  {meal.items.length === 0 ? (
                    <p className={styles.emptyMeal}>Nenhum alimento registrado nesta refeição.</p>
                  ) : (
                    <div className={styles.itemList}>
                      {meal.items.map((item) => {
                        const isEditing =
                          editingItem?.mealId === meal.id && editingItem?.itemId === item.id;

                        return (
                          <div key={item.id} className={styles.itemRow}>
                            <div className={styles.itemInfo}>
                              <span className={styles.itemName}>
                                {item.foodName} ({item.grams} g){' '}
                                {item.foodSource === 'custom' && (
                                  <Badge variant="warning">Personalizado</Badge>
                                )}
                                {item.foodSource === 'tbca' && (
                                  <Badge variant="brand">TBCA/USP</Badge>
                                )}
                              </span>
                              <span className={styles.itemMacros}>
                                {formatNutrientValue(item.kcal, 'kcal')} · P:{' '}
                                {formatNutrientValue(item.proteinG, 'g')} · C:{' '}
                                {formatNutrientValue(item.carbsG, 'g')} · G:{' '}
                                {formatNutrientValue(item.fatG, 'g')}
                              </span>
                            </div>

                            <div className={styles.itemControls}>
                              {isEditing ? (
                                <form
                                  className={styles.inlineEditForm}
                                  onSubmit={handleSaveEditedGrams}
                                >
                                  <input
                                    type="number"
                                    min={1}
                                    max={5000}
                                    step="1"
                                    aria-label={`Nova gramagem para ${item.foodName}`}
                                    className={styles.inlineGramsInput}
                                    value={editingItem.grams}
                                    onChange={(e) =>
                                      setEditingItem({ ...editingItem, grams: e.target.value })
                                    }
                                  />
                                  <Button type="submit" size="sm">
                                    Salvar
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingItem(null)}
                                  >
                                    Cancelar
                                  </Button>
                                </form>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    aria-label={`Editar gramas de ${item.foodName}`}
                                    onClick={() =>
                                      setEditingItem({
                                        mealId: meal.id,
                                        itemId: item.id,
                                        grams: String(item.grams),
                                      })
                                    }
                                  >
                                    <Pencil size={14} aria-hidden="true" />
                                    Editar
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Remover ${item.foodName}`}
                                    onClick={() => handleRemoveItem(meal.id, item.id)}
                                  >
                                    <Trash2 size={14} aria-hidden="true" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <Card>
          <form className={styles.customMealForm} onSubmit={handleAddCustomMeal} noValidate>
            <div className={styles.customMealInputWrap}>
              <Input
                label="Adicionar refeição personalizada"
                placeholder="Ex.: Pré-treino, Pós-treino, Ceia..."
                value={customMealName}
                onChange={(e) => setCustomMealName(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary">
              <Plus size={15} aria-hidden="true" />
              Nova refeição
            </Button>
          </form>
        </Card>
          </>
        )}
      </div>

      {addingToMeal && user && dailyLog && (
        <AddFoodModal
          userId={user.id}
          mealName={addingToMeal.name}
          meals={dailyLog.meals}
          selectedMealId={addingToMeal.id}
          onSelectMealId={(nextId) => {
            const found = dailyLog.meals.find((m) => m.id === nextId);
            if (found) setAddingToMeal(found);
          }}
          onCreateMeal={handleCreateMealFromModal}
          trackerService={trackerService}
          onConfirm={handleAddFood}
          onClose={() => setAddingToMeal(null)}
        />
      )}

      {savingTemplateFromMeal && (
        <SaveMealTemplateModal
          meal={savingTemplateFromMeal}
          onConfirm={handleSaveMealAsTemplate}
          onClose={() => setSavingTemplateFromMeal(null)}
        />
      )}

      {applyingTemplateToMeal && (
        <ApplySavedMealModal
          mealName={applyingTemplateToMeal.name}
          savedMeals={savedMeals}
          onConfirm={(savedMealId, scaleFactor) =>
            handleApplyTemplateToMeal(savedMealId, applyingTemplateToMeal.id, scaleFactor)
          }
          onOpenManageTab={() => setActiveTab('templates')}
          onClose={() => setApplyingTemplateToMeal(null)}
        />
      )}
    </div>
  );
}
