import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  Apple,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Flame,
  HelpCircle,
  Minus,
  Pencil,
  Plus,
  Scale,
  Search,
  ShoppingBasket,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalorieTrackerError,
  CalorieTrackerService,
  type RecentCatalogFoodItem,
  type UnifiedCatalogSearchResult,
} from '@/application/CalorieTrackerService';
import { FavoriteFoodError, type FavoriteFoodService } from '@/application/FavoriteFoodService';
import { SavedMealService } from '@/application/SavedMealService';
import { PersistenceContext } from '@/app/providers/persistenceContext';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { Button, Input, Modal, Select } from '@/components/ui';
import {
  calculateFoodHealthScore,
  resolveMicronutrientDailyValues,
} from '@/domain/food/foodHealthScore';
import { isRawFoodItem, suggestHouseholdMeasures } from '@/domain/food/householdMeasures';
import { useModalBackHistory } from '@/hooks/useModalBackHistory';
import {
  customFoodToCatalogFood,
  type CustomFoodDraftInput,
} from '@/domain/tracker/customFoodValidators';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  buildFoodFavoriteKey,
  compareScoredFoodEntries,
  getCatalogFoodIndexEntry,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
} from '@/domain/tracker/foodSearch';
import {
  detectSupplementGuidance,
  type SupplementGuidanceInfo,
  type SupplementLabelPrefill,
} from '@/domain/tracker/supplementGuidance';
import {
  buildScaledSavedMealItems,
  calculateRecipeBreakdown,
  MAX_RECIPE_YIELD_SERVINGS,
  resolveRecipeYieldServings,
} from '@/domain/tracker/savedMealUtils';
import {
  calculatePortionNutrients,
  formatNutrientValue,
  normalizeSearchText,
  resolveFoodEnergy,
} from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
  CustomFood,
  FoodSource,
  FoodUnit,
  MealSection,
  SavedMeal,
  SavedMealItem,
} from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { QuickCreateFoodForm, type QuickCreateFoodPrefill } from './QuickCreateFoodForm';
import { RecipeBuilderModal } from './RecipeBuilderModal';
import styles from './AddFoodModal.module.css';

const MEASURE_MULTIPLIERS = [1, 2, 3] as const;
const MIN_MEASURE_MULTIPLIER = 0.5;
const MAX_MEASURE_MULTIPLIER = 20;
const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 180;
const ptBrCollator = new Intl.Collator('pt-BR');

type CollectionFilterValue = 'all' | 'recent' | 'favorites' | 'custom' | 'recipes';
type MobileStep = 'browse' | 'confirm';
type CreateStep = 'none' | 'choose' | 'food' | 'recipe';

export interface AddFoodBatchItem {
  foodId: string;
  grams: number;
  foodSource: FoodSource;
  food: CatalogFood;
}

interface AddFoodDraftItem {
  draftId: string;
  food: CatalogFood;
  grams: number;
  unit: FoodUnit;
}

interface DraftKeySummary {
  count: number;
  totalGrams: number;
  unit: FoodUnit;
}

export interface AddFoodModalProps {
  userId: string;
  mealName: string;
  trackerService: CalorieTrackerService;
  /** Serviço opcional de favoritos por usuário (pré-carregado 1x na abertura do modal). */
  favoriteService?: FavoriteFoodService;
  /** Lista opcional de receitas/refeições salvas pré-carregada; quando omitida, tenta carregar do contexto local. */
  savedMeals?: SavedMeal[];
  /** Serviço opcional de receitas/refeições salvas; quando omitido, usa fallback via PersistenceContext. */
  savedMealService?: SavedMealService;
  /** Callback disparado após salvar uma nova receita pelo menu de criação. */
  onSavedMealsChanged?: () => Promise<void> | void;
  /** Oculta a pílula "Receitas" quando o modal está sendo usado como seletor de ingredientes de uma receita. */
  hideRecipesFilter?: boolean;
  /** Eleva o empilhamento do modal quando aberto por cima de outra sobreposição (ex.: RecipeBuilderModal). */
  nested?: boolean;
  /** Quando informados (modo diário), permite trocar a refeição de destino e criar novas refeições inline. */
  meals?: MealSection[];
  selectedMealId?: string;
  onSelectMealId?: (mealId: string) => void;
  onCreateMeal?: (mealName: string) => Promise<MealSection>;
  onConfirm: (
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    food: CatalogFood,
    targetMealId?: string,
  ) => Promise<void>;
  /** Gravação em lote dos itens da listinha antes de fechar a modal. */
  onConfirmBatch?: (items: AddFoodBatchItem[], targetMealId?: string) => Promise<void>;
  onClose: () => void;
}

interface FoodResultRowProps {
  food: CatalogFood;
  selected: boolean;
  recentGrams?: number;
  draftSummary?: DraftKeySummary;
  onSelect: (food: CatalogFood) => void;
  onQuickAdd?: (food: CatalogFood) => void;
}

const FoodResultRow = memo(function FoodResultRow({
  food,
  selected,
  recentGrams,
  draftSummary,
  onSelect,
  onQuickAdd,
}: FoodResultRowProps) {
  const energy = resolveFoodEnergy(food);
  const display = formatFoodDisplay(food);
  const foodUnit = resolveFoodUnit(food);

  const prepText = display.preparationLabel;
  const kcalText =
    typeof energy.kcalPer100g === 'number'
      ? `${Math.round(energy.kcalPer100g).toLocaleString('pt-BR')} kcal`
      : energy.kcalPer100g === 'Tr'
        ? 'Tr'
        : '—';

  const detailParts =
    food.source === 'supplement'
      ? ['Genérico · Estimativa']
      : food.source === 'custom'
        ? ['Personalizado', display.secondaryDetails].filter(Boolean)
        : [prepText, display.secondaryDetails].filter(Boolean);

  const baseSubtitle = detailParts.length > 0 ? detailParts.join(' · ') : food.category;

  const shortSubtitle = !energy.isLoggable
    ? 'Dados indisponíveis na fonte'
    : recentGrams !== undefined
      ? `${baseSubtitle} · Última: ${formatNutrientValue(recentGrams, foodUnit)}`
      : baseSubtitle;

  return (
    <div
      className={`${styles.resultItemSimplified} ${
        selected ? styles.resultItemSimplifiedSelected : ''
      } ${draftSummary ? styles.resultItemSimplifiedInList : ''}`}
    >
      <button
        type="button"
        role="option"
        aria-selected={selected}
        className={styles.resultSimpleBtn}
        onClick={() => onSelect(food)}
      >
        <div className={styles.resultSimpleLeft}>
          <span className={styles.resultSimpleName}>{display.primaryName}</span>
          <span className={styles.resultSimpleSub}>{shortSubtitle}</span>
          {draftSummary && (
            <span className={styles.inListBadgeSimple}>
              Na listinha · {formatNutrientValue(draftSummary.totalGrams, draftSummary.unit)}
            </span>
          )}
        </div>

        <div className={styles.resultSimpleRight}>
          <div className={styles.resultSimpleEnergy}>
            <strong className={styles.resultSimpleKcal}>{kcalText}</strong>
            <span className={styles.resultSimpleUnit}>/ 100{foodUnit}</span>
          </div>
        </div>
      </button>

      <button
        type="button"
        className={`${styles.resultSimpleIndicator} ${styles.resultSimpleQuickAddBtn} ${
          draftSummary ? styles.resultSimpleIndicatorActive : ''
        }`}
        aria-label={`Incluir ${display.primaryName} na listinha`}
        title="Incluir na listinha em 1 toque"
        onClick={(event) => {
          event.stopPropagation();
          (onQuickAdd ?? onSelect)(food);
        }}
      >
        {draftSummary ? (
          <span className={styles.quickAddCount}>{draftSummary.count}</span>
        ) : (
          <Plus size={16} aria-hidden="true" />
        )}
      </button>
    </div>
  );
});

interface FoodResultsListProps {
  items: CatalogFood[];
  totalMatches: number;
  selectedFoodId: string | null;
  totalFavoritesCount: number;
  recentGramsByKey: ReadonlyMap<string, number>;
  draftSummaryByKey: ReadonlyMap<string, DraftKeySummary>;
  totalRecentCount: number;
  searching: boolean;
  simplified?: boolean;
  sourceFilter: CollectionFilterValue;
  hasActiveFilters: boolean;
  query: string;
  category: string;
  supplementGuidance: SupplementGuidanceInfo | null;
  onSelectFood: (food: CatalogFood) => void;
  onQuickAddFood: (food: CatalogFood) => void;
  onExploreCatalog: () => void;
  onLoadMore: () => void;
  onClearFilters: () => void;
  onOpenQuickCreate?: () => void;
  onOpenSupplementPrefill?: (prefill: SupplementLabelPrefill, nameOverride?: string) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

const FoodResultsList = memo(function FoodResultsList({
  items,
  totalMatches,
  selectedFoodId,
  totalFavoritesCount,
  recentGramsByKey,
  draftSummaryByKey,
  totalRecentCount,
  searching,
  simplified = false,
  sourceFilter,
  hasActiveFilters,
  query,
  category,
  supplementGuidance,
  onSelectFood,
  onQuickAddFood,
  onExploreCatalog,
  onLoadMore,
  onClearFilters,
  onOpenQuickCreate,
  onOpenSupplementPrefill,
  onKeyDown,
}: FoodResultsListProps) {
  const hasMore = items.length < totalMatches;

  const isEmptyRecent =
    sourceFilter === 'recent' && totalRecentCount === 0 && !query && !category;
  const isEmptyFavorites =
    sourceFilter === 'favorites' && totalFavoritesCount === 0 && !query && !category;

  return (
    <div
      className={`${styles.results} ${simplified ? styles.resultsSimplified : ''}`}
      role="listbox"
      aria-label="Resultados de alimentos"
      onKeyDown={onKeyDown}
    >
      {supplementGuidance && onOpenSupplementPrefill && (
        <div className={styles.supplementGuidance} role="note">
          <div className={styles.supplementGuidanceText}>
            <strong>{supplementGuidance.title}</strong>
            <span>{supplementGuidance.description}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              onOpenSupplementPrefill(
                supplementGuidance.suggestedPrefill,
                query.trim() || undefined,
              )
            }
          >
            Cadastrar meu produto pelo rótulo
          </Button>
        </div>
      )}

      {searching && items.length === 0 ? (
        <div className={styles.empty}>Carregando catálogo nutricional...</div>
      ) : items.length === 0 ? (
        <div className={styles.empty}>
          <span>
            {isEmptyRecent
              ? 'Os alimentos que você registrar nas suas refeições aparecerão aqui para lançamento rápido.'
              : sourceFilter === 'recent'
                ? 'Nenhum alimento recente encontrado para os filtros informados.'
                : isEmptyFavorites
                  ? 'Você ainda não marcou alimentos como favoritos. Toque na estrela em qualquer alimento das outras abas para acessá-lo rapidamente aqui.'
                  : sourceFilter === 'favorites'
                    ? 'Nenhum favorito encontrado para os filtros informados.'
                    : sourceFilter === 'custom' && !query && !category
                      ? 'Você ainda não cadastrou alimentos personalizados.'
                      : 'Nenhum alimento encontrado para os filtros informados.'}
          </span>
          {isEmptyRecent || isEmptyFavorites ? (
            <Button type="button" size="sm" variant="secondary" onClick={onExploreCatalog}>
              Explorar catálogo
            </Button>
          ) : (
            hasActiveFilters && (
              <Button type="button" size="sm" variant="secondary" onClick={onClearFilters}>
                Limpar filtros
              </Button>
            )
          )}
          {sourceFilter === 'custom' && onOpenQuickCreate && (
            <Button type="button" size="sm" variant="secondary" onClick={onOpenQuickCreate}>
              Criar alimento personalizado
            </Button>
          )}
        </div>
      ) : (
        <>
          {items.map((food) => {
            const key = buildFoodFavoriteKey(food.source, food.id);
            return (
              <FoodResultRow
                key={`${food.source}:${food.id}`}
                food={food}
                selected={selectedFoodId === food.id}
                recentGrams={sourceFilter === 'recent' ? recentGramsByKey.get(key) : undefined}
                draftSummary={draftSummaryByKey.get(key)}
                onSelect={onSelectFood}
                onQuickAdd={onQuickAddFood}
              />
            );
          })}

          {hasMore && (
            <div className={styles.loadMoreWrap}>
              <Button type="button" size="sm" variant="secondary" onClick={onLoadMore}>
                Carregar mais resultados ({totalMatches - items.length} restantes)
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
});

interface FoodSearchFieldProps {
  syncVersion: number;
  syncedValue: string;
  autoFocus?: boolean;
  wrapRef: { current: HTMLDivElement | null };
  liveValueRef: { current: string };
  onDebouncedChange: (value: string) => void;
}

const FoodSearchField = memo(function FoodSearchField({
  syncVersion,
  syncedValue,
  autoFocus,
  wrapRef,
  liveValueRef,
  onDebouncedChange,
}: FoodSearchFieldProps) {
  const [localValue, setLocalValue] = useState(() => liveValueRef.current || syncedValue);
  const lastSyncVersionRef = useRef(syncVersion);

  useEffect(() => {
    if (lastSyncVersionRef.current !== syncVersion) {
      lastSyncVersionRef.current = syncVersion;
      setLocalValue(syncedValue);
      liveValueRef.current = syncedValue;
    }
  }, [liveValueRef, syncVersion, syncedValue]);

  useEffect(() => {
    if (localValue === '') {
      onDebouncedChange('');
      return;
    }
    const timer = window.setTimeout(() => {
      onDebouncedChange(localValue);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [localValue, onDebouncedChange]);

  return (
    <div ref={wrapRef} className={styles.searchFieldBox}>
      <Search size={17} aria-hidden="true" className={styles.searchFieldIcon} />
      <input
        aria-label="Pesquisar alimento"
        type="search"
        enterKeyHint="search"
        className={styles.searchFieldInput}
        placeholder="Qual alimento você comeu?"
        value={localValue}
        onChange={(e) => {
          const nextVal = e.target.value;
          liveValueRef.current = nextVal;
          setLocalValue(nextVal);
        }}
        autoFocus={autoFocus}
      />
    </div>
  );
});

function savedMealItemToCatalogFood(item: SavedMealItem): CatalogFood {
  return {
    id: item.foodId,
    source: item.foodSource,
    tacoCode: null,
    tbcaCode: null,
    name: item.foodName,
    category: 'Receita salva',
    ...(item.unit ? { unit: item.unit } : {}),
    preparation: null,
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: null,
    per100g: {
      kcal: item.snapshotPer100g.kcal,
      proteinG: item.snapshotPer100g.proteinG,
      carbsG: item.snapshotPer100g.carbsG,
      fatG: item.snapshotPer100g.fatG,
      fiberG: item.snapshotPer100g.fiberG ?? null,
      calciumMg: null,
      ironMg: null,
      sodiumMg: item.snapshotPer100g.sodiumMg ?? null,
      cholesterolMg: null,
      saturatedFatG: null,
      sugarG: item.snapshotPer100g.sugarG ?? null,
    },
  };
}

export function AddFoodModal({
  userId,
  mealName,
  trackerService,
  favoriteService,
  savedMeals: savedMealsProp,
  savedMealService: savedMealServiceProp,
  onSavedMealsChanged,
  hideRecipesFilter = false,
  nested = false,
  meals,
  selectedMealId,
  onSelectMealId,
  onCreateMeal,
  onConfirm,
  onConfirmBatch,
  onClose,
}: AddFoodModalProps) {
  const persistenceCtx = useContext(PersistenceContext);
  const isMobileLayout = useMediaQuery('(max-width: 820px)');
  const isMobileLayoutRef = useRef(isMobileLayout);
  isMobileLayoutRef.current = isMobileLayout;
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const {
    isSimplifiedActive,
    householdMeasuresEnabled,
    simplifiedHouseholdMeasuresEnabled,
    updateUiPreferences,
  } = useUiPreferences();
  const useSimplifiedModal = isSimplifiedActive;
  const useSimplifiedModalRef = useRef(useSimplifiedModal);
  useSimplifiedModalRef.current = useSimplifiedModal;
  const [householdEnabled, setHouseholdEnabled] = useState<boolean>(
    useSimplifiedModal ? simplifiedHouseholdMeasuresEnabled : householdMeasuresEnabled,
  );
  const [createStep, setCreateStep] = useState<CreateStep>('none');
  const createStepRef = useRef<CreateStep>(createStep);
  createStepRef.current = createStep;
  const showQuickCreate = createStep === 'food';
  const [quickCreatePrefill, setQuickCreatePrefill] = useState<QuickCreateFoodPrefill | null>(null);
  const [selectedMeasureId, setSelectedMeasureId] = useState<string | null>(null);
  const [measureMultiplier, setMeasureMultiplier] = useState<number>(1);
  const [multiplierInput, setMultiplierInput] = useState<string>('1');
  const [showVisualGuide, setShowVisualGuide] = useState(false);

  useEffect(() => {
    setHouseholdEnabled(
      useSimplifiedModal ? simplifiedHouseholdMeasuresEnabled : householdMeasuresEnabled,
    );
  }, [householdMeasuresEnabled, simplifiedHouseholdMeasuresEnabled, useSimplifiedModal]);

  const [mobileStep, setMobileStep] = useState<MobileStep>('browse');
  const [hasVisitedConfirmStep, setHasVisitedConfirmStep] = useState(false);
  const [searchSyncState, setSearchSyncState] = useState({ version: 0, value: '' });
  const liveQueryRef = useRef('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sourceFilter, setSourceFilter] = useState<CollectionFilterValue>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const handleDebouncedQueryChange = useCallback((nextQuery: string) => {
    setDebouncedQuery((prev) => {
      if (prev === nextQuery) return prev;
      setVisibleCount(PAGE_SIZE);
      return nextQuery;
    });
  }, []);

  // Pré-carregamento isolado ao ciclo de vida do modal (sempre atualizado ao reabrir o modal)
  const [preloadedCustomFoods, setPreloadedCustomFoods] = useState<CustomFood[] | null>(null);
  const [favoriteFoods, setFavoriteFoods] = useState<CatalogFood[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(!favoriteService);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<RecentCatalogFoodItem[]>([]);
  const [recentReady, setRecentReady] = useState(false);
  const [searchResult, setSearchResult] = useState<UnifiedCatalogSearchResult>({
    items: [],
    totalMatches: 0,
    tacoMatches: 0,
    tbcaMatches: 0,
    supplementMatches: 0,
    customMatches: 0,
    hasMore: false,
  });
  const [searching, setSearching] = useState(true);
  const [selectedFood, setSelectedFood] = useState<CatalogFood | null>(null);
  const [draftItems, setDraftItems] = useState<AddFoodDraftItem[]>([]);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [reviewListOpen, setReviewListOpen] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [gramsInput, setGramsInput] = useState('100');
  const gramsInputRef = useRef(gramsInput);
  gramsInputRef.current = gramsInput;
  const gramsTouchedRef = useRef(false);
  const preserveGramsOnNextSelectRef = useRef(false);

  const [activeMealId, setActiveMealId] = useState<string | undefined>(selectedMealId);
  const [showCreateMeal, setShowCreateMeal] = useState(false);
  const [newMealName, setNewMealName] = useState('');
  const [creatingMeal, setCreatingMeal] = useState(false);
  const [mealError, setMealError] = useState<string | null>(null);
  const [mealNotice, setMealNotice] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadedSavedMeals, setLoadedSavedMeals] = useState<SavedMeal[]>(savedMealsProp ?? []);
  const [recipeServingsById, setRecipeServingsById] = useState<Record<string, number>>({});
  const [applyingRecipeId, setApplyingRecipeId] = useState<string | null>(null);
  const searchSeqRef = useRef(0);
  const drawerTouchStartYRef = useRef<number | null>(null);
  const [drawerDragOffsetY, setDrawerDragOffsetY] = useState(0);

  const resolvedSavedMealService = useMemo(() => {
    if (savedMealServiceProp) return savedMealServiceProp;
    if (!persistenceCtx) return null;
    return new SavedMealService(
      persistenceCtx.savedMeals,
      persistenceCtx.foodCatalog,
      persistenceCtx.customFoods,
      persistenceCtx.mealLogs,
      persistenceCtx.tbcaCatalog,
    );
  }, [persistenceCtx, savedMealServiceProp]);

  useEffect(() => {
    setActiveMealId(selectedMealId);
  }, [selectedMealId]);

  useEffect(() => {
    if (!isMobileLayout) {
      setMobileStep('browse');
    }
  }, [isMobileLayout]);

  const handleRequestClose = useCallback((): boolean | void => {
    if (saving) return false;
    if (draftItems.length > 0) {
      setDiscardConfirmOpen(true);
      return false;
    }
    onClose();
    return true;
  }, [draftItems.length, onClose, saving]);

  useModalBackHistory({
    active: !useSimplifiedModal && isMobileLayout && mobileStep === 'confirm' && Boolean(selectedFood) && !showQuickCreate,
    onBack: () => setMobileStep('browse'),
  });

  useModalBackHistory({
    active: Boolean(useSimplifiedModal && !showQuickCreate && selectedFood),
    onBack: () => setSelectedFood(null),
  });

  useModalBackHistory({
    active: createStep === 'choose',
    onBack: () => setCreateStep('none'),
  });

  useModalBackHistory({
    active: showQuickCreate,
    onBack: () => {
      setCreateStep('none');
      setQuickCreatePrefill(null);
    },
  });

  useModalBackHistory({
    active: discardConfirmOpen,
    onBack: () => setDiscardConfirmOpen(false),
  });

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (createStep === 'recipe') {
          return;
        }
        if (discardConfirmOpen) {
          setDiscardConfirmOpen(false);
        } else if (showCreateMeal) {
          setShowCreateMeal(false);
          setMealError(null);
        } else if (createStep === 'food' || createStep === 'choose') {
          setCreateStep('none');
          setQuickCreatePrefill(null);
        } else if (isMobileLayout && mobileStep === 'confirm') {
          setMobileStep('browse');
        } else {
          handleRequestClose();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    createStep,
    discardConfirmOpen,
    handleRequestClose,
    isMobileLayout,
    mobileStep,
    showCreateMeal,
  ]);

  const favoriteKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const food of favoriteFoods) {
      keys.add(buildFoodFavoriteKey(food.source, food.id));
    }
    return keys;
  }, [favoriteFoods]);
  const favoriteKeysRef = useRef<ReadonlySet<string>>(favoriteKeys);
  favoriteKeysRef.current = favoriteKeys;

  const recentGramsByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of recentItems) {
      map.set(buildFoodFavoriteKey(item.food.source, item.food.id), item.lastGrams);
    }
    return map;
  }, [recentItems]);
  const recentGramsByKeyRef = useRef<ReadonlyMap<string, number>>(recentGramsByKey);
  recentGramsByKeyRef.current = recentGramsByKey;

  const sourceFilterRef = useRef<CollectionFilterValue>(sourceFilter);
  sourceFilterRef.current = sourceFilter;

  // Carrega os alimentos personalizados, recentes e favoritos do usuário uma única vez na abertura do modal
  useEffect(() => {
    let mounted = true;
    async function loadPreloadedData() {
      const customList = await trackerService.listUserCustomFoods(userId);
      if (!mounted) return;
      setPreloadedCustomFoods((prev) => {
        if (!prev || prev.length === 0) return customList;
        const existingIds = new Set(customList.map((item) => item.id));
        return [...prev.filter((item) => !existingIds.has(item.id)), ...customList];
      });

      const [favResult, recentResult, savedList] = await Promise.all([
        favoriteService
          ? favoriteService.listFavoriteCatalogFoods(userId, customList).catch(() => [])
          : Promise.resolve<CatalogFood[]>([]),
        trackerService.listRecentCatalogFoods(userId, 20, customList).catch(() => []),
        savedMealsProp !== undefined
          ? Promise.resolve(savedMealsProp)
          : persistenceCtx?.savedMeals
            ? persistenceCtx.savedMeals.listByUser(userId).catch(() => [])
            : Promise.resolve<SavedMeal[]>([]),
      ]);

      if (!mounted) return;
      setFavoriteFoods(favResult);
      setFavoritesReady(true);
      setRecentItems(recentResult);
      setRecentReady(true);
      setLoadedSavedMeals(savedList);
    }
    void loadPreloadedData();
    return () => {
      mounted = false;
    };
  }, [trackerService, favoriteService, persistenceCtx, savedMealsProp, userId]);

  // Visão dedicada da aba Recentes (síncrona em memória, ordem mais recente quando sem busca)
  const recentView = useMemo(() => {
    const recentFoods = recentItems.map((entry) => entry.food);
    const availableCategories = Array.from(
      new Set(recentFoods.map((food) => food.category).filter(Boolean)),
    ).sort((a, b) => ptBrCollator.compare(a, b));

    const effectiveCategory =
      category && availableCategories.includes(category) ? category : '';
    const parsedQuery = parseFoodSearchQuery(debouncedQuery);
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;

    let filtered = recentFoods;
    if (effectiveCategory) {
      filtered = filtered.filter((food) => food.category === effectiveCategory);
    }

    if (hasQuery) {
      const scored = filtered
        .map((food) => {
          const entry = getCatalogFoodIndexEntry(food);
          return {
            food,
            entry,
            score: scoreFoodSearchEntry(entry, parsedQuery),
          };
        })
        .filter(({ entry }) => matchesFoodSearchEntry(entry, parsedQuery))
        .sort((a, b) => compareScoredFoodEntries(a, b, true));

      filtered = scored.map((row) => row.food);
    }

    return {
      items: filtered,
      categories: availableCategories,
      effectiveCategory,
    };
  }, [recentItems, category, debouncedQuery]);

  // Visão dedicada da aba Favoritos (síncrona em memória, ordem mais recente quando sem busca)
  const favoritesView = useMemo(() => {
    const availableCategories = Array.from(
      new Set(favoriteFoods.map((food) => food.category).filter(Boolean)),
    ).sort((a, b) => ptBrCollator.compare(a, b));

    const effectiveCategory =
      category && availableCategories.includes(category) ? category : '';
    const parsedQuery = parseFoodSearchQuery(debouncedQuery);
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;

    let filtered = favoriteFoods;
    if (effectiveCategory) {
      filtered = filtered.filter((food) => food.category === effectiveCategory);
    }

    if (hasQuery) {
      const scored = filtered
        .map((food) => {
          const entry = getCatalogFoodIndexEntry(food);
          return {
            food,
            entry,
            score: scoreFoodSearchEntry(entry, parsedQuery),
          };
        })
        .filter(({ entry }) => matchesFoodSearchEntry(entry, parsedQuery))
        .sort((a, b) => compareScoredFoodEntries(a, b, true));

      filtered = scored.map((row) => row.food);
    }

    return {
      items: filtered,
      categories: availableCategories,
      effectiveCategory,
    };
  }, [favoriteFoods, category, debouncedQuery]);

  // Coleções locais (Recentes e Favoritos) sincronizam imediatamente sem buscar TACO/TBCA
  useEffect(() => {
    if (sourceFilter === 'recent') {
      if (!recentReady) return;
      if (recentView.effectiveCategory !== category) {
        setCategory('');
      }
      setSearching(false);
      setSelectedFood((prev) => {
        if (useSimplifiedModalRef.current) {
          return prev && recentView.items.some((f) => f.id === prev.id && f.source === prev.source)
            ? prev
            : null;
        }
        const next =
          prev && recentView.items.some((f) => f.id === prev.id && f.source === prev.source)
            ? prev
            : (recentView.items[0] ?? null);
        if (next && !gramsTouchedRef.current) {
          const lastGrams = recentGramsByKeyRef.current.get(
            buildFoodFavoriteKey(next.source, next.id),
          );
          setGramsInput(
            lastGrams !== undefined
              ? String(lastGrams)
              : next.servingGrams !== null
                ? String(next.servingGrams)
                : '100',
          );
        }
        return next;
      });
      return;
    }

    if (sourceFilter === 'favorites') {
      if (!favoritesReady) return;
      if (favoritesView.effectiveCategory !== category) {
        setCategory('');
      }
      setSearching(false);
      setSelectedFood((prev) => {
        if (prev && favoritesView.items.some((f) => f.id === prev.id && f.source === prev.source)) {
          return prev;
        }
        if (useSimplifiedModalRef.current) {
          return null;
        }
        const next = favoritesView.items[0] ?? null;
        if (next && !gramsTouchedRef.current) {
          setGramsInput(next.servingGrams !== null ? String(next.servingGrams) : '100');
        }
        return next;
      });
    }
  }, [sourceFilter, recentReady, recentView, favoritesReady, favoritesView, category]);

  // Busca paginada no catálogo geral (TACO + TBCA + Suplementos + Personalizados) isolada de favoritos/recentes/receitas
  useEffect(() => {
    if (sourceFilter === 'recent' || sourceFilter === 'favorites' || sourceFilter === 'recipes') {
      return;
    }

    const needsCustomFoods = sourceFilter === 'all' || sourceFilter === 'custom';
    if ((needsCustomFoods && preloadedCustomFoods === null) || !favoritesReady) return;

    let mounted = true;
    const seq = ++searchSeqRef.current;
    const customFoodsArg = preloadedCustomFoods ?? undefined;
    const favoriteKeysArg = favoriteKeysRef.current;
    const catalogSource: 'all' | FoodSource = sourceFilter === 'custom' ? 'custom' : 'all';

    async function runSearch() {
      const res = await trackerService.searchCatalogWithMeta(userId, {
        query: debouncedQuery,
        category: category || undefined,
        source: catalogSource,
        limit: visibleCount,
        preloadedCustomFoods: customFoodsArg,
        favoriteKeys: favoriteKeysArg,
      });

      if (!mounted || seq !== searchSeqRef.current) return;

      setSearchResult(res);
      setSearching(false);
      if (createStepRef.current !== 'none') {
        return;
      }
      const prevSelected = selectedFoodRef.current;
      if (
        prevSelected &&
        (prevSelected.source === 'custom' || res.items.some((f) => f.id === prevSelected.id))
      ) {
        return;
      }
      if (useSimplifiedModalRef.current) {
        setSelectedFood(null);
        return;
      }
      const next = res.items[0] ?? null;
      setSelectedFood(next);
      if (next && !gramsTouchedRef.current) {
        setGramsInput(next.servingGrams !== null ? String(next.servingGrams) : '100');
      }
    }

    void runSearch();
    return () => {
      mounted = false;
    };
  }, [
    trackerService,
    userId,
    debouncedQuery,
    category,
    sourceFilter,
    preloadedCustomFoods,
    favoritesReady,
    visibleCount,
  ]);

  const activeItemsPool =
    sourceFilter === 'recent'
      ? recentView.items
      : sourceFilter === 'favorites'
        ? favoritesView.items
        : searchResult.items;
  const activeTotalMatches =
    sourceFilter === 'recent'
      ? recentView.items.length
      : sourceFilter === 'favorites'
        ? favoritesView.items.length
        : searchResult.totalMatches;

  const visibleItems = useMemo(
    () => activeItemsPool.slice(0, visibleCount),
    [activeItemsPool, visibleCount],
  );

  const activeMealName = useMemo(() => {
    if (meals && activeMealId) {
      const found = meals.find((m) => m.id === activeMealId);
      if (found) return found.name;
    }
    return mealName;
  }, [meals, activeMealId, mealName]);

  const mealOptions = useMemo(
    () => (meals ? meals.map((m) => ({ value: m.id, label: m.name })) : []),
    [meals],
  );

  const parsedGrams = Number(gramsInput.replace(',', '.'));
  const validGrams = Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 0;

  const preview = useMemo(() => {
    if (!selectedFood || validGrams <= 0) return null;
    return calculatePortionNutrients(selectedFood, validGrams);
  }, [selectedFood, validGrams]);

  useEffect(() => {
    setSelectedMeasureId(null);
    setMeasureMultiplier(1);
    setMultiplierInput('1');
    setShowVisualGuide(false);
  }, [selectedFood?.id, selectedFood?.source]);

  const hasActiveFilters = debouncedQuery.trim() !== '' || category !== '' || sourceFilter !== 'all';
  const canCreateCustom = trackerService.canCreateCustomFood();

  const handleToggleHouseholdMode = useCallback(() => {
    setHouseholdEnabled((prev) => {
      const next = !prev;
      void updateUiPreferences(
        useSimplifiedModalRef.current
          ? { simplifiedHouseholdMeasuresEnabled: next }
          : { householdMeasuresEnabled: next },
      );
      return next;
    });
  }, [updateUiPreferences]);

  const draftSummaryByKey = useMemo(() => {
    const map = new Map<string, DraftKeySummary>();
    for (const item of draftItems) {
      const key = buildFoodFavoriteKey(item.food.source, item.food.id);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalGrams += item.grams;
      } else {
        map.set(key, { count: 1, totalGrams: item.grams, unit: item.unit });
      }
    }
    return map;
  }, [draftItems]);

  const draftTotals = useMemo(() => {
    let totalKcal = 0;
    for (const item of draftItems) {
      const calc = calculatePortionNutrients(item.food, item.grams);
      if (typeof calc.nutrients.kcal === 'number') {
        totalKcal += calc.nutrients.kcal;
      }
    }
    return {
      count: draftItems.length,
      totalKcal: Math.round(totalKcal),
    };
  }, [draftItems]);

  const resolveInitialGramsForFood = useCallback((food: CatalogFood): number => {
    if (sourceFilterRef.current === 'recent') {
      const lastGrams = recentGramsByKeyRef.current.get(
        buildFoodFavoriteKey(food.source, food.id),
      );
      if (lastGrams !== undefined && lastGrams > 0) {
        return lastGrams;
      }
    }
    if (food.servingGrams !== null && food.servingGrams > 0) {
      return food.servingGrams;
    }
    const measures = suggestHouseholdMeasures(food);
    if (householdEnabled && measures.length > 0) {
      return measures[0].amount;
    }
    return 100;
  }, [householdEnabled]);

  const upsertDraftItem = useCallback(
    (food: CatalogFood, grams: number, targetDraftId: string | null = null): string | null => {
      if (grams <= 0) return null;
      const portionCheck = calculatePortionNutrients(food, grams);
      if (!portionCheck.isLoggable) return null;
      const unit = resolveFoodUnit(food);

      if (targetDraftId) {
        setDraftItems((prev) =>
          prev.map((entry) =>
            entry.draftId === targetDraftId ? { ...entry, food, grams, unit } : entry,
          ),
        );
        return targetDraftId;
      }

      const nextDraftId = crypto.randomUUID();
      setDraftItems((prev) => [...prev, { draftId: nextDraftId, food, grams, unit }]);
      setDiscardConfirmOpen(false);
      return nextDraftId;
    },
    [],
  );

  const handleRemoveDraftItem = useCallback(
    (draftId: string) => {
      setDraftItems((prev) => {
        const next = prev.filter((item) => item.draftId !== draftId);
        if (next.length === 0) {
          setReviewListOpen(false);
          setDiscardConfirmOpen(false);
        }
        return next;
      });
      setEditingDraftId((prevId) => (prevId === draftId ? null : prevId));
    },
    [],
  );



  const handleQuickCreateFood = useCallback(
    async (input: CustomFoodDraftInput): Promise<CustomFood> => {
      const created = await trackerService.createCustomFood(userId, input);
      const catalogFood = customFoodToCatalogFood(created);
      setPreloadedCustomFoods((prev) => [created, ...(prev ?? [])]);
      setCreateStep('none');
      setSourceFilter('all');
      setCategory('');
      liveQueryRef.current = '';
      setSearchSyncState((prev) => ({ version: prev.version + 1, value: '' }));
      setDebouncedQuery('');
      setSelectedFood(catalogFood);
      setSelectedMeasureId(null);
      setMeasureMultiplier(1);
      setMultiplierInput('1');
      const initialGrams = created.servingGrams !== null ? created.servingGrams : 100;
      setGramsInput(String(initialGrams));
      gramsTouchedRef.current = created.servingGrams !== null;
      setError(null);
      if (!useSimplifiedModalRef.current && isMobileLayoutRef.current) {
        setHasVisitedConfirmStep(true);
        setMobileStep('confirm');
      }
      return created;
    },
    [trackerService, userId],
  );

  const handleSelectFood = useCallback(
    (food: CatalogFood) => {
      if (useSimplifiedModalRef.current) {
        let deselected = false;
        setSelectedFood((prev) => {
          if (prev && prev.id === food.id && prev.source === food.source) {
            deselected = true;
            return null;
          }
          return food;
        });
        setEditingDraftId(null);
        setDrawerDragOffsetY(0);
        if (deselected) {
          setError(null);
          return;
        }
        setSelectedMeasureId(null);
        setMeasureMultiplier(1);
        setMultiplierInput('1');
        setError(null);
        const initialGrams = resolveInitialGramsForFood(food);
        setGramsInput(String(initialGrams));
        gramsTouchedRef.current = false;
        return;
      }

      setSelectedFood(food);
      setEditingDraftId(null);
      setSelectedMeasureId(null);
      setMeasureMultiplier(1);
      setMultiplierInput('1');
      setError(null);

      let resolvedGrams = resolveInitialGramsForFood(food);
      if (preserveGramsOnNextSelectRef.current) {
        const currentParsed = Number(gramsInputRef.current.replace(',', '.'));
        if (Number.isFinite(currentParsed) && currentParsed > 0) {
          resolvedGrams = currentParsed;
        }
        preserveGramsOnNextSelectRef.current = false;
      } else {
        gramsTouchedRef.current = false;
      }

      setGramsInput(String(resolvedGrams));
      if (isMobileLayoutRef.current) {
        setHasVisitedConfirmStep(true);
        setMobileStep('confirm');
      }
    },
    [resolveInitialGramsForFood],
  );

  const handleQuickAddFood = useCallback(
    (food: CatalogFood) => {
      const grams = resolveInitialGramsForFood(food);
      const check = calculatePortionNutrients(food, grams);
      if (!check.isLoggable) {
        handleSelectFood(food);
        return;
      }
      const addedId = upsertDraftItem(food, grams);
      setError(null);
      if (!useSimplifiedModalRef.current) {
        setSelectedFood(food);
        setGramsInput(String(grams));
        setEditingDraftId(addedId);
      }
    },
    [handleSelectFood, resolveInitialGramsForFood, upsertDraftItem],
  );

  const handleEditDraftItem = useCallback(
    (item: AddFoodDraftItem) => {
      setSelectedFood(item.food);
      setEditingDraftId(item.draftId);
      setSelectedMeasureId(null);
      setMeasureMultiplier(1);
      setMultiplierInput('1');
      setGramsInput(String(item.grams));
      gramsTouchedRef.current = true;
      setReviewListOpen(false);
      setError(null);
      if (isMobileLayoutRef.current && !useSimplifiedModalRef.current) {
        setMobileStep('confirm');
      }
    },
    [],
  );

  const handleChangeSource = useCallback((nextSource: CollectionFilterValue) => {
    if (nextSource === 'recent') {
      gramsTouchedRef.current = false;
    }
    setSourceFilter(nextSource);
    setVisibleCount(PAGE_SIZE);
    setError(null);
  }, []);

  const handleExploreCatalog = useCallback(() => {
    setSourceFilter('all');
    setVisibleCount(PAGE_SIZE);
    setError(null);
  }, []);

  const handleClearFilters = useCallback(() => {
    liveQueryRef.current = '';
    setSearchSyncState((prev) => ({ version: prev.version + 1, value: '' }));
    setDebouncedQuery('');
    setCategory('');
    setSourceFilter('all');
    setVisibleCount(PAGE_SIZE);
    setError(null);
  }, []);

  const handleOpenQuickCreateEmpty = useCallback(() => {
    setQuickCreatePrefill(null);
    if (hideRecipesFilter || !resolvedSavedMealService) {
      setCreateStep('food');
      return;
    }
    setCreateStep('choose');
  }, [hideRecipesFilter, resolvedSavedMealService]);

  const handleOpenSupplementPrefill = useCallback(
    (prefill: SupplementLabelPrefill, nameOverride?: string) => {
      setQuickCreatePrefill({
        ...prefill,
        name: (nameOverride?.trim() || prefill.name).slice(0, 120),
      });
      setCreateStep('food');
      setMobileStep('browse');
    },
    [],
  );

  const handleToggleFavorite = useCallback(
    async (food: CatalogFood) => {
      if (!favoriteService) return;
      setFavoriteError(null);
      const key = buildFoodFavoriteKey(food.source, food.id);
      const wasFavorite = favoriteKeysRef.current.has(key);

      // Atualização otimista imediata sem disparar recálculo da busca completa
      setFavoriteFoods((prev) => {
        if (wasFavorite) {
          return prev.filter((item) => buildFoodFavoriteKey(item.source, item.id) !== key);
        }
        return [
          food,
          ...prev.filter((item) => buildFoodFavoriteKey(item.source, item.id) !== key),
        ];
      });

      try {
        await favoriteService.toggleFavorite(userId, food.id, food.source);
      } catch (err) {
        // Reverte estado otimista em caso de erro (ex.: limite de 100 favoritos)
        setFavoriteFoods((prev) => {
          if (wasFavorite) {
            return [
              food,
              ...prev.filter((item) => buildFoodFavoriteKey(item.source, item.id) !== key),
            ];
          }
          return prev.filter((item) => buildFoodFavoriteKey(item.source, item.id) !== key);
        });
        setFavoriteError(
          err instanceof FavoriteFoodError || err instanceof Error
            ? err.message
            : 'Não foi possível atualizar os favoritos.',
        );
      }
    },
    [favoriteService, userId],
  );

  const handleLoadMore = useCallback(() => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  }, []);

  const visibleItemsRef = useRef(visibleItems);
  visibleItemsRef.current = visibleItems;
  const selectedFoodRef = useRef(selectedFood);
  selectedFoodRef.current = selectedFood;

  const handleResultsKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const currentItems = visibleItemsRef.current;
      if (currentItems.length === 0) return;
      const currentSelected = selectedFoodRef.current;
      const currentIndex = currentSelected
        ? currentItems.findIndex((f) => f.id === currentSelected.id)
        : -1;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const next = currentItems[Math.min(currentItems.length - 1, currentIndex + 1)];
        if (next) {
          setSelectedFood(next);
          setError(null);
          if (sourceFilterRef.current === 'recent') {
            const lastGrams = recentGramsByKeyRef.current.get(
              buildFoodFavoriteKey(next.source, next.id),
            );
            setGramsInput(
              lastGrams !== undefined
                ? String(lastGrams)
                : next.servingGrams !== null
                  ? String(next.servingGrams)
                  : '100',
            );
            gramsTouchedRef.current = false;
          } else if (!gramsTouchedRef.current) {
            setGramsInput(next.servingGrams !== null ? String(next.servingGrams) : '100');
          }
        }
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        const prev = currentItems[Math.max(0, currentIndex - 1)];
        if (prev) {
          setSelectedFood(prev);
          setError(null);
          if (sourceFilterRef.current === 'recent') {
            const lastGrams = recentGramsByKeyRef.current.get(
              buildFoodFavoriteKey(prev.source, prev.id),
            );
            setGramsInput(
              lastGrams !== undefined
                ? String(lastGrams)
                : prev.servingGrams !== null
                  ? String(prev.servingGrams)
                  : '100',
            );
            gramsTouchedRef.current = false;
          } else if (!gramsTouchedRef.current) {
            setGramsInput(prev.servingGrams !== null ? String(prev.servingGrams) : '100');
          }
        }
      }
    },
    [],
  );

  async function handleCreateMealInline() {
    if (!onCreateMeal) return;
    setMealError(null);
    setMealNotice(null);
    setCreatingMeal(true);

    try {
      const created = await onCreateMeal(newMealName);
      setActiveMealId(created.id);
      onSelectMealId?.(created.id);
      setNewMealName('');
      setShowCreateMeal(false);
      setMealNotice(`Refeição "${created.name}" criada e selecionada como destino.`);
    } catch (err) {
      setMealError(
        err instanceof CalorieTrackerError || err instanceof Error
          ? err.message
          : 'Não foi possível criar a refeição.',
      );
    } finally {
      setCreatingMeal(false);
    }
  }

  async function handleCommitBatch() {
    if (draftItems.length === 0) {
      setError('Selecione ao menos um alimento para adicionar à refeição.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payload: AddFoodBatchItem[] = draftItems.map((entry) => ({
        foodId: entry.food.id,
        grams: entry.grams,
        foodSource: entry.food.source,
        food: entry.food,
      }));
      if (onConfirmBatch) {
        await onConfirmBatch(payload, activeMealId);
      } else {
        for (const item of payload) {
          await onConfirm(item.foodId, item.grams, item.foodSource, item.food, activeMealId);
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar alimentos.');
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFood) {
      setError('Selecione um alimento do catálogo.');
      return;
    }
    if (validGrams <= 0) {
      const unitLabel = selectedFood && resolveFoodUnit(selectedFood) === 'ml' ? 'mililitros' : 'gramas';
      setError(`Informe uma quantidade válida em ${unitLabel}.`);
      return;
    }
    if (preview && !preview.isLoggable) {
      setError(
        'Este item não possui calorias nem macronutrientes disponíveis nesta fonte. Escolha um equivalente na TBCA/USP ou cadastre em Meus alimentos.',
      );
      return;
    }

    setError(null);

    if (useSimplifiedModal) {
      upsertDraftItem(selectedFood, validGrams, editingDraftId);
      setSelectedFood(null);
      setEditingDraftId(null);
      return;
    }

    upsertDraftItem(selectedFood, validGrams, editingDraftId);
    setEditingDraftId(null);

    if (isMobileLayout && mobileStep === 'confirm') {
      setMobileStep('browse');
    }
  }

  function handleSearchEquivalentInTbca() {
    if (!selectedFood) return;
    const rootTerm = selectedFood.name
      .split(',')
      .slice(0, 2)
      .join(' ')
      .replace(/\bde vaca\b/i, 'vaca')
      .trim();
    preserveGramsOnNextSelectRef.current = gramsTouchedRef.current;
    setSourceFilter('all');
    setCategory('');
    liveQueryRef.current = rootTerm;
    setSearchSyncState((prev) => ({ version: prev.version + 1, value: rootTerm }));
    setDebouncedQuery(rootTerm);
    setVisibleCount(PAGE_SIZE);
    setError(null);
    if (isMobileLayout) {
      setMobileStep('browse');
    }
  }

  const selectedDisplay = selectedFood ? formatFoodDisplay(selectedFood) : null;
  const selectedUnit = selectedFood ? resolveFoodUnit(selectedFood) : 'g';
  const householdMeasures = useMemo(
    () => (selectedFood ? suggestHouseholdMeasures(selectedFood) : []),
    [selectedFood],
  );
  const isExclusiveHousehold = householdEnabled && householdMeasures.length > 0;
  const activeHouseholdMeasure = useMemo(
    () =>
      householdMeasures.find((opt) => opt.id === selectedMeasureId) ??
      (isExclusiveHousehold ? (householdMeasures[0] ?? null) : null),
    [householdMeasures, selectedMeasureId, isExclusiveHousehold],
  );
  const isRawSelected = useMemo(
    () => (selectedFood ? isRawFoodItem(selectedFood) : false),
    [selectedFood],
  );
  const healthScore = useMemo(
    () => (selectedFood ? calculateFoodHealthScore(selectedFood) : null),
    [selectedFood],
  );
  const micronutrientDailyValues = useMemo(
    () => (preview ? resolveMicronutrientDailyValues(preview.nutrients) : []),
    [preview],
  );

  async function handleAddCurrentDirectly() {
    if (!selectedFood || validGrams <= 0 || (preview && !preview.isLoggable)) {
      return;
    }
    setError(null);
    if (draftItems.length === 0) {
      setSaving(true);
      try {
        await onConfirm(selectedFood.id, validGrams, selectedFood.source, selectedFood, activeMealId);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao adicionar alimento.');
        setSaving(false);
      }
      return;
    }

    const currentEntry: AddFoodBatchItem = {
      foodId: selectedFood.id,
      grams: validGrams,
      foodSource: selectedFood.source,
      food: selectedFood,
    };
    const payload: AddFoodBatchItem[] = draftItems.map((entry) => ({
      foodId: entry.food.id,
      grams: entry.grams,
      foodSource: entry.food.source,
      food: entry.food,
    }));
    const hasCurrent = draftItems.some(
      (entry) => entry.food.id === selectedFood.id && entry.food.source === selectedFood.source,
    );
    if (!hasCurrent) {
      payload.push(currentEntry);
    }

    setSaving(true);
    try {
      if (onConfirmBatch) {
        await onConfirmBatch(payload, activeMealId);
      } else {
        for (const item of payload) {
          await onConfirm(item.foodId, item.grams, item.foodSource, item.food, activeMealId);
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar alimentos.');
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!isExclusiveHousehold || householdMeasures.length === 0) return;
    const hasValidSelected = householdMeasures.some((opt) => opt.id === selectedMeasureId);
    if (hasValidSelected) return;
    const defaultMeasure = householdMeasures[0];
    setSelectedMeasureId(defaultMeasure.id);
    setMeasureMultiplier(1);
    setMultiplierInput('1');
    setGramsInput(String(defaultMeasure.amount));
  }, [isExclusiveHousehold, householdMeasures, selectedMeasureId]);

  useEffect(() => {
    if (useSimplifiedModal || !editingDraftId || !selectedFood || validGrams <= 0) return;
    const portionCheck = calculatePortionNutrients(selectedFood, validGrams);
    if (!portionCheck.isLoggable) return;
    setDraftItems((prev) => {
      let changed = false;
      const next = prev.map((entry) => {
        if (
          entry.draftId !== editingDraftId ||
          entry.food.id !== selectedFood.id ||
          entry.food.source !== selectedFood.source
        ) {
          return entry;
        }
        if (entry.grams === validGrams) {
          return entry;
        }
        changed = true;
        return {
          ...entry,
          grams: validGrams,
          unit: resolveFoodUnit(selectedFood),
        };
      });
      return changed ? next : prev;
    });
  }, [editingDraftId, selectedFood, useSimplifiedModal, validGrams]);

  function applyMeasureMultiplier(nextRaw: number) {
    if (!activeHouseholdMeasure) return;
    const clamped = Math.min(
      MAX_MEASURE_MULTIPLIER,
      Math.max(MIN_MEASURE_MULTIPLIER, Math.round(nextRaw * 10) / 10),
    );
    setMeasureMultiplier(clamped);
    setMultiplierInput(String(clamped));
    setGramsInput(String(Math.max(1, Math.round(activeHouseholdMeasure.amount * clamped))));
    gramsTouchedRef.current = true;
  }
  const supplementGuidance = useMemo(() => {
    const fromQuery = detectSupplementGuidance(debouncedQuery);
    if (fromQuery) return fromQuery;
    if (category.toLowerCase().includes('suplemento')) {
      return detectSupplementGuidance('suplementos');
    }
    return null;
  }, [debouncedQuery, category]);
  const allSavedRecipes = savedMealsProp ?? loadedSavedMeals;

  const filteredSavedRecipes = useMemo(() => {
    const normalized = normalizeSearchText(debouncedQuery);
    const tokens = normalized ? normalized.split(/\s+/).filter(Boolean) : [];
    const sorted = [...allSavedRecipes].sort((a, b) => {
      const aRec = a.kind === 'recipe' ? 0 : 1;
      const bRec = b.kind === 'recipe' ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    if (tokens.length === 0) return sorted;
    return sorted.filter((meal) => {
      const blob = normalizeSearchText(
        `${meal.name} ${meal.notes ?? ''} ${meal.items.map((item) => item.foodName).join(' ')}`,
      );
      return tokens.every((token) => blob.includes(token));
    });
  }, [allSavedRecipes, debouncedQuery]);

  async function handleApplySavedRecipe(recipe: SavedMeal) {
    if (applyingRecipeId || saving) return;
    const servingsCount = recipeServingsById[recipe.id] ?? 1;
    const scaledItems = buildScaledSavedMealItems(recipe, servingsCount);
    const payload: AddFoodBatchItem[] = scaledItems.map((item) => ({
      foodId: item.foodId,
      grams: item.scaledGrams,
      foodSource: item.foodSource,
      food: savedMealItemToCatalogFood(item),
    }));

    setError(null);
    setApplyingRecipeId(recipe.id);
    try {
      if (onConfirmBatch) {
        await onConfirmBatch(payload, activeMealId);
      } else {
        for (const entry of payload) {
          await onConfirm(entry.foodId, entry.grams, entry.foodSource, entry.food, activeMealId);
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível adicionar a receita.');
      setApplyingRecipeId(null);
    }
  }

  const showBrowseArea = useSimplifiedModal || !isMobileLayout || mobileStep === 'browse';
  const showConfirmArea =
    !useSimplifiedModal && sourceFilter !== 'recipes' && (!isMobileLayout || mobileStep === 'confirm');

  const mealTargetSection =
    meals && onCreateMeal ? (
      <div className={styles.mealTargetBar}>
        <div className={styles.mealSelectWrap}>
          <Select
            label="Refeição de destino"
            value={activeMealId ?? meals[0]?.id ?? ''}
            onChange={(e) => {
              setActiveMealId(e.target.value);
              onSelectMealId?.(e.target.value);
              setMealNotice(null);
            }}
            options={mealOptions}
          />
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            setShowCreateMeal((prev) => !prev);
            setMealError(null);
          }}
        >
          <Plus size={15} aria-hidden="true" />
          Nova refeição
        </Button>

        {showCreateMeal && (
          <div className={styles.inlineCreateMeal}>
            <div className={styles.inlineCreateInput}>
              <Input
                label="Nome da nova refeição"
                placeholder="Ex.: Pré-treino, Pós-treino, Ceia..."
                value={newMealName}
                onChange={(e) => setNewMealName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateMealInline();
                  }
                }}
              />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={creatingMeal}
              onClick={() => void handleCreateMealInline()}
            >
              {creatingMeal ? 'Criando...' : 'Criar refeição'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowCreateMeal(false);
                setMealError(null);
              }}
            >
              Cancelar
            </Button>
            {mealError && (
              <div className={styles.alertError} role="alert" style={{ width: '100%' }}>
                {mealError}
              </div>
            )}
          </div>
        )}

        {mealNotice && (
          <span className={styles.mealStatusNotice} role="status">
            {mealNotice}
          </span>
        )}
      </div>
    ) : null;

  const isCreateFullscreen = createStep === 'choose' || createStep === 'food';
  const isImmersiveMobileDetail =
    !useSimplifiedModal &&
    isMobileLayout &&
    mobileStep === 'confirm' &&
    Boolean(selectedFood) &&
    createStep === 'none';

  return (
    <>
    <Modal
      title={useSimplifiedModal ? `Adicionar no ${activeMealName}` : `Adicionar alimento em ${activeMealName}`}
      titleId="add-food-modal-title"
      closeLabel="Fechar seleção de alimentos"
      size="wide"
      mobileMode="fullscreen"
      nested={nested}
      hideHeader={isImmersiveMobileDetail || isCreateFullscreen}
      closeOnEscape={false}
      className={`${styles.modalDialog} ${useSimplifiedModal ? styles.modalDialogSimplified : ''} ${
        isCreateFullscreen ? styles.modalDialogFullscreenCreate : ''
      }`}
      onClose={handleRequestClose}
    >
      <div
        className={`${styles.modalInner} ${
          useSimplifiedModal
            ? styles.modalInnerSimplified
            : isMobileLayout && mobileStep === 'browse'
              ? styles.modalInnerMobileBrowse
              : ''
        }`}
      >
        {createStep === 'choose' ? (
          <div className={styles.createMenuScreen} role="region" aria-label="O que você deseja criar?">
            <div className={styles.createMenuTopBar}>
              <button
                type="button"
                className={styles.createMenuCloseBtn}
                aria-label="Fechar opções de criação"
                onClick={() => setCreateStep('none')}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <h3 className={styles.createMenuTitle}>O que você deseja criar?</h3>

            <div className={styles.createMenuCards}>
              <button
                type="button"
                className={styles.createMenuCard}
                onClick={() => {
                  setQuickCreatePrefill(null);
                  setCreateStep('food');
                }}
              >
                <span className={`${styles.createMenuIconBox} ${styles.createMenuIconFood}`} aria-hidden="true">
                  <Apple size={22} />
                </span>
                <span className={styles.createMenuText}>
                  <strong className={styles.createMenuCardTitle}>Alimento individual</strong>
                  <span className={styles.createMenuCardSub}>
                    Cadastrar um item único com calorias e macros (ex.: Whey, pão artesanal)
                  </span>
                </span>
              </button>

              <button
                type="button"
                className={styles.createMenuCard}
                onClick={() => {
                  setQuickCreatePrefill(null);
                  setCreateStep('recipe');
                }}
              >
                <span className={`${styles.createMenuIconBox} ${styles.createMenuIconRecipe}`} aria-hidden="true">
                  <ChefHat size={22} />
                </span>
                <span className={styles.createMenuText}>
                  <strong className={styles.createMenuCardTitle}>Nova receita</strong>
                  <span className={styles.createMenuCardSub}>
                    Combinar alimentos já existentes em um item reutilizável (ex.: panqueca, strogonoff)
                  </span>
                </span>
              </button>
            </div>
          </div>
        ) : createStep === 'food' ? (
          <QuickCreateFoodForm
            initialName={quickCreatePrefill?.name ?? liveQueryRef.current.trim()}
            initialPrefill={quickCreatePrefill}
            onCreate={handleQuickCreateFood}
            onCancel={() => {
              setCreateStep('none');
              setQuickCreatePrefill(null);
            }}
          />
        ) : (
        <>
        {discardConfirmOpen && (
          <div className={styles.discardConfirmBanner} role="alertdialog" aria-label="Confirmar descarte da listinha">
            <span className={styles.discardConfirmText}>
              Você tem {draftItems.length}{' '}
              {draftItems.length === 1 ? 'item' : 'itens'} na listinha. Deseja descartar sem salvar?
            </span>
            <div className={styles.discardConfirmActions}>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setDiscardConfirmOpen(false)}
              >
                Continuar editando
              </Button>
              <Button type="button" size="sm" variant="danger" onClick={onClose}>
                Descartar e sair
              </Button>
            </div>
          </div>
        )}

        {!isMobileLayout && mealTargetSection}

        {showBrowseArea && (
          <div className={styles.simplifiedTopControls}>
            {!showQuickCreate && (
              <FoodSearchField
                syncVersion={searchSyncState.version}
                syncedValue={searchSyncState.value}
                autoFocus={!useSimplifiedModal && !isMobileLayout}
                wrapRef={searchWrapRef}
                liveValueRef={liveQueryRef}
                onDebouncedChange={handleDebouncedQueryChange}
              />
            )}

            <div
              className={styles.simplifiedPillsRow}
              role="toolbar"
              aria-label="Filtros rápidos de alimentos"
            >
              <button
                type="button"
                aria-pressed={!showQuickCreate && sourceFilter === 'all'}
                className={`${styles.simplifiedFilterPill} ${
                  !showQuickCreate && sourceFilter === 'all'
                    ? styles.simplifiedFilterPillActive
                    : ''
                }`}
                onClick={() => {
                  setCreateStep('none');
                  handleChangeSource('all');
                }}
              >
                Todos
              </button>
              <button
                type="button"
                aria-pressed={!showQuickCreate && sourceFilter === 'recent'}
                className={`${styles.simplifiedFilterPill} ${
                  !showQuickCreate && sourceFilter === 'recent'
                    ? styles.simplifiedFilterPillActive
                    : ''
                }`}
                onClick={() => {
                  setCreateStep('none');
                  handleChangeSource('recent');
                }}
              >
                Recentes
              </button>
              {favoriteService && (
                <button
                  type="button"
                  aria-pressed={!showQuickCreate && sourceFilter === 'favorites'}
                  className={`${styles.simplifiedFilterPill} ${
                    !showQuickCreate && sourceFilter === 'favorites'
                      ? styles.simplifiedFilterPillActive
                      : ''
                  }`}
                  onClick={() => {
                    setCreateStep('none');
                    handleChangeSource('favorites');
                  }}
                >
                  {favoriteFoods.length > 0 ? `Favoritos (${favoriteFoods.length})` : 'Favoritos'}
                </button>
              )}
              {canCreateCustom && (
                <button
                  type="button"
                  aria-pressed={createStep !== 'none'}
                  className={`${styles.simplifiedFilterPill} ${
                    createStep !== 'none' ? styles.simplifiedFilterPillCreateActive : ''
                  }`}
                  onClick={handleOpenQuickCreateEmpty}
                >
                  + Criar Alimento
                </button>
              )}
              {!useSimplifiedModal && (
                <button
                  type="button"
                  aria-pressed={!showQuickCreate && sourceFilter === 'custom'}
                  className={`${styles.simplifiedFilterPill} ${
                    !showQuickCreate && sourceFilter === 'custom'
                      ? styles.simplifiedFilterPillActive
                      : ''
                  }`}
                  onClick={() => {
                    setCreateStep('none');
                    handleChangeSource('custom');
                  }}
                >
                  Meus alimentos
                </button>
              )}
              {!hideRecipesFilter && (
                <button
                  type="button"
                  aria-pressed={!showQuickCreate && sourceFilter === 'recipes'}
                  className={`${styles.simplifiedFilterPill} ${
                    !showQuickCreate && sourceFilter === 'recipes'
                      ? styles.simplifiedFilterPillActive
                      : ''
                  }`}
                  onClick={() => {
                    setCreateStep('none');
                    handleChangeSource('recipes');
                  }}
                >
                  {allSavedRecipes.length > 0 ? `Receitas (${allSavedRecipes.length})` : 'Receitas'}
                </button>
              )}
            </div>
          </div>
        )}

        <div
          className={`${styles.body} ${
            useSimplifiedModal
              ? styles.bodySimplified
              : isMobileLayout || sourceFilter === 'recipes'
                ? styles.bodySinglePane
                : ''
          }`}
        >
          {showBrowseArea && (
            <div
              className={`${styles.resultsPane} ${
                useSimplifiedModal ? styles.resultsPaneSimplified : ''
              }`}
            >
              {favoriteError && (
                <div className={styles.alertError} role="alert">
                  {favoriteError}
                </div>
              )}

              {sourceFilter === 'recipes' ? (
                <div className={styles.recipesListPane} role="region" aria-label="Receitas salvas">
                  {error && (
                    <div className={styles.alertError} role="alert">
                      {error}
                    </div>
                  )}
                  {filteredSavedRecipes.length === 0 ? (
                    <div className={styles.recipesEmptyState}>
                      <ChefHat size={24} className={styles.recipesEmptyIcon} aria-hidden="true" />
                      <strong>
                        {allSavedRecipes.length === 0
                          ? 'Nenhuma receita ou refeição salva ainda'
                          : 'Nenhuma receita encontrada'}
                      </strong>
                      <p>
                        {allSavedRecipes.length === 0
                          ? 'Crie uma receita na aba Refeições salvas para lançar todos os ingredientes com 1 clique.'
                          : 'Tente buscar outro nome ou ingrediente.'}
                      </p>
                    </div>
                  ) : (
                    <div className={styles.recipesCardsList}>
                      {filteredSavedRecipes.map((recipe) => {
                        const isRecipe = recipe.kind === 'recipe';
                        const yieldServings = resolveRecipeYieldServings(recipe.yieldServings);
                        const breakdown = calculateRecipeBreakdown(recipe.items, yieldServings);
                        const perUnit = isRecipe ? breakdown.perServing : breakdown.totals;
                        const chosenServings = recipeServingsById[recipe.id] ?? 1;
                        const isBusy = applyingRecipeId === recipe.id;

                        return (
                          <article key={recipe.id} className={styles.recipePickCard}>
                            <div className={styles.recipePickHeader}>
                              <div className={styles.recipePickTitleCol}>
                                <strong className={styles.recipePickName}>{recipe.name}</strong>
                                <span className={styles.recipePickBadge}>
                                  {isRecipe
                                    ? `Receita · ${yieldServings} ${
                                        yieldServings === 1 ? 'porção' : 'porções'
                                      }`
                                    : `Modelo · ${recipe.items.length} ${
                                        recipe.items.length === 1 ? 'item' : 'itens'
                                      }`}
                                </span>
                              </div>
                              <strong className={styles.recipePickKcal}>
                                {Math.round(perUnit.kcal * (isRecipe ? chosenServings : 1))} kcal
                              </strong>
                            </div>

                            <p className={styles.recipePickIngredients}>
                              {recipe.items
                                .map((item) => {
                                  const name = formatFoodDisplay({
                                    name: item.foodName,
                                    source: item.foodSource,
                                  }).primaryName;
                                  return name;
                                })
                                .join(' · ')}
                            </p>

                            <div className={styles.recipePickMacros}>
                              <span>
                                P:{' '}
                                {formatNutrientValue(
                                  perUnit.proteinG * (isRecipe ? chosenServings : 1),
                                  'g',
                                )}
                              </span>
                              <span>
                                C:{' '}
                                {formatNutrientValue(
                                  perUnit.carbsG * (isRecipe ? chosenServings : 1),
                                  'g',
                                )}
                              </span>
                              <span>
                                G:{' '}
                                {formatNutrientValue(
                                  perUnit.fatG * (isRecipe ? chosenServings : 1),
                                  'g',
                                )}
                              </span>
                            </div>

                            <div className={styles.recipePickFooter}>
                              {isRecipe && yieldServings > 1 ? (
                                <div
                                  className={styles.recipePickStepper}
                                  role="group"
                                  aria-label={`Porções de ${recipe.name}`}
                                >
                                  <button
                                    type="button"
                                    className={styles.recipePickStepBtn}
                                    aria-label={`Diminuir porções de ${recipe.name}`}
                                    disabled={chosenServings <= 1 || isBusy}
                                    onClick={() =>
                                      setRecipeServingsById((prev) => ({
                                        ...prev,
                                        [recipe.id]: Math.max(1, (prev[recipe.id] ?? 1) - 1),
                                      }))
                                    }
                                  >
                                    <Minus size={13} aria-hidden="true" />
                                  </button>
                                  <span className={styles.recipePickStepVal}>
                                    {chosenServings} {chosenServings === 1 ? 'porção' : 'porções'}
                                  </span>
                                  <button
                                    type="button"
                                    className={styles.recipePickStepBtn}
                                    aria-label={`Aumentar porções de ${recipe.name}`}
                                    disabled={chosenServings >= MAX_RECIPE_YIELD_SERVINGS || isBusy}
                                    onClick={() =>
                                      setRecipeServingsById((prev) => ({
                                        ...prev,
                                        [recipe.id]: Math.min(
                                          MAX_RECIPE_YIELD_SERVINGS,
                                          (prev[recipe.id] ?? 1) + 1,
                                        ),
                                      }))
                                    }
                                  >
                                    <Plus size={13} aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <span className={styles.recipePickWeightHint}>
                                  {Math.round(breakdown.perServingGrams)} g
                                </span>
                              )}

                              <Button
                                type="button"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void handleApplySavedRecipe(recipe)}
                              >
                                <Plus size={14} aria-hidden="true" />
                                {isBusy ? 'Adicionando...' : 'Adicionar à refeição'}
                              </Button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <FoodResultsList
                  items={visibleItems}
                  totalMatches={activeTotalMatches}
                  selectedFoodId={selectedFood?.id ?? null}
                  totalFavoritesCount={favoriteFoods.length}
                  recentGramsByKey={recentGramsByKey}
                  draftSummaryByKey={draftSummaryByKey}
                  totalRecentCount={recentItems.length}
                  searching={searching}
                  simplified={useSimplifiedModal}
                  sourceFilter={sourceFilter}
                  hasActiveFilters={hasActiveFilters}
                  query={debouncedQuery}
                  category={category}
                  supplementGuidance={supplementGuidance}
                  onSelectFood={handleSelectFood}
                  onQuickAddFood={handleQuickAddFood}
                  onExploreCatalog={handleExploreCatalog}
                  onLoadMore={handleLoadMore}
                  onClearFilters={handleClearFilters}
                  onOpenQuickCreate={canCreateCustom ? handleOpenQuickCreateEmpty : undefined}
                  onOpenSupplementPrefill={canCreateCustom ? handleOpenSupplementPrefill : undefined}
                  onKeyDown={handleResultsKeyDown}
                />
              )}

              {!useSimplifiedModal &&
                isMobileLayout &&
                hasVisitedConfirmStep &&
                selectedFood &&
                selectedDisplay &&
                !draftSummaryByKey.has(buildFoodFavoriteKey(selectedFood.source, selectedFood.id)) &&
                !(preview && !preview.isLoggable) && (
                <div className={styles.mobileSelectedBar}>
                  <div className={styles.mobileSelectedInfo}>
                    <span className={styles.mobileSelectedHint}>Selecionado</span>
                    <strong className={styles.mobileSelectedName}>
                      {selectedDisplay.primaryName} · {formatNutrientValue(validGrams, selectedUnit)}
                    </strong>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setHasVisitedConfirmStep(true);
                      setMobileStep('confirm');
                    }}
                  >
                    Ajustar porção
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          )}

          {showConfirmArea && (
            <div
              className={`${styles.detailPane} ${isImmersiveMobileDetail ? styles.detailPaneFullscreen : ''}`}
              style={
                healthScore
                  ? ({
                      '--health-glow-rgb': healthScore.glowRgb,
                      '--health-accent': healthScore.accentColor,
                    } as CSSProperties)
                  : undefined
              }
            >
              {isImmersiveMobileDetail && healthScore && (
                <div className={styles.detailGlowBackdrop} aria-hidden="true" />
              )}
              {selectedFood && selectedDisplay ? (
                <form className={styles.selectedPanel} onSubmit={handleSubmit} noValidate>
                  <div className={styles.selectedScrollBody}>
                    {healthScore && (
                      <div className={styles.healthHero}>
                        <div className={styles.healthHeroTopBar}>
                          {isImmersiveMobileDetail ? (
                            <button
                              type="button"
                              className={styles.heroCircleBtn}
                              aria-label="Voltar aos resultados"
                              onClick={() => setMobileStep('browse')}
                            >
                              <ArrowLeft size={17} aria-hidden="true" />
                            </button>
                          ) : (
                            <span className={styles.heroSpacer} aria-hidden="true" />
                          )}

                          <span className={styles.healthHeroEyebrow}>Score de saúde</span>

                          {isImmersiveMobileDetail ? (
                            <button
                              type="button"
                              className={styles.heroCircleBtn}
                              aria-label="Fechar seleção de alimentos"
                              onClick={handleRequestClose}
                            >
                              <X size={17} aria-hidden="true" />
                            </button>
                          ) : (
                            <span className={styles.heroSpacer} aria-hidden="true" />
                          )}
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
                    )}

                    <div className={styles.detailBodyPad}>
                      {error && (
                        <div className={styles.alertError} role="alert">
                          {error}
                        </div>
                      )}

                      <div className={styles.selectedHeader}>
                        <div className={styles.selectedTitleRow}>
                          <div className={styles.selectedTitleWithBadge}>
                            <h3 className={styles.selectedTitle}>{selectedDisplay.primaryName}</h3>
                            {(selectedFood.source === 'taco' || selectedFood.source === 'tbca') && (
                              <img
                                src="/assets/badges/verified-seal.png"
                                alt="Verificado"
                                title="Verificado"
                                className={styles.verifiedSealImg}
                                draggable={false}
                              />
                            )}
                          </div>
                          {favoriteService && (
                            <button
                              type="button"
                              className={`${styles.favoriteBtn} ${
                                favoriteKeys.has(
                                  buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                                )
                                  ? styles.favoriteBtnActive
                                  : ''
                              }`}
                              aria-pressed={favoriteKeys.has(
                                buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                              )}
                              aria-label={
                                favoriteKeys.has(
                                  buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                                )
                                  ? `Remover ${selectedDisplay.primaryName} dos favoritos`
                                  : `Adicionar ${selectedDisplay.primaryName} aos favoritos`
                              }
                              title={
                                favoriteKeys.has(
                                  buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                                )
                                  ? 'Remover dos favoritos'
                                  : 'Salvar nos favoritos'
                              }
                              onClick={() => void handleToggleFavorite(selectedFood)}
                            >
                              <Star
                                size={18}
                                fill={
                                  favoriteKeys.has(
                                    buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                                  )
                                    ? 'currentColor'
                                    : 'none'
                                }
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>

                        {selectedFood.source === 'supplement' && (
                          <div className={styles.selectedMetaLine}>
                            <span>Genérico · Estimativa</span>
                          </div>
                        )}
                      </div>

                      {preview && !preview.isLoggable && (
                        <div className={styles.alertWarning} role="alert">
                          <span>
                            <strong>Dados nutricionais indisponíveis na fonte oficial:</strong> a TACO
                            4ª edição marca energia e macronutrientes como <code>*</code> para este
                            registro. Para não registrar zeros incorretos, selecione um equivalente
                            completo na <strong>TBCA/USP</strong> ou cadastre um alimento
                            personalizado.
                          </span>
                          <div className={styles.warningActionsRow}>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={handleSearchEquivalentInTbca}
                            >
                              Buscar equivalente na TBCA/USP
                            </Button>
                            {canCreateCustom && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setQuickCreatePrefill({ name: selectedFood.name });
                                  setCreateStep('food');
                                  setMobileStep('browse');
                                }}
                              >
                                Cadastrar personalizado
                              </Button>
                            )}
                          </div>
                        </div>
                      )}

                      {preview && preview.energyStatus === 'atwater_calculated' && (
                        <div className={styles.alertInfo}>
                          Valor energético estimado pelo método de Atwater (4 kcal/g P/C e 9 kcal/g G)
                          a partir dos macronutrientes da fonte.
                        </div>
                      )}

                      <div className={styles.portionStrip}>
                        <div className={styles.portionStripTop}>
                          <span className={styles.portionStripTitle}>Porção</span>
                          {householdMeasures.length > 0 ? (
                            <div
                              className={styles.portionModeSwitch}
                              role="group"
                              aria-label="Modo de porção"
                            >
                              <button
                                type="button"
                                aria-pressed={householdEnabled}
                                className={`${styles.portionModeBtn} ${
                                  householdEnabled ? styles.portionModeBtnActive : ''
                                }`}
                                onClick={() => {
                                  if (!householdEnabled) handleToggleHouseholdMode();
                                }}
                              >
                                Caseira
                              </button>
                              <button
                                type="button"
                                aria-pressed={!householdEnabled}
                                className={`${styles.portionModeBtn} ${
                                  !householdEnabled ? styles.portionModeBtnActive : ''
                                }`}
                                onClick={() => {
                                  if (householdEnabled) handleToggleHouseholdMode();
                                }}
                              >
                                Manual
                              </button>
                            </div>
                          ) : (
                            <span className={styles.portionModeLabel}>Quantidade ({selectedUnit})</span>
                          )}
                        </div>

                        {isExclusiveHousehold && activeHouseholdMeasure ? (
                          <div className={styles.householdSection}>
                            <div className={styles.householdSummaryBar}>
                              <div className={styles.householdSummaryText}>
                                <strong className={styles.householdSummaryTitle}>
                                  {activeHouseholdMeasure.label}
                                </strong>
                                <span className={styles.householdEstimateNote} aria-live="polite">
                                  Estimativa: ~{formatNutrientValue(validGrams, selectedUnit)}
                                </span>
                              </div>

                              <div className={styles.multiplierStepper}>
                                <button
                                  type="button"
                                  className={styles.stepperBtn}
                                  aria-label="Diminuir porções"
                                  disabled={measureMultiplier <= MIN_MEASURE_MULTIPLIER}
                                  onClick={() =>
                                    applyMeasureMultiplier(
                                      measureMultiplier <= 1
                                        ? measureMultiplier - 0.5
                                        : measureMultiplier - 1,
                                    )
                                  }
                                >
                                  <Minus size={14} aria-hidden="true" />
                                </button>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  enterKeyHint="done"
                                  min={MIN_MEASURE_MULTIPLIER}
                                  max={MAX_MEASURE_MULTIPLIER}
                                  step="0.5"
                                  aria-label="Quantidade de porções"
                                  className={styles.multiplierInput}
                                  value={multiplierInput}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setMultiplierInput(raw);
                                    const parsed = Number(raw.replace(',', '.'));
                                    if (
                                      Number.isFinite(parsed) &&
                                      parsed >= MIN_MEASURE_MULTIPLIER &&
                                      parsed <= MAX_MEASURE_MULTIPLIER
                                    ) {
                                      setMeasureMultiplier(parsed);
                                      setGramsInput(
                                        String(
                                          Math.max(
                                            1,
                                            Math.round(activeHouseholdMeasure.amount * parsed),
                                          ),
                                        ),
                                      );
                                      gramsTouchedRef.current = true;
                                    }
                                  }}
                                  onBlur={() => {
                                    const parsed = Number(multiplierInput.replace(',', '.'));
                                    if (!Number.isFinite(parsed) || parsed < MIN_MEASURE_MULTIPLIER) {
                                      applyMeasureMultiplier(1);
                                    } else {
                                      applyMeasureMultiplier(parsed);
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  className={styles.stepperBtn}
                                  aria-label="Aumentar porções"
                                  disabled={measureMultiplier >= MAX_MEASURE_MULTIPLIER}
                                  onClick={() =>
                                    applyMeasureMultiplier(
                                      measureMultiplier < 1
                                        ? measureMultiplier + 0.5
                                        : measureMultiplier + 1,
                                    )
                                  }
                                >
                                  <Plus size={14} aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div
                              className={styles.householdChips}
                              role="group"
                              aria-label="Medidas caseiras calibradas"
                            >
                              {householdMeasures.map((measure) => {
                                const isSelectedMeasure = activeHouseholdMeasure?.id === measure.id;
                                return (
                                  <button
                                    key={measure.id}
                                    type="button"
                                    aria-pressed={isSelectedMeasure}
                                    className={`${styles.householdChip} ${
                                      isSelectedMeasure ? styles.householdChipActive : ''
                                    }`}
                                    onClick={() => {
                                      setSelectedMeasureId(measure.id);
                                      setMeasureMultiplier(1);
                                      setMultiplierInput('1');
                                      setGramsInput(String(measure.amount));
                                      gramsTouchedRef.current = true;
                                    }}
                                  >
                                    <span className={styles.householdChipLabel}>{measure.label}</span>
                                    <span className={styles.householdChipAmount}>
                                      {measure.amount} {measure.unit}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            <div className={styles.multiplierQuickRow}>
                              <div className={styles.multiplierQuickGroup}>
                                {MEASURE_MULTIPLIERS.map((mult) => (
                                  <button
                                    key={mult}
                                    type="button"
                                    aria-pressed={measureMultiplier === mult}
                                    className={`${styles.multiplierBtn} ${
                                      measureMultiplier === mult ? styles.multiplierBtnActive : ''
                                    }`}
                                    onClick={() => applyMeasureMultiplier(mult)}
                                  >
                                    {mult}×
                                  </button>
                                ))}
                              </div>

                              <button
                                type="button"
                                className={styles.visualGuideTrigger}
                                aria-label="Guia de porções"
                                aria-expanded={showVisualGuide}
                                aria-controls="household-visual-guide"
                                onClick={() => setShowVisualGuide((open) => !open)}
                              >
                                <HelpCircle size={13} aria-hidden="true" />
                                Guia
                              </button>
                            </div>

                            {showVisualGuide && (
                              <div
                                id="household-visual-guide"
                                className={styles.visualGuideCard}
                                role="note"
                              >
                                <div className={styles.visualGuideItem}>
                                  <strong>Palma da mão:</strong> ~120 g (bife, filé ou posta média)
                                </div>
                                <div className={styles.visualGuideItem}>
                                  <strong>Punho fechado:</strong> ~1 xícara ou escumadeira (arroz,
                                  massa, legumes)
                                </div>
                                <div className={styles.visualGuideItem}>
                                  <strong>Polegar:</strong> ~1 colher de sopa (pasta de amendoim,
                                  azeite, requeijão)
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className={styles.manualFocusBlock}>
                            <div className={styles.manualCenteredStepper}>
                              <button
                                type="button"
                                className={styles.manualBigCircleBtn}
                                aria-label={`Diminuir ${selectedUnit}`}
                                onClick={() => {
                                  const base = validGrams > 0 ? validGrams : 100;
                                  setGramsInput(String(Math.max(1, Math.round(base - 10))));
                                  setSelectedMeasureId(null);
                                  setMeasureMultiplier(1);
                                  gramsTouchedRef.current = true;
                                }}
                              >
                                <Minus size={17} aria-hidden="true" />
                              </button>

                              <div className={styles.manualCenteredInputWrap}>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  enterKeyHint="done"
                                  min={1}
                                  max={5000}
                                  step="1"
                                  aria-label="Quantidade consumida"
                                  className={styles.manualCenteredInput}
                                  value={gramsInput}
                                  onChange={(e) => {
                                    setGramsInput(e.target.value);
                                    setSelectedMeasureId(null);
                                    setMeasureMultiplier(1);
                                    gramsTouchedRef.current = true;
                                  }}
                                  required
                                />
                                <span className={styles.manualCenteredUnit}>{selectedUnit}</span>
                              </div>

                              <button
                                type="button"
                                className={styles.manualBigCircleBtn}
                                aria-label={`Aumentar ${selectedUnit}`}
                                onClick={() => {
                                  const base = validGrams > 0 ? validGrams : 100;
                                  setGramsInput(String(Math.min(5000, Math.round(base + 10))));
                                  setSelectedMeasureId(null);
                                  setMeasureMultiplier(1);
                                  gramsTouchedRef.current = true;
                                }}
                              >
                                <Plus size={17} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}

                        {isRawSelected && (
                          <div className={styles.rawFoodNotice} role="note">
                            Alimento em estado cru — o peso e o rendimento mudam após o preparo.
                          </div>
                        )}
                      </div>

                      {preview && (
                        <>
                          <div className={styles.nutritionHeroCard}>
                            <div className={styles.nutritionEnergyCol}>
                              <Flame size={20} aria-hidden="true" className={styles.nutritionFlameIcon} />
                              <strong className={styles.nutritionEnergyValue}>
                                {typeof preview.nutrients.kcal === 'number'
                                  ? preview.nutrients.kcal.toLocaleString('pt-BR', {
                                      maximumFractionDigits: 1,
                                    })
                                  : preview.nutrients.kcal === 'Tr'
                                    ? 'Tr'
                                    : '—'}
                              </strong>
                              <span className={styles.nutritionEnergyUnit}>kcal</span>
                              <span className={styles.nutritionEnergyLabel}>Calorias totais</span>
                            </div>

                            <div className={styles.nutritionBarsCol}>
                              {[
                                {
                                  label: 'Proteína',
                                  val: preview.nutrients.proteinG,
                                  refMax: 50,
                                  fillClass: styles.barFillProtein,
                                },
                                {
                                  label: 'Carboidratos',
                                  val: preview.nutrients.carbsG,
                                  refMax: 80,
                                  fillClass: styles.barFillCarbs,
                                },
                                {
                                  label: 'Gorduras',
                                  val: preview.nutrients.fatG,
                                  refMax: 30,
                                  fillClass: styles.barFillFat,
                                },
                                {
                                  label: 'Fibra',
                                  val: preview.nutrients.fiberG,
                                  refMax: 15,
                                  fillClass: styles.barFillFiber,
                                },
                              ].map((row) => {
                                const numVal = typeof row.val === 'number' ? row.val : 0;
                                const pct = Math.min(100, Math.round((numVal / row.refMax) * 100));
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
                              <span className={styles.subNutrientLabel}>Gordura Sat.</span>
                              <strong className={styles.subNutrientValue}>
                                {preview.nutrients.saturatedFatG !== null &&
                                preview.nutrients.saturatedFatG !== undefined
                                  ? formatNutrientValue(preview.nutrients.saturatedFatG, 'g', 2)
                                  : '—'}
                              </strong>
                            </div>
                            <div className={styles.subNutrientCard}>
                              <span className={styles.subNutrientLabel}>Açúcares</span>
                              <strong className={styles.subNutrientValue}>
                                {preview.nutrients.sugarG !== null &&
                                preview.nutrients.sugarG !== undefined
                                  ? formatNutrientValue(preview.nutrients.sugarG, 'g')
                                  : '—'}
                              </strong>
                            </div>
                            <div className={styles.subNutrientCard}>
                              <span className={styles.subNutrientLabel}>Sódio</span>
                              <strong className={styles.subNutrientValue}>
                                {preview.nutrients.sodiumMg !== null &&
                                preview.nutrients.sodiumMg !== undefined
                                  ? formatNutrientValue(preview.nutrients.sodiumMg, 'mg')
                                  : '—'}
                              </strong>
                            </div>
                          </div>

                          {micronutrientDailyValues.length > 0 && (
                            <section
                              className={styles.microSection}
                              aria-label="Vitaminas e minerais (% VD)"
                            >
                              <h4 className={styles.microSectionTitle}>
                                Vitaminas e minerais (% VD)
                              </h4>
                              <div className={styles.microList}>
                                {micronutrientDailyValues.map((micro) => (
                                  <div key={micro.id} className={styles.microRow}>
                                    <span className={styles.microLabel}>{micro.label}</span>
                                    <div className={styles.microBarTrack}>
                                      <div
                                        className={styles.microBarFill}
                                        style={{ width: `${Math.min(100, micro.dailyPercent)}%` }}
                                      />
                                    </div>
                                    <strong className={styles.microPct}>{micro.dailyPercent}%</strong>
                                  </div>
                                ))}
                              </div>
                            </section>
                          )}
                        </>
                      )}

                      {selectedFood.source === 'supplement' && selectedFood.referenceNote && (
                        <div className={styles.supplementEstimateNote} role="note">
                          <span>{selectedFood.referenceNote}</span>
                          {canCreateCustom && (
                            <button
                              type="button"
                              className={styles.supplementInlineLink}
                              onClick={() => {
                                setQuickCreatePrefill({
                                  name: selectedFood.name,
                                  category: 'Industrializados e suplementos',
                                  mode: 'perServing',
                                  servingLabel: selectedFood.servingLabel ?? '1 porção',
                                  servingGrams: selectedFood.servingGrams ?? 30,
                                });
                                setCreateStep('food');
                                setMobileStep('browse');
                              }}
                            >
                              Cadastrar meu produto pelo rótulo →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={styles.detailFooter}>
                    {editingDraftId ? (
                      <div className={styles.detailFooterRow}>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            handleRemoveDraftItem(editingDraftId);
                            if (isMobileLayout) setMobileStep('browse');
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Remover
                        </Button>
                        <Button
                          type="submit"
                          className={styles.detailPrimaryBtn}
                          disabled={saving || validGrams <= 0 || Boolean(preview && !preview.isLoggable)}
                        >
                          <Plus size={15} aria-hidden="true" />
                          Atualizar na listinha
                        </Button>
                      </div>
                    ) : (
                      <div className={styles.detailFooterRow}>
                        <Button
                          type="submit"
                          variant="secondary"
                          aria-label="Incluir na listinha"
                          className={styles.detailBatchBtn}
                          disabled={saving || validGrams <= 0 || Boolean(preview && !preview.isLoggable)}
                        >
                          <Plus size={14} aria-hidden="true" />
                          Listinha
                        </Button>

                        {draftItems.length === 0 && (
                          <button
                            type="button"
                            className={styles.detailPrimaryCta}
                            disabled={saving || validGrams <= 0 || Boolean(preview && !preview.isLoggable)}
                            onClick={() => void handleAddCurrentDirectly()}
                          >
                            <strong className={styles.detailPrimaryCtaTitle}>
                              {saving ? 'Adicionando...' : 'Adicionar à refeição'}
                            </strong>
                            <span className={styles.detailPrimaryCtaSub}>
                              {formatNutrientValue(validGrams, selectedUnit)} ·{' '}
                              {preview
                                ? formatNutrientValue(preview.nutrients.kcal, 'kcal')
                                : '—'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </form>
              ) : (
                <div className={styles.selectedPanel}>
                  <p className={styles.empty}>
                    Selecione um alimento na lista para visualizar o Score de Saúde, macronutrientes
                    e definir a porção.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {useSimplifiedModal && !showQuickCreate && selectedFood && selectedDisplay && (
          <form
            className={`${styles.simplifiedDrawer} ${
              showVisualGuide && isExclusiveHousehold ? styles.simplifiedDrawerGuideOpen : ''
            }`}
            style={
              drawerDragOffsetY > 0
                ? { transform: `translateY(${drawerDragOffsetY}px)`, transition: 'none' }
                : undefined
            }
            onSubmit={handleSubmit}
            aria-label="Selecionar porção e confirmar"
            noValidate
          >
            <div
              className={styles.simplifiedDrawerDragArea}
              onTouchStart={(event) => {
                drawerTouchStartYRef.current = event.touches[0]?.clientY ?? null;
                setDrawerDragOffsetY(0);
              }}
              onTouchMove={(event) => {
                if (drawerTouchStartYRef.current === null) return;
                const deltaY = (event.touches[0]?.clientY ?? 0) - drawerTouchStartYRef.current;
                if (deltaY > 0) {
                  setDrawerDragOffsetY(Math.min(140, deltaY));
                }
              }}
              onTouchEnd={() => {
                if (drawerDragOffsetY >= 55) {
                  setSelectedFood(null);
                }
                drawerTouchStartYRef.current = null;
                setDrawerDragOffsetY(0);
              }}
            >
              <button
                type="button"
                className={styles.simplifiedDrawerHandleBtn}
                aria-label="Recolher seleção de porção"
                onClick={() => setSelectedFood(null)}
              >
                <span className={styles.simplifiedDrawerHandle} aria-hidden="true" />
              </button>

              <div className={styles.simplifiedDrawerHeader}>
                <strong className={styles.simplifiedDrawerTitle}>
                  Porção para {selectedDisplay.primaryName}
                </strong>
                <div className={styles.simplifiedDrawerHeaderActions}>
                  {favoriteService && (
                    <button
                      type="button"
                      className={`${styles.simplifiedFavoriteBtn} ${
                        favoriteKeys.has(
                          buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                        )
                          ? styles.favoriteBtnActive
                          : ''
                      }`}
                      aria-pressed={favoriteKeys.has(
                        buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                      )}
                      aria-label={
                        favoriteKeys.has(
                          buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                        )
                          ? `Remover ${selectedDisplay.primaryName} dos favoritos`
                          : `Adicionar ${selectedDisplay.primaryName} aos favoritos`
                      }
                      title={
                        favoriteKeys.has(
                          buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                        )
                          ? 'Remover dos favoritos'
                          : 'Salvar nos favoritos'
                      }
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleToggleFavorite(selectedFood);
                      }}
                    >
                      <Star
                        size={17}
                        fill={
                          favoriteKeys.has(
                            buildFoodFavoriteKey(selectedFood.source, selectedFood.id),
                          )
                            ? 'currentColor'
                            : 'none'
                        }
                        aria-hidden="true"
                      />
                    </button>
                  )}
                  {householdMeasures.length > 0 && (
                    <button
                      type="button"
                      aria-pressed={householdEnabled}
                      className={`${styles.simplifiedModeQuickBtn} ${
                        householdEnabled ? styles.simplifiedModeQuickBtnActive : ''
                      }`}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleToggleHouseholdMode();
                      }}
                    >
                      <Scale size={13} aria-hidden="true" />
                      <span>{householdEnabled ? 'Caseira' : selectedUnit}</span>
                    </button>
                  )}
                  {isExclusiveHousehold && (
                    <button
                      type="button"
                      className={styles.visualGuideTrigger}
                      aria-expanded={showVisualGuide}
                      aria-controls="simplified-visual-guide"
                      onClick={(event) => {
                        event.stopPropagation();
                        setShowVisualGuide((open) => !open);
                      }}
                    >
                      Guia de porções
                    </button>
                  )}
                </div>
              </div>
            </div>

            {error && (
              <div className={styles.alertError} role="alert">
                {error}
              </div>
            )}

            {showVisualGuide && isExclusiveHousehold && (
              <div id="simplified-visual-guide" className={styles.visualGuideCard} role="note">
                <div className={styles.visualGuideItem}>
                  <strong>Palma da mão:</strong> ~120 g (bife/filé médio)
                </div>
                <div className={styles.visualGuideItem}>
                  <strong>Punho fechado:</strong> ~1 xícara ou escumadeira
                </div>
                <div className={styles.visualGuideItem}>
                  <strong>Polegar:</strong> ~1 colher de sopa
                </div>
              </div>
            )}

            {preview && !preview.isLoggable ? (
              <div className={styles.alertWarning} role="alert">
                <span>
                  Este item não possui dados nutricionais completos na fonte. Escolha outro
                  equivalente.
                </span>
              </div>
            ) : isExclusiveHousehold ? (
              <>
                <div
                  className={`${styles.simplifiedMeasureGrid} ${
                    householdMeasures.length > 3
                      ? styles.simplifiedMeasureGridScroll
                      : styles.simplifiedMeasureGridThree
                  }`}
                  role="group"
                  aria-label="Medidas caseiras calibradas"
                >
                  {householdMeasures.map((measure) => {
                    const isSelectedMeasure = activeHouseholdMeasure?.id === measure.id;
                    return (
                      <button
                        key={measure.id}
                        type="button"
                        aria-pressed={isSelectedMeasure}
                        className={`${styles.simplifiedMeasurePill} ${
                          isSelectedMeasure ? styles.simplifiedMeasurePillActive : ''
                        }`}
                        onClick={() => {
                          setSelectedMeasureId(measure.id);
                          setMeasureMultiplier(1);
                          setMultiplierInput('1');
                          setGramsInput(String(measure.amount));
                          gramsTouchedRef.current = true;
                        }}
                      >
                        {isSelectedMeasure && (
                          <span className={styles.simplifiedMeasureCheck} aria-hidden="true">
                            <Check size={11} />
                          </span>
                        )}
                        <span className={styles.simplifiedMeasureLabel}>{measure.label}</span>
                        <span className={styles.simplifiedMeasureAmt}>
                          ({measure.amount} {measure.unit})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeHouseholdMeasure && (
                  <div
                    className={styles.simplifiedQtyRow}
                    role="group"
                    aria-label="Multiplicador da medida caseira"
                  >
                    <span className={styles.simplifiedQtyLabel}>Qtd.</span>
                    <div className={styles.simplifiedQtyControls}>
                      <div className={styles.multiplierQuickGroup}>
                        {MEASURE_MULTIPLIERS.map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            aria-pressed={measureMultiplier === mult}
                            className={`${styles.multiplierBtn} ${
                              measureMultiplier === mult ? styles.multiplierBtnActive : ''
                            }`}
                            onClick={() => applyMeasureMultiplier(mult)}
                          >
                            {mult}×
                          </button>
                        ))}
                      </div>
                      <div className={styles.multiplierStepper}>
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          aria-label="Diminuir porções"
                          disabled={measureMultiplier <= MIN_MEASURE_MULTIPLIER}
                          onClick={() =>
                            applyMeasureMultiplier(
                              measureMultiplier <= 1
                                ? measureMultiplier - 0.5
                                : measureMultiplier - 1,
                            )
                          }
                        >
                          −
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          enterKeyHint="done"
                          min={MIN_MEASURE_MULTIPLIER}
                          max={MAX_MEASURE_MULTIPLIER}
                          step="0.5"
                          aria-label="Quantidade de porções"
                          className={styles.multiplierInput}
                          value={multiplierInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setMultiplierInput(raw);
                            const parsed = Number(raw.replace(',', '.'));
                            if (
                              Number.isFinite(parsed) &&
                              parsed >= MIN_MEASURE_MULTIPLIER &&
                              parsed <= MAX_MEASURE_MULTIPLIER
                            ) {
                              setMeasureMultiplier(parsed);
                              setGramsInput(
                                String(
                                  Math.max(1, Math.round(activeHouseholdMeasure.amount * parsed)),
                                ),
                              );
                              gramsTouchedRef.current = true;
                            }
                          }}
                          onBlur={() => {
                            const parsed = Number(multiplierInput.replace(',', '.'));
                            if (!Number.isFinite(parsed) || parsed < MIN_MEASURE_MULTIPLIER) {
                              applyMeasureMultiplier(1);
                            } else {
                              applyMeasureMultiplier(parsed);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className={styles.stepperBtn}
                          aria-label="Aumentar porções"
                          disabled={measureMultiplier >= MAX_MEASURE_MULTIPLIER}
                          onClick={() =>
                            applyMeasureMultiplier(
                              measureMultiplier < 1
                                ? measureMultiplier + 0.5
                                : measureMultiplier + 1,
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className={styles.simplifiedManualRow}>
                <Input
                  label="Quantidade consumida"
                  type="number"
                  inputMode="decimal"
                  enterKeyHint="done"
                  min={1}
                  max={5000}
                  step="1"
                  unit={selectedUnit}
                  value={gramsInput}
                  onChange={(e) => {
                    setGramsInput(e.target.value);
                    gramsTouchedRef.current = true;
                  }}
                  required
                />
                {selectedFood.servingGrams !== null && (
                  <button
                    type="button"
                    className={`${styles.quickBtn} ${
                      validGrams === selectedFood.servingGrams ? styles.quickBtnActive : ''
                    }`}
                    onClick={() => {
                      setGramsInput(String(selectedFood.servingGrams));
                      gramsTouchedRef.current = true;
                    }}
                  >
                    {selectedFood.servingLabel ?? '1 porção'} ({selectedFood.servingGrams}{' '}
                    {selectedUnit})
                  </button>
                )}
              </div>
            )}

            <p className={styles.simplifiedEstimateLine} aria-live="polite">
              Estimativa: ~{formatNutrientValue(validGrams, selectedUnit)}
              {preview && typeof preview.nutrients.kcal === 'number'
                ? ` · ${Math.round(preview.nutrients.kcal).toLocaleString('pt-BR')} kcal`
                : ''}
            </p>

            <button
              type="submit"
              className={styles.simplifiedConfirmBtn}
              disabled={saving || validGrams <= 0 || Boolean(preview && !preview.isLoggable)}
            >
              <CheckCircle2 size={19} aria-hidden="true" />
              <span>{editingDraftId ? 'Atualizar na listinha' : 'Incluir na listinha'}</span>
            </button>
          </form>
        )}

        {!showQuickCreate &&
          draftItems.length > 0 &&
          !(useSimplifiedModal && selectedFood) &&
          !isImmersiveMobileDetail && (
          <div className={styles.batchDock} aria-label="Listinha de alimentos selecionados">
            {reviewListOpen && (
              <div className={styles.batchReviewDrawer}>
                <div className={styles.batchReviewHeader}>
                  <strong>Itens na listinha ({draftTotals.count})</strong>
                  <button
                    type="button"
                    className={styles.batchClearBtn}
                    onClick={() => {
                      setDraftItems([]);
                      setEditingDraftId(null);
                      setReviewListOpen(false);
                    }}
                  >
                    Limpar tudo
                  </button>
                </div>

                <ul className={styles.batchReviewList}>
                  {draftItems.map((entry) => {
                    const itemDisplay = formatFoodDisplay(entry.food);
                    const itemNutrients = calculatePortionNutrients(entry.food, entry.grams);
                    const itemKcal =
                      typeof itemNutrients.nutrients.kcal === 'number'
                        ? Math.round(itemNutrients.nutrients.kcal)
                        : 0;
                    return (
                      <li key={entry.draftId} className={styles.batchReviewItem}>
                        <div className={styles.batchReviewInfo}>
                          <strong className={styles.batchReviewName}>
                            {itemDisplay.primaryName}
                          </strong>
                          <span className={styles.batchReviewMeta}>
                            {formatNutrientValue(entry.grams, entry.unit)} · {itemKcal} kcal
                          </span>
                        </div>
                        <div className={styles.batchReviewActions}>
                          <button
                            type="button"
                            className={styles.batchItemIconBtn}
                            aria-label={`Editar porção de ${itemDisplay.primaryName}`}
                            onClick={() => handleEditDraftItem(entry)}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className={styles.batchItemIconBtnDanger}
                            aria-label={`Remover ${itemDisplay.primaryName} da listinha`}
                            onClick={() => handleRemoveDraftItem(entry.draftId)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className={styles.batchBar}>
              <button
                type="button"
                className={styles.batchSummaryBtn}
                aria-expanded={reviewListOpen}
                onClick={() => setReviewListOpen((open) => !open)}
              >
                <ShoppingBasket size={16} aria-hidden="true" className={styles.batchBasketIcon} />
                <span>
                  {draftTotals.count} {draftTotals.count === 1 ? 'item' : 'itens'} ·{' '}
                  {draftTotals.totalKcal.toLocaleString('pt-BR')} kcal
                </span>
                {reviewListOpen ? (
                  <ChevronDown size={15} aria-hidden="true" />
                ) : (
                  <ChevronUp size={15} aria-hidden="true" />
                )}
              </button>

              <Button
                type="button"
                aria-label={saving ? 'Adicionando...' : 'Adicionar à refeição'}
                className={styles.batchConfirmBtn}
                disabled={saving || draftItems.length === 0}
                onClick={() => void handleCommitBatch()}
              >
                {saving ? (
                  'Adicionando...'
                ) : (
                  <>
                    <span className={styles.batchConfirmFullText}>Adicionar à refeição</span>
                    <span className={styles.batchConfirmShortText} aria-hidden="true">
                      Adicionar
                    </span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
        </>
        )}
      </div>
    </Modal>

    {createStep === 'recipe' && resolvedSavedMealService && (
      <RecipeBuilderModal
        userId={userId}
        trackerService={trackerService}
        savedMealService={resolvedSavedMealService}
        favoriteService={favoriteService}
        onSaved={async (savedRecipe) => {
          setLoadedSavedMeals((prev) => [
            savedRecipe,
            ...prev.filter((item) => item.id !== savedRecipe.id),
          ]);
          await onSavedMealsChanged?.();
          liveQueryRef.current = '';
          setSearchSyncState((prev) => ({ version: prev.version + 1, value: '' }));
          setDebouncedQuery('');
          setCategory('');
          setSourceFilter('recipes');
          setCreateStep('none');
        }}
        onClose={() => setCreateStep('none')}
      />
    )}
    </>
  );
}
