import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  BookMarked,
  ChevronDown,
  Copy,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalorieTrackerError,
  CalorieTrackerService,
} from '@/application/CalorieTrackerService';
import { FavoriteFoodService } from '@/application/FavoriteFoodService';
import {
  NutritionQualityError,
  NutritionQualityService,
} from '@/application/NutritionQualityService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { SavedMealError, SavedMealService } from '@/application/SavedMealService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import {
  Badge,
  Button,
  buttonClassName,
  Card,
  ConfirmInline,
  DateNavigator,
  Input,
  ProgressBar,
  useToast,
} from '@/components/ui';
import { suggestHouseholdMeasures } from '@/domain/food/householdMeasures';
import { formatPtBrDisplayDate, isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  calculateDailyBalance,
  calculateDailyQualityTotals,
  calculateDailyTotals,
  calculateMealTotals,
} from '@/domain/tracker/mealAggregator';
import { DEFAULT_NUTRITION_QUALITY_GOALS } from '@/domain/tracker/nutritionQualityValidators';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  DailyMealLog,
  FoodSource,
  ISODateString,
  MealSection,
  NutritionPlan,
  PhysicalProfile,
  ResolvedNutritionQualityGoals,
  SavedMeal,
} from '@/domain/types';
import { AddFoodModal } from './AddFoodModal';
import { CopyMealModal } from './CopyMealModal';
import { ApplySavedMealModal, SaveMealTemplateModal } from './SavedMealModals';
import { SavedMealsSection } from './SavedMealsSection';
import styles from './CalorieTrackerPage.module.css';

type TrackerTab = 'day' | 'templates';

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

function formatTargetNumber(value: number): string {
  return integerFormatter.format(value);
}

export function CalorieTrackerPage() {
  const { user } = useAuth();
  const repositories = useRepositories();
  const { showToast } = useToast();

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

  const favoriteService = useMemo(
    () =>
      new FavoriteFoodService(
        repositories.preferences,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
      ),
    [
      repositories.preferences,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
    ],
  );

  const qualityService = useMemo(
    () => new NutritionQualityService(repositories.preferences),
    [repositories.preferences],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const today = toLocalISODate();
  const [activeTab, setActiveTab] = useState<TrackerTab>(() =>
    searchParams.get('tab') === 'templates' ? 'templates' : 'day',
  );

  function handleSelectTab(nextTab: TrackerTab) {
    setActiveTab(nextTab);
    setSearchParams(nextTab === 'templates' ? { tab: 'templates' } : {}, { replace: true });
  }
  const [selectedDate, setSelectedDate] = useState<ISODateString>(() => {
    const paramDate = searchParams.get('date');
    return paramDate && isValidISODate(paramDate) ? paramDate : today;
  });
  const [dailyLog, setDailyLog] = useState<DailyMealLog | null>(null);
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [addingToMeal, setAddingToMeal] = useState<MealSection | null>(null);
  const [copyingToMeal, setCopyingToMeal] = useState<MealSection | null>(null);
  const [applyingTemplateToMeal, setApplyingTemplateToMeal] = useState<MealSection | null>(null);
  const [savingTemplateFromMeal, setSavingTemplateFromMeal] = useState<MealSection | null>(null);
  const [editingItem, setEditingItem] = useState<{
    mealId: string;
    itemId: string;
    grams: string;
    measureId?: string | null;
    multiplier?: number;
  } | null>(null);

  const [customMealName, setCustomMealName] = useState('');
  const [qualityGoals, setQualityGoals] = useState<ResolvedNutritionQualityGoals>(
    DEFAULT_NUTRITION_QUALITY_GOALS,
  );
  const [showQualityDetails, setShowQualityDetails] = useState(false);
  const [editingQualityGoals, setEditingQualityGoals] = useState(false);
  const [fiberTargetInput, setFiberTargetInput] = useState(
    String(DEFAULT_NUTRITION_QUALITY_GOALS.fiberTargetG),
  );
  const [sodiumLimitInput, setSodiumLimitInput] = useState(
    String(DEFAULT_NUTRITION_QUALITY_GOALS.sodiumLimitMg),
  );
  const [qualityError, setQualityError] = useState<string | null>(null);
  const [savingQualityGoals, setSavingQualityGoals] = useState(false);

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
      const [log, savedProfile, plan, templates, resolvedQualityGoals] = await Promise.all([
        trackerService.getDailyLog(user.id, selectedDate),
        nutritionService.getProfile(user.id),
        nutritionService.getActivePlan(user.id),
        savedMealService.listByUser(user.id),
        qualityService.getGoals(user.id),
      ]);
      setDailyLog(log);
      setProfile(savedProfile);
      setActivePlan(plan);
      setSavedMeals(templates);
      setQualityGoals(resolvedQualityGoals);
      setFiberTargetInput(String(resolvedQualityGoals.fiberTargetG));
      setSodiumLimitInput(String(resolvedQualityGoals.sodiumLimitMg));
    } finally {
      setLoading(false);
    }
  }, [user, selectedDate, trackerService, nutritionService, savedMealService, qualityService]);

  useEffect(() => {
    void loadDay();
  }, [loadDay]);

  const dailyTotals = useMemo(
    () => (dailyLog ? calculateDailyTotals(dailyLog.meals) : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }),
    [dailyLog],
  );

  const dailyQuality = useMemo(
    () =>
      dailyLog
        ? calculateDailyQualityTotals(dailyLog.meals, qualityGoals.sodiumLimitMg)
        : {
            fiberG: 0,
            sodiumMg: 0,
            sugarG: 0,
            itemsWithFiber: 0,
            itemsWithSodium: 0,
            itemsWithSugar: 0,
            totalItems: 0,
            exceededSodiumLimit: false,
          },
    [dailyLog, qualityGoals.sodiumLimitMg],
  );

  async function handleSaveQualityGoals(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setQualityError(null);
    setSavingQualityGoals(true);
    try {
      const fiberVal =
        fiberTargetInput.trim() === '' ? null : Number(fiberTargetInput.replace(',', '.'));
      const sodiumVal =
        sodiumLimitInput.trim() === '' ? null : Number(sodiumLimitInput.replace(',', '.'));
      const saved = await qualityService.saveGoals(user.id, {
        fiberTargetG: fiberVal,
        sodiumLimitMg: sodiumVal,
      });
      setQualityGoals(saved);
      setFiberTargetInput(String(saved.fiberTargetG));
      setSodiumLimitInput(String(saved.sodiumLimitMg));
      setEditingQualityGoals(false);
      showToast({
        message: 'Referências informativas de fibras e sódio atualizadas.',
        tone: 'success',
      });
    } catch (err) {
      setQualityError(
        err instanceof NutritionQualityError
          ? err.message
          : 'Não foi possível salvar as referências.',
      );
    } finally {
      setSavingQualityGoals(false);
    }
  }

  async function handleResetQualityGoals() {
    if (!user) return;
    setQualityError(null);
    setSavingQualityGoals(true);
    try {
      const reset = await qualityService.resetGoals(user.id);
      setQualityGoals(reset);
      setFiberTargetInput(String(reset.fiberTargetG));
      setSodiumLimitInput(String(reset.sodiumLimitMg));
      setEditingQualityGoals(false);
      showToast({
        message: 'Referências restauradas para o padrão (25 g fibras · 2.000 mg sódio).',
        tone: 'info',
      });
    } finally {
      setSavingQualityGoals(false);
    }
  }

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
    const targetMeal = updated.meals.find((m) => m.id === mealId);
    showToast({
      message: `Alimento adicionado em ${targetMeal?.name ?? 'sua refeição'}.`,
      tone: 'success',
    });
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
      const currentItem = dailyLog?.meals
        .find((m) => m.id === editingItem.mealId)
        ?.items.find((entry) => entry.id === editingItem.itemId);
      const itemUnit = currentItem
        ? resolveFoodUnit({
            name: currentItem.foodName,
            source: currentItem.foodSource,
            unit: currentItem.unit,
          })
        : 'g';
      const updated = await trackerService.updateFoodItemGrams(
        user.id,
        selectedDate,
        editingItem.mealId,
        editingItem.itemId,
        parsed,
      );
      setDailyLog(updated);
      setEditingItem(null);
      showToast({
        message: `Quantidade atualizada para ${parsed} ${itemUnit}.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao atualizar quantidade.');
    }
  }

  async function handleRemoveItem(mealId: string, itemId: string) {
    if (!user) return;
    setError(null);
    const targetDate = selectedDate;
    const removedItem = dailyLog?.meals
      .find((m) => m.id === mealId)
      ?.items.find((i) => i.id === itemId);

    const updated = await trackerService.removeFoodItem(user.id, targetDate, mealId, itemId);
    setDailyLog(updated);

    if (removedItem) {
      showToast({
        message: `${removedItem.foodName} removido.`,
        tone: 'warning',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            const restored = await trackerService.addFoodToMeal(
              user.id,
              targetDate,
              mealId,
              removedItem.foodId,
              removedItem.grams,
              removedItem.foodSource,
            );
            setDailyLog(restored);
            showToast({
              message: `${removedItem.foodName} restaurado.`,
              tone: 'info',
            });
          },
        },
      });
    }
  }

  async function handleAddCustomMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);

    try {
      const updated = await trackerService.addCustomMeal(user.id, selectedDate, customMealName);
      setDailyLog(updated);
      const created = updated.meals[updated.meals.length - 1];
      setCustomMealName('');
      showToast({
        message: `Refeição "${created?.name ?? customMealName}" criada.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao criar refeição.');
    }
  }

  async function handleRemoveCustomMeal(mealId: string) {
    if (!user) return;
    setError(null);
    setNotice(null);
    const mealName = dailyLog?.meals.find((m) => m.id === mealId)?.name ?? 'Refeição';
    try {
      const updated = await trackerService.removeCustomMeal(user.id, selectedDate, mealId);
      setDailyLog(updated);
      showToast({
        message: `Refeição "${mealName}" removida.`,
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao remover refeição.');
    }
  }

  async function handleCopyMealFromDate(sourceDate: ISODateString, sourceMealId: string) {
    if (!user || !copyingToMeal) return;
    setError(null);
    const result = await trackerService.copyMealFromDate(user.id, {
      sourceDate,
      sourceMealId,
      targetDate: selectedDate,
      targetMealId: copyingToMeal.id,
    });
    setDailyLog(result.updatedLog);
    const [, month, day] = sourceDate.split('-');
    const shortDate = day && month ? `${day}/${month}` : sourceDate;
    showToast({
      message: `${result.copiedCount} ${
        result.copiedCount === 1 ? 'alimento copiado' : 'alimentos copiados'
      } de ${shortDate} para ${result.targetMealName}.`,
      tone: 'success',
    });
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
        <InternalPageHeader
          title="Refeições"
          subtitle={formatPtBrDisplayDate(selectedDate)}
          capitalizeSubtitle
          rightSlot={
            <DateNavigator
              value={selectedDate}
              today={today}
              onChange={setSelectedDate}
              navAriaLabel="Selecionar data das refeições"
              inputAriaLabel="Data selecionada"
            />
          }
        />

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
            onClick={() => handleSelectTab('day')}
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
            onClick={() => handleSelectTab('templates')}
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
            favoriteService={favoriteService}
            onSavedMealsChanged={loadSavedMeals}
            onApplyToDay={(savedMealId, targetMealId) =>
              handleApplyTemplateToMeal(savedMealId, targetMealId, 1)
            }
          />
        ) : (
          <>

        <Card>
          {!loading && !activePlan && (
            <div className={styles.noPlanBanner}>
              <span>
                {profile
                  ? 'Seu perfil já está salvo, mas você ainda não ativou um plano nutricional. Escolha uma recomendação para acompanhar quanto falta para suas metas.'
                  : 'Você ainda não ativou uma meta nutricional. Configure seu perfil em Perfil e Metas para acompanhar quanto falta para suas metas diárias.'}
              </span>
              <Link
                to={profile ? '/calculadora#recomendacoes' : '/calculadora'}
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                {profile ? 'Escolher e ativar plano' : 'Configurar Perfil e Metas'}
              </Link>
            </div>
          )}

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
                {balance.target ? `${formatTargetNumber(balance.target.targetCalories)} kcal` : 'Não definida'}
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
                  {balance.target
                    ? ` / ${formatTargetNumber(balance.target.targetCalories)} kcal`
                    : ' kcal'}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.kcal}
                max={balance.target?.targetCalories ?? 100}
                inactive={!balance.target}
                tone={balance.exceededCalories ? 'danger' : 'brand'}
                label="Progresso de calorias do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Proteínas</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.proteinG, 'g')}
                  {balance.target ? ` / ${formatTargetNumber(balance.target.proteinG)}g` : ''}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.proteinG}
                max={balance.target?.proteinG ?? 100}
                inactive={!balance.target}
                tone="protein"
                label="Progresso de proteínas do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Carboidratos</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.carbsG, 'g')}
                  {balance.target ? ` / ${formatTargetNumber(balance.target.carbsG)}g` : ''}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.carbsG}
                max={balance.target?.carbsG ?? 100}
                inactive={!balance.target}
                tone="carbs"
                label="Progresso de carboidratos do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <div className={styles.macroBarHeader}>
                <span className={styles.macroBarName}>Gorduras</span>
                <span className={styles.macroBarValue}>
                  {formatNutrientValue(balance.consumed.fatG, 'g')}
                  {balance.target ? ` / ${formatTargetNumber(balance.target.fatG)}g` : ''}
                </span>
              </div>
              <ProgressBar
                value={balance.consumed.fatG}
                max={balance.target?.fatG ?? 100}
                inactive={!balance.target}
                tone="fat"
                label="Progresso de gorduras do dia"
              />
            </div>
          </div>

          <div className={styles.qualityAccordion}>
            <button
              type="button"
              className={styles.qualityToggle}
              aria-expanded={showQualityDetails}
              aria-controls="daily-quality-details"
              onClick={() => setShowQualityDetails((open) => !open)}
            >
              <span className={styles.qualityToggleLabel}>
                <span>Exibir mais detalhes</span>
                {dailyQuality.exceededSodiumLimit && (
                  <Badge variant="warning">Sódio acima da ref.</Badge>
                )}
              </span>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={`${styles.qualityChevron} ${
                  showQualityDetails ? styles.qualityChevronOpen : ''
                }`}
              />
            </button>

            {showQualityDetails && (
              <div id="daily-quality-details" className={styles.qualityPanel}>
                <div className={styles.qualityGrid}>
                  <div className={styles.qualityItem}>
                    <div className={styles.macroBarHeader}>
                      <span className={styles.macroBarName}>Fibras</span>
                      <span className={styles.macroBarValue}>
                        {dailyQuality.itemsWithFiber > 0
                          ? formatNutrientValue(dailyQuality.fiberG, 'g')
                          : '—'}{' '}
                        / {formatTargetNumber(qualityGoals.fiberTargetG)} g
                      </span>
                    </div>
                    <ProgressBar
                      value={dailyQuality.fiberG}
                      max={qualityGoals.fiberTargetG}
                      inactive={dailyQuality.itemsWithFiber === 0}
                      tone="brand"
                      label="Fibras do dia frente à referência informativa"
                    />
                    <span className={styles.qualityHint}>
                      Referência informativa ({formatTargetNumber(qualityGoals.fiberTargetG)} g/dia)
                    </span>
                  </div>

                  <div className={styles.qualityItem}>
                    <div className={styles.macroBarHeader}>
                      <span className={styles.macroBarName}>Sódio</span>
                      <span
                        className={`${styles.macroBarValue} ${
                          dailyQuality.exceededSodiumLimit ? styles.statExceeded : ''
                        }`}
                      >
                        {dailyQuality.itemsWithSodium > 0
                          ? formatNutrientValue(dailyQuality.sodiumMg, 'mg')
                          : '—'}{' '}
                        / {formatTargetNumber(qualityGoals.sodiumLimitMg)} mg
                      </span>
                    </div>
                    <ProgressBar
                      value={dailyQuality.sodiumMg}
                      max={qualityGoals.sodiumLimitMg}
                      inactive={dailyQuality.itemsWithSodium === 0}
                      tone={dailyQuality.exceededSodiumLimit ? 'danger' : 'carbs'}
                      label="Sódio do dia frente ao limite referencial"
                    />
                    <span
                      className={`${styles.qualityHint} ${
                        dailyQuality.exceededSodiumLimit ? styles.qualityWarningText : ''
                      }`}
                    >
                      {dailyQuality.exceededSodiumLimit
                        ? `Acima do limite referencial de ${formatTargetNumber(qualityGoals.sodiumLimitMg)} mg/dia`
                        : `Limite referencial informativo (${formatTargetNumber(qualityGoals.sodiumLimitMg)} mg/dia)`}
                    </span>
                  </div>

                  {dailyQuality.itemsWithSugar > 0 && (
                    <div className={styles.qualityItem}>
                      <div className={styles.macroBarHeader}>
                        <span className={styles.macroBarName}>Açúcares totais</span>
                        <span className={styles.macroBarValue}>
                          {formatNutrientValue(dailyQuality.sugarG, 'g')}
                        </span>
                      </div>
                      <span className={styles.qualityHint}>
                        Soma dos {dailyQuality.itemsWithSugar}{' '}
                        {dailyQuality.itemsWithSugar === 1
                          ? 'alimento com açúcares informados no rótulo'
                          : 'alimentos com açúcares informados no rótulo'}
                      </span>
                    </div>
                  )}
                </div>

                <div className={styles.qualityFooter}>
                  <span className={styles.qualityCoverage}>
                    {dailyQuality.totalItems === 0
                      ? 'Registre alimentos nas refeições para acompanhar fibras e sódio do dia.'
                      : dailyQuality.itemsWithFiber < dailyQuality.totalItems ||
                          dailyQuality.itemsWithSodium < dailyQuality.totalItems
                        ? `Cobertura dos dados: fibras em ${dailyQuality.itemsWithFiber}/${dailyQuality.totalItems} e sódio em ${dailyQuality.itemsWithSodium}/${dailyQuality.totalItems} alimentos com dado disponível.`
                        : `Baseado em todos os ${dailyQuality.totalItems} ${
                            dailyQuality.totalItems === 1 ? 'alimento' : 'alimentos'
                          } do dia.`}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingQualityGoals((open) => !open);
                      setQualityError(null);
                    }}
                  >
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    Ajustar referências
                  </Button>
                </div>

                {editingQualityGoals && (
                  <form
                    className={styles.qualityGoalsForm}
                    onSubmit={handleSaveQualityGoals}
                    noValidate
                  >
                    {qualityError && (
                      <div className={styles.alertError} role="alert">
                        {qualityError}
                      </div>
                    )}
                    <div className={styles.qualityGoalsInputs}>
                      <Input
                        label="Referência de fibras"
                        type="number"
                        min={5}
                        max={100}
                        step="1"
                        unit="g/dia"
                        value={fiberTargetInput}
                        onChange={(e) => setFiberTargetInput(e.target.value)}
                      />
                      <Input
                        label="Limite referencial de sódio"
                        type="number"
                        min={500}
                        max={6000}
                        step="50"
                        unit="mg/dia"
                        value={sodiumLimitInput}
                        onChange={(e) => setSodiumLimitInput(e.target.value)}
                      />
                    </div>
                    <p className={styles.qualityHint}>
                      Referências estritamente informativas — não alteram suas metas calóricas ou
                      de macronutrientes.
                    </p>
                    <div className={styles.qualityGoalsActions}>
                      <Button type="submit" size="sm" disabled={savingQualityGoals}>
                        {savingQualityGoals ? 'Salvando...' : 'Salvar referências'}
                      </Button>
                      {(qualityGoals.isFiberCustom || qualityGoals.isSodiumCustom) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={savingQualityGoals}
                          onClick={() => void handleResetQualityGoals()}
                        >
                          Restaurar padrão
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingQualityGoals(false);
                          setQualityError(null);
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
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
                        aria-label={`Copiar anterior para ${meal.name}`}
                        onClick={() => setCopyingToMeal(meal)}
                      >
                        <Copy size={15} aria-hidden="true" />
                        Copiar anterior
                      </Button>
                      {savedMeals.length > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          aria-label={`Usar modelo em ${meal.name}`}
                          onClick={() => setApplyingTemplateToMeal(meal)}
                        >
                          <BookMarked size={15} aria-hidden="true" />
                          Usar modelo
                        </Button>
                      )}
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
                        <ConfirmInline
                          triggerLabel={`Remover refeição ${meal.name}`}
                          triggerContent={<Trash2 size={15} aria-hidden="true" />}
                          triggerVariant="danger"
                          promptText="Remover refeição?"
                          onConfirm={() => handleRemoveCustomMeal(meal.id)}
                        />
                      )}
                    </div>
                  </div>

                  {meal.items.length === 0 ? (
                    <p className={styles.emptyMeal}>
                      Nenhum alimento registrado nesta refeição. Use &quot;Adicionar alimento&quot;
                      para começar.
                    </p>
                  ) : (
                    <div className={styles.itemList}>
                      {meal.items.map((item) => {
                        const isEditing =
                          editingItem?.mealId === meal.id && editingItem?.itemId === item.id;
                        const display = formatFoodDisplay({
                          name: item.foodName,
                          source: item.foodSource ?? 'taco',
                        });
                        const itemUnit = resolveFoodUnit({
                          name: item.foodName,
                          source: item.foodSource,
                          unit: item.unit,
                        });
                        const inlineMeasures = isEditing
                          ? suggestHouseholdMeasures({
                              name: item.foodName,
                              source: item.foodSource ?? 'taco',
                              unit: itemUnit,
                            })
                          : [];
                        const activeInlineMeasure = isEditing
                          ? (inlineMeasures.find((m) => m.id === editingItem.measureId) ?? null)
                          : null;

                        return (
                          <div key={item.id} className={styles.itemRow}>
                            <div className={styles.itemInfo}>
                              <span
                                className={styles.itemName}
                                title={
                                  display.originalName !== display.primaryName
                                    ? display.originalName
                                    : undefined
                                }
                              >
                                {display.primaryName} ({item.grams} {itemUnit})
                              </span>
                              {display.secondaryDetails && (
                                <span className={styles.itemDetails}>
                                  {display.secondaryDetails}
                                </span>
                              )}
                              <span className={styles.itemMacros}>
                                {formatNutrientValue(item.kcal, 'kcal')} · P:{' '}
                                {formatNutrientValue(item.proteinG, 'g')} · C:{' '}
                                {formatNutrientValue(item.carbsG, 'g')} · G:{' '}
                                {formatNutrientValue(item.fatG, 'g')}
                              </span>
                            </div>

                            <div className={styles.itemControls}>
                              {isEditing ? (
                                <div className={styles.inlineEditWrap}>
                                  <form
                                    className={styles.inlineEditForm}
                                    onSubmit={handleSaveEditedGrams}
                                  >
                                    <input
                                      type="number"
                                      min={1}
                                      max={5000}
                                      step="1"
                                      aria-label={`Nova gramagem para ${display.primaryName}`}
                                      className={styles.inlineGramsInput}
                                      value={editingItem.grams}
                                      onChange={(e) =>
                                        setEditingItem({
                                          ...editingItem,
                                          grams: e.target.value,
                                          measureId: null,
                                          multiplier: 1,
                                        })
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

                                  {inlineMeasures.length > 0 && (
                                    <div
                                      className={styles.inlineMeasuresRow}
                                      role="group"
                                      aria-label="Medidas caseiras rápidas"
                                    >
                                      {inlineMeasures.map((measure) => {
                                        const isActive = editingItem.measureId === measure.id;
                                        return (
                                          <button
                                            key={measure.id}
                                            type="button"
                                            className={`${styles.inlineMeasureChip} ${
                                              isActive ? styles.inlineMeasureChipActive : ''
                                            }`}
                                            onClick={() =>
                                              setEditingItem({
                                                ...editingItem,
                                                grams: String(measure.amount),
                                                measureId: measure.id,
                                                multiplier: 1,
                                              })
                                            }
                                          >
                                            {measure.label} ({measure.amount} {measure.unit})
                                          </button>
                                        );
                                      })}

                                      {activeInlineMeasure && (
                                        <div className={styles.inlineMultipliers}>
                                          <button
                                            type="button"
                                            className={styles.inlineMultBtn}
                                            aria-label="Diminuir porções"
                                            disabled={(editingItem.multiplier ?? 1) <= 0.5}
                                            onClick={() => {
                                              const current = editingItem.multiplier ?? 1;
                                              const next = Math.max(
                                                0.5,
                                                Math.round(
                                                  (current <= 1 ? current - 0.5 : current - 1) * 10,
                                                ) / 10,
                                              );
                                              setEditingItem({
                                                ...editingItem,
                                                grams: String(
                                                  Math.max(
                                                    1,
                                                    Math.round(activeInlineMeasure.amount * next),
                                                  ),
                                                ),
                                                multiplier: next,
                                              });
                                            }}
                                          >
                                            −
                                          </button>
                                          <span className={styles.inlineMultBtnActive}>
                                            {editingItem.multiplier ?? 1}×
                                          </span>
                                          <button
                                            type="button"
                                            className={styles.inlineMultBtn}
                                            aria-label="Aumentar porções"
                                            disabled={(editingItem.multiplier ?? 1) >= 20}
                                            onClick={() => {
                                              const current = editingItem.multiplier ?? 1;
                                              const next = Math.min(
                                                20,
                                                Math.round(
                                                  (current < 1 ? current + 0.5 : current + 1) * 10,
                                                ) / 10,
                                              );
                                              setEditingItem({
                                                ...editingItem,
                                                grams: String(
                                                  Math.max(
                                                    1,
                                                    Math.round(activeInlineMeasure.amount * next),
                                                  ),
                                                ),
                                                multiplier: next,
                                              });
                                            }}
                                          >
                                            +
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    aria-label={`Editar gramas de ${display.primaryName}`}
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
                                    aria-label={`Remover ${display.primaryName}`}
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
          favoriteService={favoriteService}
          onConfirm={handleAddFood}
          onClose={() => setAddingToMeal(null)}
        />
      )}

      {copyingToMeal && user && (
        <CopyMealModal
          userId={user.id}
          targetDate={selectedDate}
          targetMeal={copyingToMeal}
          trackerService={trackerService}
          onConfirm={handleCopyMealFromDate}
          onClose={() => setCopyingToMeal(null)}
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
