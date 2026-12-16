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
  ChevronDown,
  Clock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CalorieTrackerError,
  CalorieTrackerService,
  type RecentCatalogFoodItem,
  type UnifiedCatalogSearchResult,
} from '@/application/CalorieTrackerService';
import { FavoriteFoodError, type FavoriteFoodService } from '@/application/FavoriteFoodService';
import { Badge, Button, buttonClassName, Input, Modal, Select } from '@/components/ui';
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
  buildCustomFoodLabelPrefillUrl,
  detectSupplementGuidance,
  type SupplementGuidanceInfo,
} from '@/domain/tracker/supplementGuidance';
import {
  calculatePortionNutrients,
  formatNutrientValue,
  resolveFoodEnergy,
} from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, CustomFood, FoodSource, MealSection } from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './AddFoodModal.module.css';

const QUICK_GRAMS = [50, 100, 150, 200];
const QUICK_ML = [100, 200, 250, 300];
const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 120;
const ptBrCollator = new Intl.Collator('pt-BR');

type SourceTabValue = 'all' | 'recent' | 'favorites' | FoodSource;
type MobileStep = 'browse' | 'confirm';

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
  onSelect: (food: CatalogFood) => void;
  onToggleFavorite?: (food: CatalogFood) => void;
}

const FoodResultRow = memo(function FoodResultRow({
  food,
  selected,
  isFavorite,
  recentGrams,
  onSelect,
  onToggleFavorite,
}: FoodResultRowProps) {
  const energy = resolveFoodEnergy(food);
  const sourceBadge = getSourceBadge(food);
  const display = formatFoodDisplay(food);
  const foodUnit = resolveFoodUnit(food);

  const prepText = display.preparationLabel ?? food.preparation ?? null;
  const isRawPrep = display.preparationState === 'raw';

  return (
    <div className={`${styles.resultItem} ${selected ? styles.resultItemSelected : ''}`}>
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
          <Badge variant={sourceBadge.variant}>{sourceBadge.label}</Badge>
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
  totalRecentCount: number;
  searching: boolean;
  sourceFilter: SourceTabValue;
  hasActiveFilters: boolean;
  query: string;
  category: string;
  supplementGuidance: SupplementGuidanceInfo | null;
  onSelectFood: (food: CatalogFood) => void;
  onToggleFavorite?: (food: CatalogFood) => void;
  onExploreCatalog: () => void;
  onLoadMore: () => void;
  onClearFilters: () => void;
  onClose: () => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

const FoodResultsList = memo(function FoodResultsList({
  items,
  totalMatches,
  selectedFoodId,
  favoriteKeys,
  totalFavoritesCount,
  recentGramsByKey,
  totalRecentCount,
  searching,
  sourceFilter,
  hasActiveFilters,
  query,
  category,
  supplementGuidance,
  onSelectFood,
  onToggleFavorite,
  onExploreCatalog,
  onLoadMore,
  onClearFilters,
  onClose,
  onKeyDown,
}: FoodResultsListProps) {
  const hasMore = items.length < totalMatches;
  const labelPrefillUrl = supplementGuidance
    ? buildCustomFoodLabelPrefillUrl(
        supplementGuidance.suggestedPrefill,
        query.trim() || undefined,
      )
    : null;

  const isEmptyRecent =
    sourceFilter === 'recent' && totalRecentCount === 0 && !query && !category;
  const isEmptyFavorites =
    sourceFilter === 'favorites' && totalFavoritesCount === 0 && !query && !category;

  return (
    <div
      className={styles.results}
      role="listbox"
      aria-label="Resultados de alimentos"
      onKeyDown={onKeyDown}
    >
      {supplementGuidance && labelPrefillUrl && (
        <div className={styles.supplementGuidance} role="note">
          <div className={styles.supplementGuidanceText}>
            <strong>{supplementGuidance.title}</strong>
            <span>{supplementGuidance.description}</span>
          </div>
          <Link
            to={labelPrefillUrl}
            className={buttonClassName({ size: 'sm', variant: 'secondary' })}
            onClick={onClose}
          >
            Cadastrar meu produto pelo rótulo
          </Link>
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
          {sourceFilter === 'custom' && (
            <Link
              to="/alimentos?tab=custom"
              className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              onClick={onClose}
            >
              Cadastrar alimento personalizado
            </Link>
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
                onSelect={onSelectFood}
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
  onClose,
}: AddFoodModalProps) {
  const isMobileLayout = useMediaQuery('(max-width: 820px)');
  const isMobileLayoutRef = useRef(isMobileLayout);
  isMobileLayoutRef.current = isMobileLayout;

  const [mobileStep, setMobileStep] = useState<MobileStep>('browse');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [hasVisitedConfirmStep, setHasVisitedConfirmStep] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceTabValue>('all');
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
  const [showFoodDetails, setShowFoodDetails] = useState(false);
  const [gramsInput, setGramsInput] = useState('100');
  const gramsTouchedRef = useRef(false);

  const [activeMealId, setActiveMealId] = useState<string | undefined>(selectedMealId);
  const [showCreateMeal, setShowCreateMeal] = useState(false);
  const [newMealName, setNewMealName] = useState('');
  const [creatingMeal, setCreatingMeal] = useState(false);
  const [mealError, setMealError] = useState<string | null>(null);
  const [mealNotice, setMealNotice] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const searchSeqRef = useRef(0);

  useEffect(() => {
    setActiveMealId(selectedMealId);
  }, [selectedMealId]);

  useEffect(() => {
    if (!isMobileLayout) {
      setMobileStep('browse');
    }
  }, [isMobileLayout]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (showCreateMeal) {
          setShowCreateMeal(false);
          setMealError(null);
        } else if (isMobileLayout && mobileStep === 'confirm') {
          setMobileStep('browse');
        } else {
          onClose();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileLayout, mobileStep, onClose, showCreateMeal]);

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

  const sourceFilterRef = useRef<SourceTabValue>(sourceFilter);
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

  const sourceTabItems = useMemo(() => {
    const tabs: Array<{ id: SourceTabValue; label: string; mobileLabel: string }> = [
      { id: 'all', label: 'Todos', mobileLabel: 'Todos' },
      {
        id: 'recent',
        label: recentItems.length > 0 ? `Recentes (${recentItems.length})` : 'Recentes',
        mobileLabel: recentItems.length > 0 ? `Rec. (${recentItems.length})` : 'Recentes',
      },
    ];
    if (favoriteService) {
      tabs.push({
        id: 'favorites',
        label: favoriteFoods.length > 0 ? `Favoritos (${favoriteFoods.length})` : 'Favoritos',
        mobileLabel: favoriteFoods.length > 0 ? `Fav. (${favoriteFoods.length})` : 'Favoritos',
      });
    }
    tabs.push(
      { id: 'taco', label: 'Tabela TACO', mobileLabel: 'TACO' },
      { id: 'tbca', label: 'TBCA/USP', mobileLabel: 'TBCA/USP' },
      { id: 'supplement', label: 'Suplementos', mobileLabel: 'Supl.' },
      { id: 'custom', label: 'Meus alimentos', mobileLabel: 'Meus' },
    );
    return tabs;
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
      { value: '', label: `Todas as categorias (${categories.length})` },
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
  }, [selectedFood?.id, selectedFood?.source]);

  const hasActiveFilters = query.trim() !== '' || category !== '' || sourceFilter !== 'all';

  const handleSelectFood = useCallback((food: CatalogFood) => {
    setSelectedFood(food);
    setError(null);
    if (sourceFilterRef.current === 'recent') {
      const lastGrams = recentGramsByKeyRef.current.get(
        buildFoodFavoriteKey(food.source, food.id),
      );
      setGramsInput(
        lastGrams !== undefined
          ? String(lastGrams)
          : food.servingGrams !== null
            ? String(food.servingGrams)
            : '100',
      );
      gramsTouchedRef.current = false;
    } else if (!gramsTouchedRef.current) {
      setGramsInput(food.servingGrams !== null ? String(food.servingGrams) : '100');
    }
    if (isMobileLayoutRef.current) {
      setHasVisitedConfirmStep(true);
      setMobileStep('confirm');
    }
  }, []);

  const handleChangeSource = useCallback((nextSource: SourceTabValue) => {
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
    setSaving(true);
    try {
      await onConfirm(selectedFood.id, validGrams, selectedFood.source, selectedFood, activeMealId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar alimento.');
      setSaving(false);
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
    setSourceFilter('tbca');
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
  const selectedRecentGrams = selectedFood
    ? recentGramsByKey.get(buildFoodFavoriteKey(selectedFood.source, selectedFood.id))
    : undefined;
  const supplementGuidance = useMemo(() => {
    const fromQuery = detectSupplementGuidance(debouncedQuery);
    if (fromQuery) return fromQuery;
    if (sourceFilter === 'supplement') {
      return detectSupplementGuidance('suplementos');
    }
    return null;
  }, [debouncedQuery, sourceFilter]);
  const showBrowseArea = !isMobileLayout || mobileStep === 'browse';
  const showConfirmArea = !isMobileLayout || mobileStep === 'confirm';
  const mobileFilterSummary = meals && onCreateMeal
    ? `${activeMealName} · ${category || 'Todas as categorias'}`
    : category || 'Todas as categorias';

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
      title={`Adicionar alimento em ${activeMealName}`}
      titleId="add-food-modal-title"
      closeLabel="Fechar seleção de alimentos"
      size="wide"
      mobileMode="fullscreen"
      closeOnEscape={false}
      className={styles.modalDialog}
      onClose={onClose}
    >
      <div
        className={`${styles.modalInner} ${
          isMobileLayout && mobileStep === 'browse' ? styles.modalInnerMobileBrowse : ''
        }`}
      >
        {isMobileLayout && mobileStep === 'confirm' && (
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
            <span className={styles.mobileStepLabel}>Definir quantidade</span>
          </div>
        )}

        {!isMobileLayout && mealTargetSection}

        {showBrowseArea && (
          isMobileLayout ? (
            <div className={styles.mobileControlsStack}>
              <Input
                label="Pesquisar alimento"
                type="search"
                placeholder="Ex.: pão francês, arroz cozido, frango, whey..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              />

              <div className={styles.sourceTabs} role="tablist" aria-label="Origem dos alimentos">
                {sourceTabItems.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-label={tab.label}
                    aria-selected={sourceFilter === tab.id}
                    className={`${styles.sourceTab} ${
                      sourceFilter === tab.id ? styles.sourceTabActive : ''
                    }`}
                    onClick={() => handleChangeSource(tab.id)}
                  >
                    {tab.id === 'recent' && <Clock size={12} aria-hidden="true" />}
                    {tab.id === 'favorites' && (
                      <Star
                        size={12}
                        fill={sourceFilter === 'favorites' ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    )}
                    {tab.mobileLabel}
                  </button>
                ))}
              </div>

              <div className={styles.mobileFilterToggleRow}>
                <button
                  type="button"
                  className={`${styles.mobileFilterToggle} ${
                    category ? styles.mobileFilterToggleActive : ''
                  }`}
                  aria-expanded={mobileFiltersOpen}
                  aria-controls="mobile-food-filters-panel"
                  onClick={() => setMobileFiltersOpen((open) => !open)}
                >
                  <span className={styles.mobileFilterToggleText}>
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    <span className={styles.mobileFilterSummary}>{mobileFilterSummary}</span>
                  </span>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={`${styles.mobileFilterChevron} ${
                      mobileFiltersOpen ? styles.mobileFilterChevronOpen : ''
                    }`}
                  />
                </button>

                {hasActiveFilters && (
                  <Button type="button" size="sm" variant="ghost" onClick={handleClearFilters}>
                    <RotateCcw size={14} aria-hidden="true" />
                    Limpar
                  </Button>
                )}
              </div>

              {mobileFiltersOpen && (
                <div id="mobile-food-filters-panel" className={styles.mobileFiltersPanel}>
                  {mealTargetSection}
                  <Select
                    label="Categoria"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    options={categoryOptions}
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              <div className={styles.sourceTabsRow}>
                <div className={styles.sourceTabs} role="tablist" aria-label="Origem dos alimentos">
                  {sourceTabItems.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={sourceFilter === tab.id}
                      className={`${styles.sourceTab} ${
                        sourceFilter === tab.id ? styles.sourceTabActive : ''
                      }`}
                      onClick={() => handleChangeSource(tab.id)}
                    >
                      {tab.id === 'recent' && <Clock size={13} aria-hidden="true" />}
                      {tab.id === 'favorites' && (
                        <Star
                          size={13}
                          fill={sourceFilter === 'favorites' ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      )}
                      {tab.label}
                    </button>
                  ))}
                </div>

                {hasActiveFilters && (
                  <Button type="button" size="sm" variant="ghost" onClick={handleClearFilters}>
                    <RotateCcw size={14} aria-hidden="true" />
                    Limpar filtros
                  </Button>
                )}
              </div>

              <div className={styles.filters}>
                <Input
                  label="Pesquisar alimento"
                  type="search"
                  placeholder="Ex.: pão francês, arroz cozido, leite integral, frango..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  autoFocus
                />
                <Select
                  label="Categoria"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  options={categoryOptions}
                />
              </div>
            </>
          )
        )}

        <div className={`${styles.body} ${isMobileLayout ? styles.bodySinglePane : ''}`}>
          {showBrowseArea && (
            <div className={styles.resultsPane}>
              <div className={styles.resultsMeta} aria-live="polite">
                <span>
                  {searching
                    ? 'Buscando alimentos...'
                    : `Exibindo ${visibleItems.length} de ${activeTotalMatches} ${
                        activeTotalMatches === 1 ? 'resultado' : 'resultados'
                      }`}
                </span>
              </div>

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
                totalRecentCount={recentItems.length}
                searching={searching}
                sourceFilter={sourceFilter}
                hasActiveFilters={hasActiveFilters}
                query={debouncedQuery}
                category={category}
                supplementGuidance={supplementGuidance}
                onSelectFood={handleSelectFood}
                onToggleFavorite={favoriteService ? handleToggleFavorite : undefined}
                onExploreCatalog={handleExploreCatalog}
                onLoadMore={handleLoadMore}
                onClearFilters={handleClearFilters}
                onClose={onClose}
                onKeyDown={handleResultsKeyDown}
              />

              {isMobileLayout && hasVisitedConfirmStep && selectedFood && selectedDisplay && (
                <div className={styles.mobileSelectedBar}>
                  <div className={styles.mobileSelectedInfo}>
                    <span className={styles.mobileSelectedHint}>Selecionado</span>
                    <strong className={styles.mobileSelectedName}>
                      {selectedDisplay.primaryName}
                    </strong>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setMobileStep('confirm')}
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
                      {(selectedDisplay.originalName !== selectedDisplay.primaryName ||
                        selectedDisplay.scientificName) && (
                        <p
                          className={styles.selectedSourceNote}
                          title={selectedDisplay.originalName}
                        >
                          Registro na fonte: {selectedDisplay.originalName}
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
                          <Link
                            to={`/alimentos?tab=custom&prefill=${encodeURIComponent(selectedFood.name)}`}
                            className={buttonClassName({ size: 'sm', variant: 'ghost' })}
                            onClick={onClose}
                          >
                            Cadastrar personalizado
                          </Link>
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
                      <Input
                        label="Quantidade consumida"
                        type="number"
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
                      <div className={styles.quickGrams}>
                        {sourceFilter === 'recent' && selectedRecentGrams !== undefined && (
                          <button
                            type="button"
                            className={`${styles.quickBtn} ${
                              validGrams === selectedRecentGrams ? styles.quickBtnActive : ''
                            }`}
                            onClick={() => {
                              setGramsInput(String(selectedRecentGrams));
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
                        {quickPresets.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className={`${styles.quickBtn} ${
                              validGrams === preset ? styles.quickBtnActive : ''
                            }`}
                            onClick={() => {
                              setGramsInput(String(preset));
                              gramsTouchedRef.current = true;
                            }}
                          >
                            {preset} {selectedUnit}
                          </button>
                        ))}
                      </div>
                    </div>

                    {preview && (
                      <>
                        <div className={styles.previewGrid}>
                          <div className={styles.previewBox}>
                            <span className={styles.previewLabel}>
                              Calorias
                              {preview.energyStatus === 'atwater_calculated' ? ' (Atwater)' : ''}
                            </span>
                            <strong className={styles.previewValue}>
                              {formatNutrientValue(preview.nutrients.kcal, 'kcal')}
                            </strong>
                          </div>
                          <div className={`${styles.previewBox} ${styles.proteinAccent}`}>
                            <span className={styles.previewLabel}>Proteínas</span>
                            <strong className={styles.previewValue}>
                              {formatNutrientValue(preview.nutrients.proteinG, 'g')}
                            </strong>
                          </div>
                          <div className={`${styles.previewBox} ${styles.carbsAccent}`}>
                            <span className={styles.previewLabel}>Carboidratos</span>
                            <strong className={styles.previewValue}>
                              {formatNutrientValue(preview.nutrients.carbsG, 'g')}
                            </strong>
                          </div>
                          <div className={`${styles.previewBox} ${styles.fatAccent}`}>
                            <span className={styles.previewLabel}>Gorduras</span>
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
                        <Link
                          to={buildCustomFoodLabelPrefillUrl(
                            {
                              name: selectedFood.name,
                              category: 'Industrializados e suplementos',
                              mode: 'perServing',
                              servingLabel: selectedFood.servingLabel ?? '1 porção',
                              servingGrams: selectedFood.servingGrams ?? 30,
                            },
                            selectedFood.name,
                          )}
                          className={styles.supplementInlineLink}
                          onClick={onClose}
                        >
                          Cadastrar meu produto pelo rótulo →
                        </Link>
                      </div>
                    )}
                  </div>

                  <div className={styles.footer}>
                    <Button type="button" variant="secondary" onClick={onClose}>
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={
                        saving || validGrams <= 0 || Boolean(preview && !preview.isLoggable)
                      }
                    >
                      {saving ? 'Adicionando...' : 'Adicionar à refeição'}
                    </Button>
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
      </div>
    </Modal>
  );
}
