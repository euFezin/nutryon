import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Pencil,
  Plus,
  PlusCircle,
  RotateCcw,
  Scale,
  Search,
  ShoppingBasket,
  Star,
  Trash2,
} from 'lucide-react';
import {
  CalorieTrackerError,
  CalorieTrackerService,
  type RecentCatalogFoodItem,
  type UnifiedCatalogSearchResult,
} from '@/application/CalorieTrackerService';
import { FavoriteFoodError, type FavoriteFoodService } from '@/application/FavoriteFoodService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import { isRawFoodItem, suggestHouseholdMeasures } from '@/domain/food/householdMeasures';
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
  calculatePortionNutrients,
  formatNutrientValue,
  resolveFoodEnergy,
} from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, CustomFood, FoodSource, FoodUnit, MealSection } from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { QuickCreateFoodForm, type QuickCreateFoodPrefill } from './QuickCreateFoodForm';
import styles from './AddFoodModal.module.css';

const QUICK_GRAMS = [50, 100, 150, 200];
const QUICK_ML = [100, 200, 250, 300];
const MEASURE_MULTIPLIERS = [1, 2, 3] as const;
const MIN_MEASURE_MULTIPLIER = 0.5;
const MAX_MEASURE_MULTIPLIER = 20;
const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 120;
const ptBrCollator = new Intl.Collator('pt-BR');

type CollectionFilterValue = 'all' | 'recent' | 'favorites' | 'custom';
type MobileStep = 'browse' | 'confirm';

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

function getSourceBadge(food: CatalogFood): {
  label: string;
  variant: 'brand' | 'warning' | 'neutral' | 'info';
} {
  if (food.source === 'custom') {
    return { label: 'Personalizado', variant: 'warning' };
  }
  if (food.source === 'supplement') {
    return { label: 'Genérico · Estimativa', variant: 'info' };
  }
  if (food.source === 'tbca') {
    return { label: `TBCA ${food.tbcaCode ?? ''}`.trim(), variant: 'brand' };
  }
  return { label: `TACO #${food.tacoCode ?? ''}`.trim(), variant: 'neutral' };
}

interface FoodResultRowProps {
  food: CatalogFood;
  selected: boolean;
  isFavorite: boolean;
  recentGrams?: number;
  draftSummary?: DraftKeySummary;
  simplified?: boolean;
  onSelect: (food: CatalogFood) => void;
  onQuickAdd?: (food: CatalogFood) => void;
  onToggleFavorite?: (food: CatalogFood) => void;
}

const FoodResultRow = memo(function FoodResultRow({
  food,
  selected,
  isFavorite,
  recentGrams,
  draftSummary,
  simplified = false,
  onSelect,
  onQuickAdd,
  onToggleFavorite,
}: FoodResultRowProps) {
  const energy = resolveFoodEnergy(food);
  const sourceBadge =
    food.source === 'custom' || food.source === 'supplement' ? getSourceBadge(food) : null;
  const display = formatFoodDisplay(food);
  const foodUnit = resolveFoodUnit(food);

  const prepText = display.preparationLabel;
  const isRawPrep = display.preparationState === 'raw';

  if (simplified) {
    const simpleKcal =
      typeof energy.kcalPer100g === 'number'
        ? `${Math.round(energy.kcalPer100g).toLocaleString('pt-BR')} kcal`
        : energy.kcalPer100g === 'Tr'
          ? 'Tr'
          : '—';
    const shortSubtitle = prepText ?? food.category;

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
                Na lista · {formatNutrientValue(draftSummary.totalGrams, draftSummary.unit)}
              </span>
            )}
          </div>

          <div className={styles.resultSimpleRight}>
            <div className={styles.resultSimpleEnergy}>
              <strong className={styles.resultSimpleKcal}>{simpleKcal}</strong>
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
  }

  return (
    <div
      className={`${styles.resultItem} ${selected ? styles.resultItemSelected : ''} ${
        draftSummary ? styles.resultItemInList : ''
      }`}
    >
      <button
        type="button"
        role="option"
        aria-selected={selected}
        className={styles.resultOptionBtn}
        onClick={() => onSelect(food)}
      >
        <div className={styles.resultTop}>
          <div className={styles.resultHeading}>
            <span className={styles.resultName}>{display.primaryName}</span>
            {display.secondaryDetails && (
              <span className={styles.resultDetailsInline}>
                {' '}
                · {display.secondaryDetails}
              </span>
            )}
          </div>
          {sourceBadge && <Badge variant={sourceBadge.variant}>{sourceBadge.label}</Badge>}
        </div>

        <div className={styles.resultMeta}>
          <span className={styles.resultCategory}>{food.category}</span>
          {prepText &&
            (isRawPrep ? (
              <Badge variant="warning">{prepText}</Badge>
            ) : (
              <>
                <span className={styles.resultMetaDot} aria-hidden="true">
                  ·
                </span>
                <span className={styles.resultPrepText}>{prepText}</span>
              </>
            ))}
          {draftSummary && (
            <span className={styles.inListBadge}>
              Na listinha · {formatNutrientValue(draftSummary.totalGrams, draftSummary.unit)}
            </span>
          )}
          {recentGrams !== undefined && (
            <span className={styles.recentGramsHint}>
              Última: {formatNutrientValue(recentGrams, foodUnit)}
            </span>
          )}
          {!energy.isLoggable && <Badge variant="warning">Dados indisponíveis na fonte</Badge>}
          {energy.status === 'atwater_calculated' && (
            <Badge variant="neutral">Calculado (Atwater)</Badge>
          )}
        </div>

        <div className={styles.resultMacros}>
          <strong className={styles.resultKcal}>
            {formatNutrientValue(energy.kcalPer100g, 'kcal')}
          </strong>
          <span className={styles.resultMacroChip}>
            P: {formatNutrientValue(food.per100g.proteinG, 'g')}
          </span>
          <span className={styles.resultMacroChip}>
            C: {formatNutrientValue(food.per100g.carbsG, 'g')}
          </span>
          <span className={styles.resultMacroChip}>
            G: {formatNutrientValue(food.per100g.fatG, 'g')}
          </span>
          <span className={styles.resultCode}>/ 100{foodUnit}</span>
        </div>
      </button>

      <div className={styles.resultSideActions}>
        {onToggleFavorite && (
          <button
            type="button"
            className={`${styles.favoriteBtn} ${isFavorite ? styles.favoriteBtnActive : ''}`}
            aria-pressed={isFavorite}
            aria-label={
              isFavorite
                ? `Remover ${display.primaryName} dos favoritos`
                : `Adicionar ${display.primaryName} aos favoritos`
            }
            title={isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
            onClick={() => onToggleFavorite(food)}
          >
            <Star size={15} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className={`${styles.quickSelectCircleBtn} ${
            draftSummary ? styles.quickSelectCircleBtnActive : ''
          }`}
          aria-label={`Incluir ${display.primaryName} na listinha`}
          title="Incluir na listinha"
          onClick={() => (onQuickAdd ?? onSelect)(food)}
        >
          {draftSummary ? (
            <span className={styles.quickAddCount}>{draftSummary.count}</span>
          ) : (
            <Plus size={15} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
});

interface FoodResultsListProps {
  items: CatalogFood[];
  totalMatches: number;
  selectedFoodId: string | null;
  favoriteKeys: ReadonlySet<string>;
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
  onToggleFavorite?: (food: CatalogFood) => void;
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
  favoriteKeys,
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
  onToggleFavorite,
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
                isFavorite={favoriteKeys.has(key)}
                recentGrams={sourceFilter === 'recent' ? recentGramsByKey.get(key) : undefined}
                draftSummary={draftSummaryByKey.get(key)}
                simplified={simplified}
                onSelect={onSelectFood}
                onQuickAdd={onQuickAddFood}
                onToggleFavorite={onToggleFavorite}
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

export function AddFoodModal({
  userId,
  mealName,
  trackerService,
  favoriteService,
  meals,
  selectedMealId,
  onSelectMealId,
  onCreateMeal,
  onConfirm,
  onConfirmBatch,
  onClose,
}: AddFoodModalProps) {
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
  const [showQuickCreate, setShowQuickCreate] = useState(false);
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
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sourceFilter, setSourceFilter] = useState<CollectionFilterValue>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Pré-carregamento isolado ao ciclo de vida do modal (sempre atualizado ao reabrir o modal)
  const [preloadedCustomFoods, setPreloadedCustomFoods] = useState<CustomFood[] | null>(null);
  const [favoriteFoods, setFavoriteFoods] = useState<CatalogFood[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(!favoriteService);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<RecentCatalogFoodItem[]>([]);
  const [recentReady, setRecentReady] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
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
  const [showFoodDetails, setShowFoodDetails] = useState(false);
  const [gramsInput, setGramsInput] = useState('100');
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
  const searchSeqRef = useRef(0);
  const drawerTouchStartYRef = useRef<number | null>(null);
  const [drawerDragOffsetY, setDrawerDragOffsetY] = useState(0);

  useEffect(() => {
    setActiveMealId(selectedMealId);
  }, [selectedMealId]);

  useEffect(() => {
    if (!isMobileLayout) {
      setMobileStep('browse');
    }
  }, [isMobileLayout]);

  const handleRequestClose = useCallback(() => {
    if (saving) return;
    if (draftItems.length > 0) {
      setDiscardConfirmOpen(true);
      return;
    }
    onClose();
  }, [draftItems.length, onClose, saving]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (discardConfirmOpen) {
          setDiscardConfirmOpen(false);
        } else if (showCreateMeal) {
          setShowCreateMeal(false);
          setMealError(null);
        } else if (showQuickCreate) {
          setShowQuickCreate(false);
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
    discardConfirmOpen,
    handleRequestClose,
    isMobileLayout,
    mobileStep,
    showCreateMeal,
    showQuickCreate,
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
      setPreloadedCustomFoods(customList);

      const [favResult, recentResult] = await Promise.all([
        favoriteService
          ? favoriteService.listFavoriteCatalogFoods(userId, customList).catch(() => [])
          : Promise.resolve<CatalogFood[]>([]),
        trackerService.listRecentCatalogFoods(userId, 20, customList).catch(() => []),
      ]);

      if (!mounted) return;
      setFavoriteFoods(favResult);
      setFavoritesReady(true);
      setRecentItems(recentResult);
      setRecentReady(true);
    }
    void loadPreloadedData();
    return () => {
      mounted = false;
    };
  }, [trackerService, favoriteService, userId]);

  // Debounce leve somente para digitação no campo de busca (limpeza imediata quando vazio)
  useEffect(() => {
    if (query === '') {
      setDebouncedQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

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

  // Busca unificada + sincronização de categorias em um único fluxo sem cascatas duplicadas
  useEffect(() => {
    if (sourceFilter === 'recent') {
      if (!recentReady) return;
      setCategories(recentView.categories);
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
      setCategories(favoritesView.categories);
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
      return;
    }

    const needsCustomFoods = sourceFilter === 'all' || sourceFilter === 'custom';
    if ((needsCustomFoods && preloadedCustomFoods === null) || !favoritesReady) return;

    let mounted = true;
    const seq = ++searchSeqRef.current;
    const customFoodsArg = preloadedCustomFoods ?? undefined;
    const favoriteKeysArg = favoriteKeysRef.current;
    const catalogSource: 'all' | FoodSource = sourceFilter;

    async function runSearchAndCategories() {
      let availableCategories: string[];
      let effectiveCategory = category;
      let res: UnifiedCatalogSearchResult;

      if (!category) {
        [availableCategories, res] = await Promise.all([
          trackerService.listCategoriesBySource(userId, catalogSource, customFoodsArg),
          trackerService.searchCatalogWithMeta(userId, {
            query: debouncedQuery,
            source: catalogSource,
            limit: Number.MAX_SAFE_INTEGER,
            preloadedCustomFoods: customFoodsArg,
            favoriteKeys: favoriteKeysArg,
          }),
        ]);
      } else {
        availableCategories = await trackerService.listCategoriesBySource(
          userId,
          catalogSource,
          customFoodsArg,
        );
        if (!mounted || seq !== searchSeqRef.current) return;

        effectiveCategory = availableCategories.includes(category) ? category : '';
        res = await trackerService.searchCatalogWithMeta(userId, {
          query: debouncedQuery,
          category: effectiveCategory || undefined,
          source: catalogSource,
          limit: Number.MAX_SAFE_INTEGER,
          preloadedCustomFoods: customFoodsArg,
          favoriteKeys: favoriteKeysArg,
        });
      }

      if (!mounted || seq !== searchSeqRef.current) return;

      setCategories(availableCategories);
      if (effectiveCategory !== category) {
        setCategory('');
      }
      setSearchResult(res);
      setSearching(false);
      setSelectedFood((prev) => {
        if (prev && res.items.some((f) => f.id === prev.id)) {
          return prev;
        }
        if (useSimplifiedModalRef.current) {
          return null;
        }
        const next = res.items[0] ?? null;
        if (next && !gramsTouchedRef.current) {
          setGramsInput(next.servingGrams !== null ? String(next.servingGrams) : '100');
        }
        return next;
      });
    }

    void runSearchAndCategories();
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
    favoritesView,
    recentReady,
    recentView,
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

  const collectionOptions = useMemo(() => {
    const options: Array<{ value: CollectionFilterValue; label: string }> = [
      { value: 'all', label: 'Todos os alimentos' },
      {
        value: 'recent',
        label: recentItems.length > 0 ? `Recentes (${recentItems.length})` : 'Recentes',
      },
    ];
    if (favoriteService) {
      options.push({
        value: 'favorites',
        label: favoriteFoods.length > 0 ? `Favoritos (${favoriteFoods.length})` : 'Favoritos',
      });
    }
    options.push({ value: 'custom', label: 'Meus alimentos' });
    return options;
  }, [favoriteService, favoriteFoods.length, recentItems.length]);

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

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Todas as categorias' },
      ...categories.map((cat) => ({ value: cat, label: cat })),
    ],
    [categories],
  );

  const parsedGrams = Number(gramsInput.replace(',', '.'));
  const validGrams = Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 0;

  const preview = useMemo(() => {
    if (!selectedFood || validGrams <= 0) return null;
    return calculatePortionNutrients(selectedFood, validGrams);
  }, [selectedFood, validGrams]);

  const extraDetailRows = useMemo(() => {
    if (!preview) return [];
    const n = preview.nutrients;
    const rows: Array<{ label: string; value: string }> = [];

    if (n.fiberG !== null && n.fiberG !== undefined) {
      rows.push({ label: 'Fibras', value: formatNutrientValue(n.fiberG, 'g') });
    }
    if (n.sodiumMg !== null && n.sodiumMg !== undefined) {
      rows.push({ label: 'Sódio', value: formatNutrientValue(n.sodiumMg, 'mg') });
    }
    if (n.sugarG !== null && n.sugarG !== undefined) {
      rows.push({ label: 'Açúcares totais', value: formatNutrientValue(n.sugarG, 'g') });
    }
    if (n.saturatedFatG !== null && n.saturatedFatG !== undefined) {
      rows.push({
        label: 'Gordura saturada',
        value: formatNutrientValue(n.saturatedFatG, 'g', 2),
      });
    }
    if (n.calciumMg !== null && n.calciumMg !== undefined) {
      rows.push({ label: 'Cálcio', value: formatNutrientValue(n.calciumMg, 'mg') });
    }
    if (n.ironMg !== null && n.ironMg !== undefined) {
      rows.push({ label: 'Ferro', value: formatNutrientValue(n.ironMg, 'mg', 2) });
    }

    return rows;
  }, [preview]);

  useEffect(() => {
    setShowFoodDetails(false);
    setSelectedMeasureId(null);
    setMeasureMultiplier(1);
    setMultiplierInput('1');
    setShowVisualGuide(false);
  }, [selectedFood?.id, selectedFood?.source]);

  const hasActiveFilters = query.trim() !== '' || category !== '' || sourceFilter !== 'all';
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

  const handleFocusSearch = useCallback(() => {
    setShowQuickCreate(false);
    window.setTimeout(() => {
      searchWrapRef.current?.querySelector('input')?.focus();
    }, 0);
  }, []);

  const handleQuickCreateFood = useCallback(
    async (input: CustomFoodDraftInput): Promise<CustomFood> => {
      const created = await trackerService.createCustomFood(userId, input);
      const catalogFood = customFoodToCatalogFood(created);
      setPreloadedCustomFoods((prev) => [created, ...(prev ?? [])]);
      setShowQuickCreate(false);
      setSourceFilter('all');
      setCategory('');
      setQuery('');
      setDebouncedQuery('');
      setSelectedFood(catalogFood);
      setSelectedMeasureId(null);
      setMeasureMultiplier(1);
      setMultiplierInput('1');
      const initialGrams = created.servingGrams !== null ? created.servingGrams : 100;
      setGramsInput(String(initialGrams));
      gramsTouchedRef.current = false;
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
        const currentParsed = Number(gramsInput.replace(',', '.'));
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
    [gramsInput, resolveInitialGramsForFood],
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
    setQuery('');
    setDebouncedQuery('');
    setCategory('');
    setSourceFilter('all');
    setVisibleCount(PAGE_SIZE);
    setError(null);
  }, []);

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

  const handleResultsKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (visibleItems.length === 0) return;
      const currentIndex = selectedFood
        ? visibleItems.findIndex((f) => f.id === selectedFood.id)
        : -1;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const next = visibleItems[Math.min(visibleItems.length - 1, currentIndex + 1)];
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
        const prev = visibleItems[Math.max(0, currentIndex - 1)];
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
    [visibleItems, selectedFood],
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
    setQuery(rootTerm);
    setDebouncedQuery(rootTerm);
    setVisibleCount(PAGE_SIZE);
    setError(null);
    if (isMobileLayout) {
      setMobileStep('browse');
    }
  }

  const selectedSourceBadge = selectedFood ? getSourceBadge(selectedFood) : null;
  const selectedDisplay = selectedFood ? formatFoodDisplay(selectedFood) : null;
  const selectedUnit = selectedFood ? resolveFoodUnit(selectedFood) : 'g';
  const quickPresets = selectedUnit === 'ml' ? QUICK_ML : QUICK_GRAMS;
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
  const selectedRecentGrams = selectedFood
    ? recentGramsByKey.get(buildFoodFavoriteKey(selectedFood.source, selectedFood.id))
    : undefined;
  const supplementGuidance = useMemo(() => {
    const fromQuery = detectSupplementGuidance(debouncedQuery);
    if (fromQuery) return fromQuery;
    if (category.toLowerCase().includes('suplemento')) {
      return detectSupplementGuidance('suplementos');
    }
    return null;
  }, [debouncedQuery, category]);
  const showBrowseArea = useSimplifiedModal || !isMobileLayout || mobileStep === 'browse';
  const showConfirmArea = !useSimplifiedModal && (!isMobileLayout || mobileStep === 'confirm');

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

  return (
    <Modal
      title={useSimplifiedModal ? `Adicionar no ${activeMealName}` : `Adicionar alimento em ${activeMealName}`}
      titleId="add-food-modal-title"
      closeLabel="Fechar seleção de alimentos"
      size="wide"
      mobileMode="fullscreen"
      closeOnEscape={false}
      className={`${styles.modalDialog} ${useSimplifiedModal ? styles.modalDialogSimplified : ''}`}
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
        {!useSimplifiedModal && isMobileLayout && mobileStep === 'confirm' && (
          <div className={styles.mobileStepBar}>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setMobileStep('browse')}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Voltar aos resultados
            </Button>
            {householdMeasures.length > 0 ? (
              <button
                type="button"
                aria-pressed={householdEnabled}
                className={`${styles.mobileHouseholdToggle} ${
                  householdEnabled ? styles.mobileHouseholdToggleActive : ''
                }`}
                onClick={handleToggleHouseholdMode}
              >
                <Scale size={14} aria-hidden="true" />
                Porção Caseira
              </button>
            ) : (
              <span className={styles.mobileStepLabel}>Definir quantidade</span>
            )}
          </div>
        )}

        {!isMobileLayout && mealTargetSection}

        {showBrowseArea &&
          (useSimplifiedModal ? (
            <div className={styles.simplifiedTopControls}>
              {!showQuickCreate && (
                <div ref={searchWrapRef} className={styles.searchFieldBox}>
                  <Search size={17} aria-hidden="true" className={styles.searchFieldIcon} />
                  <input
                    aria-label="Pesquisar alimento"
                    type="search"
                    enterKeyHint="search"
                    className={styles.searchFieldInput}
                    placeholder="Qual alimento você comeu?"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  />
                </div>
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
                    setShowQuickCreate(false);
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
                    setShowQuickCreate(false);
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
                      setShowQuickCreate(false);
                      handleChangeSource('favorites');
                    }}
                  >
                    Favoritos
                  </button>
                )}
                {canCreateCustom && (
                  <button
                    type="button"
                    aria-pressed={showQuickCreate}
                    className={`${styles.simplifiedFilterPill} ${
                      showQuickCreate ? styles.simplifiedFilterPillCreateActive : ''
                    }`}
                    onClick={() => {
                      setQuickCreatePrefill(null);
                      setShowQuickCreate((prev) => !prev);
                    }}
                  >
                    + Criar Alimento
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className={styles.topControls}>
              <div className={styles.actionCardsRow} role="toolbar" aria-label="Ações rápidas de alimentos">
                <button
                  type="button"
                  className={`${styles.actionCard} ${!showQuickCreate ? styles.actionCardActive : ''}`}
                  aria-pressed={!showQuickCreate}
                  onClick={handleFocusSearch}
                >
                  <span className={styles.actionCardIcon}>
                    <Search size={18} aria-hidden="true" />
                  </span>
                  <span className={styles.actionCardLabel}>Buscar</span>
                </button>

                <button
                  type="button"
                  className={`${styles.actionCard} ${
                    householdEnabled ? styles.actionCardHouseholdActive : ''
                  }`}
                  aria-pressed={householdEnabled}
                  onClick={handleToggleHouseholdMode}
                >
                  <span className={styles.actionCardIcon}>
                    <Scale size={18} aria-hidden="true" />
                  </span>
                  <span className={styles.actionCardLabel}>Porção Caseira</span>
                  {householdEnabled && <span className={styles.actionCardStatusPill}>Ativado</span>}
                </button>

                {canCreateCustom && (
                  <button
                    type="button"
                    className={`${styles.actionCard} ${
                      showQuickCreate ? styles.actionCardCreateActive : ''
                    }`}
                    aria-pressed={showQuickCreate}
                    onClick={() => {
                      setQuickCreatePrefill(null);
                      setShowQuickCreate((prev) => !prev);
                    }}
                  >
                    <span className={styles.actionCardIcon}>
                      <PlusCircle size={18} aria-hidden="true" />
                    </span>
                    <span className={styles.actionCardLabel}>Criar Alimento</span>
                  </button>
                )}
              </div>

              {!showQuickCreate && (
                <>
                  <div ref={searchWrapRef} className={styles.searchFieldBox}>
                    <Search size={17} aria-hidden="true" className={styles.searchFieldIcon} />
                    <input
                      aria-label="Pesquisar alimento"
                      type="search"
                      enterKeyHint="search"
                      className={styles.searchFieldInput}
                      placeholder="Pesquisar alimento..."
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      autoFocus={!isMobileLayout}
                    />
                  </div>

                  <div className={styles.dropdownFiltersRow}>
                    <div className={styles.styledSelectWrap}>
                      <select
                        aria-label="Categoria"
                        className={styles.styledSelect}
                        value={category}
                        onChange={(e) => {
                          setCategory(e.target.value);
                          setVisibleCount(PAGE_SIZE);
                        }}
                      >
                        {categoryOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={15} aria-hidden="true" className={styles.styledSelectChevron} />
                    </div>

                    <div className={styles.styledSelectWrap}>
                      <select
                        aria-label="Lista"
                        className={styles.styledSelect}
                        value={sourceFilter}
                        onChange={(e) => handleChangeSource(e.target.value as CollectionFilterValue)}
                      >
                        {collectionOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={15} aria-hidden="true" className={styles.styledSelectChevron} />
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}

        {showQuickCreate && showBrowseArea ? (
          <QuickCreateFoodForm
            initialName={quickCreatePrefill?.name ?? query.trim()}
            initialPrefill={quickCreatePrefill}
            onCreate={handleQuickCreateFood}
            onCancel={() => {
              setShowQuickCreate(false);
              setQuickCreatePrefill(null);
            }}
          />
        ) : (
        <div
          className={`${styles.body} ${
            useSimplifiedModal
              ? styles.bodySimplified
              : isMobileLayout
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
              {!useSimplifiedModal && hasActiveFilters && (
                <div className={styles.resultsMeta}>
                  <Button type="button" size="sm" variant="ghost" onClick={handleClearFilters}>
                    <RotateCcw size={13} aria-hidden="true" />
                    Limpar filtros
                  </Button>
                </div>
              )}

              {favoriteError && (
                <div className={styles.alertError} role="alert">
                  {favoriteError}
                </div>
              )}

              <FoodResultsList
                items={visibleItems}
                totalMatches={activeTotalMatches}
                selectedFoodId={selectedFood?.id ?? null}
                favoriteKeys={favoriteKeys}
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
                onToggleFavorite={favoriteService ? handleToggleFavorite : undefined}
                onExploreCatalog={handleExploreCatalog}
                onLoadMore={handleLoadMore}
                onClearFilters={handleClearFilters}
                onOpenQuickCreate={
                  canCreateCustom
                    ? () => {
                        setQuickCreatePrefill(null);
                        setShowQuickCreate(true);
                      }
                    : undefined
                }
                onOpenSupplementPrefill={
                  canCreateCustom
                    ? (prefill, nameOverride) => {
                        setQuickCreatePrefill({
                          ...prefill,
                          name: (nameOverride?.trim() || prefill.name).slice(0, 120),
                        });
                        setShowQuickCreate(true);
                        setMobileStep('browse');
                      }
                    : undefined
                }
                onKeyDown={handleResultsKeyDown}
              />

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
            <div className={styles.detailPane}>
              {selectedFood && selectedDisplay ? (
                <form className={styles.selectedPanel} onSubmit={handleSubmit} noValidate>
                  <div className={styles.selectedScrollBody}>
                    {error && (
                      <div className={styles.alertError} role="alert">
                        {error}
                      </div>
                    )}

                    <div className={styles.selectedHeader}>
                      <div className={styles.selectedTopRow}>
                        <div className={styles.selectedBadges}>
                          {selectedSourceBadge && (
                            <Badge variant={selectedSourceBadge.variant}>
                              {selectedSourceBadge.label}
                            </Badge>
                          )}
                          <Badge variant="neutral">{selectedFood.category}</Badge>
                          {selectedDisplay.preparationLabel ? (
                            <Badge
                              variant={
                                selectedDisplay.preparationState === 'raw' ? 'warning' : 'neutral'
                              }
                            >
                              {selectedDisplay.preparationLabel}
                            </Badge>
                          ) : (
                            selectedFood.preparation && (
                              <Badge variant="neutral">{selectedFood.preparation}</Badge>
                            )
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
                              size={16}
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
                      <h3 className={styles.selectedTitle}>{selectedDisplay.primaryName}</h3>
                      {selectedDisplay.secondaryDetails && (
                        <p className={styles.selectedDetails}>
                          {selectedDisplay.secondaryDetails}
                        </p>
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
                        <div className={styles.quickGrams}>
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
                                setShowQuickCreate(true);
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

                    <div className={styles.portionRow}>
                      {isExclusiveHousehold ? (
                        <div className={styles.householdSection}>
                          <div className={styles.householdHeader}>
                            <span className={styles.householdTitle}>Medidas caseiras</span>
                            <button
                              type="button"
                              className={styles.visualGuideTrigger}
                              aria-expanded={showVisualGuide}
                              aria-controls="household-visual-guide"
                              onClick={() => setShowVisualGuide((open) => !open)}
                            >
                              <HelpCircle size={13} aria-hidden="true" />
                              Guia visual de porções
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

                          {activeHouseholdMeasure && (
                            <div
                              className={styles.multiplierRow}
                              role="group"
                              aria-label="Multiplicador da medida caseira"
                            >
                              <div className={styles.multiplierControls}>
                                <span className={styles.multiplierLabel}>Qtd.:</span>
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
                                    +
                                  </button>
                                </div>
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
                              </div>

                              <span className={styles.householdEstimateNote} aria-live="polite">
                                Estimativa: ~{formatNutrientValue(validGrams, selectedUnit)}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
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
                              setSelectedMeasureId(null);
                              setMeasureMultiplier(1);
                              gramsTouchedRef.current = true;
                            }}
                            required
                          />

                          <div className={styles.quickGrams}>
                            {sourceFilter === 'recent' && selectedRecentGrams !== undefined && (
                              <button
                                type="button"
                                className={`${styles.quickBtn} ${
                                  validGrams === selectedRecentGrams ? styles.quickBtnActive : ''
                                }`}
                                onClick={() => {
                                  setGramsInput(String(selectedRecentGrams));
                                  setSelectedMeasureId(null);
                                  setMeasureMultiplier(1);
                                  gramsTouchedRef.current = true;
                                }}
                              >
                                Última ({formatNutrientValue(selectedRecentGrams, selectedUnit)})
                              </button>
                            )}
                            {selectedFood.servingGrams !== null && (
                              <button
                                type="button"
                                className={`${styles.quickBtn} ${
                                  validGrams === selectedFood.servingGrams
                                    ? styles.quickBtnActive
                                    : ''
                                }`}
                                onClick={() => {
                                  setGramsInput(String(selectedFood.servingGrams));
                                  setSelectedMeasureId(null);
                                  setMeasureMultiplier(1);
                                  gramsTouchedRef.current = true;
                                }}
                              >
                                {selectedFood.servingLabel ?? '1 porção'} ({selectedFood.servingGrams}{' '}
                                {selectedUnit})
                              </button>
                            )}
                            {quickPresets.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                className={`${styles.quickBtn} ${
                                  validGrams === preset ? styles.quickBtnActive : ''
                                }`}
                                onClick={() => {
                                  setGramsInput(String(preset));
                                  setSelectedMeasureId(null);
                                  setMeasureMultiplier(1);
                                  gramsTouchedRef.current = true;
                                }}
                              >
                                {preset} {selectedUnit}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      {isRawSelected && (
                        <div className={styles.rawFoodNotice} role="note">
                          Alimento em estado cru — o peso e o rendimento mudam após o preparo.
                        </div>
                      )}
                    </div>

                    {preview && (
                      <>
                        <div className={styles.previewGrid}>
                          <div className={`${styles.previewBox} ${styles.energyAccent}`}>
                            <span className={styles.previewLabel}>
                              <span
                                className={`${styles.previewDot} ${styles.previewDotEnergy}`}
                                aria-hidden="true"
                              />
                              Calorias
                              {preview.energyStatus === 'atwater_calculated' ? ' (Atwater)' : ''}
                            </span>
                            <strong className={`${styles.previewValue} ${styles.previewValueEnergy}`}>
                              {formatNutrientValue(preview.nutrients.kcal, 'kcal')}
                            </strong>
                          </div>
                          <div className={`${styles.previewBox} ${styles.proteinAccent}`}>
                            <span className={styles.previewLabel}>
                              <span
                                className={`${styles.previewDot} ${styles.previewDotProtein}`}
                                aria-hidden="true"
                              />
                              Proteínas
                            </span>
                            <strong className={styles.previewValue}>
                              {formatNutrientValue(preview.nutrients.proteinG, 'g')}
                            </strong>
                          </div>
                          <div className={`${styles.previewBox} ${styles.carbsAccent}`}>
                            <span className={styles.previewLabel}>
                              <span
                                className={`${styles.previewDot} ${styles.previewDotCarbs}`}
                                aria-hidden="true"
                              />
                              Carboidratos
                            </span>
                            <strong className={styles.previewValue}>
                              {formatNutrientValue(preview.nutrients.carbsG, 'g')}
                            </strong>
                          </div>
                          <div className={`${styles.previewBox} ${styles.fatAccent}`}>
                            <span className={styles.previewLabel}>
                              <span
                                className={`${styles.previewDot} ${styles.previewDotFat}`}
                                aria-hidden="true"
                              />
                              Gorduras
                            </span>
                            <strong className={styles.previewValue}>
                              {formatNutrientValue(preview.nutrients.fatG, 'g')}
                            </strong>
                          </div>
                        </div>

                        <div className={styles.detailsAccordion}>
                          <button
                            type="button"
                            className={styles.detailsToggle}
                            aria-expanded={showFoodDetails}
                            aria-controls="selected-food-extra-details"
                            onClick={() => setShowFoodDetails((open) => !open)}
                          >
                            <span>Exibir mais detalhes</span>
                            <ChevronDown
                              size={15}
                              aria-hidden="true"
                              className={`${styles.detailsChevron} ${
                                showFoodDetails ? styles.detailsChevronOpen : ''
                              }`}
                            />
                          </button>

                          {showFoodDetails && (
                            <div id="selected-food-extra-details" className={styles.detailsPanel}>
                              {extraDetailRows.length > 0 ? (
                                <div className={styles.detailsGrid}>
                                  {extraDetailRows.map((row) => (
                                    <div key={row.label} className={styles.detailRow}>
                                      <span className={styles.detailLabel}>{row.label}</span>
                                      <strong className={styles.detailValue}>{row.value}</strong>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className={styles.detailsEmpty}>
                                  Fibras, sódio e outros micronutrientes não constam nesta fonte.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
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
                              setShowQuickCreate(true);
                              setMobileStep('browse');
                            }}
                          >
                            Cadastrar meu produto pelo rótulo →
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className={styles.footer}>
                    {isMobileLayout && mobileStep === 'confirm' ? (
                      <>
                        {editingDraftId && (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                              handleRemoveDraftItem(editingDraftId);
                              setMobileStep('browse');
                            }}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Remover
                          </Button>
                        )}
                        <Button
                          type="submit"
                          disabled={validGrams <= 0 || Boolean(preview && !preview.isLoggable)}
                        >
                          <Plus size={15} aria-hidden="true" />
                          {editingDraftId ? 'Atualizar na listinha' : 'Incluir na listinha'}
                        </Button>
                      </>
                    ) : (
                      <>
                        {editingDraftId ? (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => handleRemoveDraftItem(editingDraftId)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Remover da listinha
                          </Button>
                        ) : (
                          <Button type="button" variant="secondary" onClick={handleRequestClose}>
                            Cancelar
                          </Button>
                        )}
                        <Button
                          type="submit"
                          disabled={validGrams <= 0 || Boolean(preview && !preview.isLoggable)}
                        >
                          <Plus size={15} aria-hidden="true" />
                          {editingDraftId ? 'Atualizar na listinha' : 'Incluir na listinha'}
                        </Button>
                      </>
                    )}
                  </div>
                </form>
              ) : (
                <div className={styles.selectedPanel}>
                  <p className={styles.empty}>
                    Selecione um alimento na lista para visualizar calorias, macronutrientes e
                    definir a quantidade consumida.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
        )}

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

        {!showQuickCreate && draftItems.length > 0 && !(useSimplifiedModal && selectedFood) && (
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
      </div>
    </Modal>
  );
}
