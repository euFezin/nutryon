import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Plus, RotateCcw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalorieTrackerError,
  CalorieTrackerService,
} from '@/application/CalorieTrackerService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Button, buttonClassName, Card, Input, Modal, Select } from '@/components/ui';
import {
  GENERIC_SUPPLEMENTS,
  getGenericSupplementById,
} from '@/data/supplements/genericSupplements';
import { TACO_METADATA } from '@/data/taco/metadata';
import { TBCA_METADATA } from '@/data/tbca/metadata';
import {
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
  type CustomFoodEntryMode,
} from '@/domain/tracker/customFoodValidators';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import {
  detectSupplementGuidance,
  type SupplementLabelPrefill,
} from '@/domain/tracker/supplementGuidance';
import {
  calculatePortionNutrients,
  formatNutrientValue,
  resolveFoodEnergy,
} from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, MealSection } from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { CustomFoodsSection } from './CustomFoodsSection';
import styles from './FoodDatabasePage.module.css';

const QUICK_GRAM_PRESETS = [50, 100, 150, 200];
const PAGE_SIZE = 80;

type FoodsTab = 'taco' | 'tbca' | 'supplement' | 'custom';

interface CustomPrefillState {
  name: string;
  category?: string;
  mode?: CustomFoodEntryMode;
  servingLabel?: string;
  servingGrams?: string;
}

function parseTabParam(raw: string | null): FoodsTab {
  if (raw === 'custom' || raw === 'tbca' || raw === 'supplement') {
    return raw;
  }
  return 'taco';
}

function readCustomPrefillFromParams(params: URLSearchParams): CustomPrefillState {
  const modeParam = params.get('mode');
  return {
    name: params.get('prefill') ?? '',
    category: params.get('category') ?? undefined,
    mode: modeParam === 'perServing' ? 'perServing' : undefined,
    servingLabel: params.get('servingLabel') ?? undefined,
    servingGrams: params.get('servingGrams') ?? undefined,
  };
}

export function FoodDatabasePage() {
  const { user } = useAuth();
  const { mealLogs, foodCatalog, tbcaCatalog, customFoods } = useRepositories();
  const [searchParams, setSearchParams] = useSearchParams();

  const trackerService = useMemo(
    () => new CalorieTrackerService(mealLogs, foodCatalog, customFoods, tbcaCatalog),
    [mealLogs, foodCatalog, customFoods, tbcaCatalog],
  );

  const [activeTab, setActiveTab] = useState<FoodsTab>(() =>
    parseTabParam(searchParams.get('tab')),
  );
  const [customPrefill, setCustomPrefill] = useState<CustomPrefillState>(() =>
    readCustomPrefillFromParams(searchParams),
  );
  const [customCount, setCustomCount] = useState(0);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [categories, setCategories] = useState<string[]>([]);
  const [foods, setFoods] = useState<CatalogFood[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [searching, setSearching] = useState(false);
  const [selectedFood, setSelectedFood] = useState<CatalogFood | null>(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [todayMeals, setTodayMeals] = useState<MealSection[]>([]);
  const [targetMealId, setTargetMealId] = useState('meal-breakfast');
  const [addingToDiary, setAddingToDiary] = useState(false);
  const [diaryNotice, setDiaryNotice] = useState<string | null>(null);
  const [diaryError, setDiaryError] = useState<string | null>(null);
  const isCompactLayout = useMediaQuery('(max-width: 960px)');
  const searchSeqRef = useRef(0);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    async function loadTodayMeals() {
      const log = await trackerService.getDailyLog(user!.id, toLocalISODate());
      if (!mounted) return;
      setTodayMeals(log.meals);
      setTargetMealId((prev) =>
        log.meals.some((meal) => meal.id === prev) ? prev : (log.meals[0]?.id ?? 'meal-breakfast'),
      );
    }
    void loadTodayMeals();
    return () => {
      mounted = false;
    };
  }, [trackerService, user]);

  useEffect(() => {
    setDiaryNotice(null);
    setDiaryError(null);
  }, [selectedFood?.id]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    async function loadCustomCount() {
      const list = await customFoods.listByUser(user!.id);
      if (mounted) setCustomCount(list.length);
    }
    void loadCustomCount();
    return () => {
      mounted = false;
    };
  }, [customFoods, user]);

  useEffect(() => {
    const nextTab = parseTabParam(searchParams.get('tab'));
    setActiveTab(nextTab);
    if (nextTab === 'custom' && searchParams.get('prefill')) {
      setCustomPrefill(readCustomPrefillFromParams(searchParams));
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeTab === 'custom') return;
    if (activeTab === 'supplement') {
      setCategories([]);
      setCategory('');
      return;
    }
    let mounted = true;
    async function loadCategories() {
      const list =
        activeTab === 'taco'
          ? await foodCatalog.listCategories()
          : await tbcaCatalog.listCategories();
      if (!mounted) return;
      setCategories(list);
      setCategory((prev) => (prev && !list.includes(prev) ? '' : prev));
    }
    void loadCategories();
    return () => {
      mounted = false;
    };
  }, [activeTab, foodCatalog, tbcaCatalog]);

  useEffect(() => {
    if (activeTab === 'custom') return;
    let mounted = true;
    const seq = ++searchSeqRef.current;
    setSearching(true);

    async function runSearch() {
      if (activeTab === 'supplement') {
        const res = await trackerService.searchCatalogWithMeta(user?.id ?? 'guest', {
          query,
          source: 'supplement',
          limit,
        });
        if (!mounted || seq !== searchSeqRef.current) return;
        setFoods(res.items);
        setTotalMatches(res.totalMatches);
        setSearching(false);
        setSelectedFood((prev) => {
          const next =
            prev && res.items.some((item) => item.id === prev.id)
              ? prev
              : (res.items[0] ?? null);
          if (next && next.id !== prev?.id && next.servingGrams !== null) {
            setGramsInput(String(next.servingGrams));
          }
          return next;
        });
      } else if (activeTab === 'taco') {
        const res = await foodCatalog.searchWithCount({
          query,
          category: category || undefined,
          limit,
        });
        if (!mounted || seq !== searchSeqRef.current) return;
        const mapped = res.items.map(tacoFoodToCatalogFood);
        setFoods(mapped);
        setTotalMatches(res.totalMatches);
        setSearching(false);
        setSelectedFood((prev) => {
          if (prev && mapped.some((item) => item.id === prev.id)) return prev;
          return mapped[0] ?? null;
        });
      } else {
        const res = await tbcaCatalog.searchWithCount({
          query,
          category: category || undefined,
          limit,
        });
        if (!mounted || seq !== searchSeqRef.current) return;
        const mapped = res.items.map(tbcaFoodToCatalogFood);
        setFoods(mapped);
        setTotalMatches(res.totalMatches);
        setSearching(false);
        setSelectedFood((prev) => {
          if (prev && mapped.some((item) => item.id === prev.id)) return prev;
          return mapped[0] ?? null;
        });
      }
    }
    void runSearch();
    return () => {
      mounted = false;
    };
  }, [activeTab, foodCatalog, tbcaCatalog, trackerService, user?.id, query, category, limit]);

  const categoryOptions = useMemo(
    () => [
      { value: '', label: `Todos os grupos (${categories.length})` },
      ...categories.map((cat) => ({ value: cat, label: cat })),
    ],
    [categories],
  );

  const todayMealOptions = useMemo(
    () => todayMeals.map((meal) => ({ value: meal.id, label: meal.name })),
    [todayMeals],
  );

  const parsedGrams = Number(gramsInput.replace(',', '.'));
  const validGrams = Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 0;

  const calculatedPortion = useMemo(() => {
    if (!selectedFood || validGrams <= 0) return null;
    return calculatePortionNutrients(selectedFood, validGrams);
  }, [selectedFood, validGrams]);

  async function handleAddFoodToDiary(food: CatalogFood) {
    if (!user || validGrams <= 0) return;
    setDiaryError(null);
    setDiaryNotice(null);
    setAddingToDiary(true);

    try {
      const todayIso = toLocalISODate();
      const updatedLog = await trackerService.addFoodToMeal(
        user.id,
        todayIso,
        targetMealId,
        food.id,
        validGrams,
        food.source,
      );
      setTodayMeals(updatedLog.meals);
      const targetMeal = updatedLog.meals.find((m) => m.id === targetMealId);
      const display = formatFoodDisplay(food);
      setDiaryNotice(
        `${display.primaryName} (${validGrams} g) adicionado em ${targetMeal?.name ?? 'sua refeição'} de hoje.`,
      );
    } catch (err) {
      setDiaryError(
        err instanceof CalorieTrackerError
          ? err.message
          : 'Não foi possível adicionar o alimento ao diário.',
      );
    } finally {
      setAddingToDiary(false);
    }
  }

  function handleSelectTab(nextTab: FoodsTab) {
    setActiveTab(nextTab);
    setLimit(PAGE_SIZE);
    setMobileDetailOpen(false);
    if (nextTab !== 'custom') {
      setSearchParams(nextTab === 'taco' ? {} : { tab: nextTab }, { replace: true });
    } else {
      setSearchParams({ tab: 'custom' }, { replace: true });
    }
  }

  function handleClearFilters() {
    setQuery('');
    setCategory('');
    setLimit(PAGE_SIZE);
  }

  function handleSearchEquivalentInTbca(food: CatalogFood) {
    const rootTerm = food.name
      .split(',')
      .slice(0, 2)
      .join(' ')
      .replace(/\bde vaca\b/i, 'vaca')
      .trim();
    setMobileDetailOpen(false);
    setActiveTab('tbca');
    setCategory('');
    setQuery(rootTerm);
    setLimit(PAGE_SIZE);
  }

  function handleCreateCustomFromFood(food: CatalogFood) {
    setMobileDetailOpen(false);
    if (food.source === 'supplement') {
      setCustomPrefill({
        name: food.name,
        category: 'Industrializados e suplementos',
        mode: 'perServing',
        servingLabel: food.servingLabel ?? '1 porção',
        servingGrams: food.servingGrams !== null ? String(food.servingGrams) : '30',
      });
    } else {
      setCustomPrefill({ name: food.name });
    }
    setActiveTab('custom');
    setSearchParams({ tab: 'custom' }, { replace: true });
  }

  function handleOpenLabelRegistration(prefill: SupplementLabelPrefill, nameOverride?: string) {
    setMobileDetailOpen(false);
    setCustomPrefill({
      name: (nameOverride?.trim() || prefill.name).slice(0, 120),
      category: prefill.category,
      mode: prefill.mode,
      servingLabel: prefill.servingLabel,
      servingGrams: String(prefill.servingGrams),
    });
    setActiveTab('custom');
    setSearchParams({ tab: 'custom' }, { replace: true });
  }

  function renderFoodDetailContent(food: CatalogFood, showHeader: boolean) {
    const display = formatFoodDisplay(food);
    const supplementMeta =
      food.source === 'supplement' ? getGenericSupplementById(food.id) : null;

    return (
      <>
        {showHeader ? (
          <div className={styles.detailHeader}>
            <div className={styles.foodMeta}>
              <Badge variant="neutral">{food.category}</Badge>
              {food.source === 'supplement' ? (
                <Badge variant="info">Genérico · Estimativa</Badge>
              ) : food.source === 'tbca' ? (
                <Badge variant="brand">TBCA {food.tbcaCode}</Badge>
              ) : (
                <Badge variant="neutral">TACO #{food.tacoCode}</Badge>
              )}
              {food.preparation && <Badge variant="brand">{food.preparation}</Badge>}
            </div>
            <h2 className={styles.detailTitle}>{display.primaryName}</h2>
            {display.secondaryDetails && (
              <p className={styles.detailSubline}>{display.secondaryDetails}</p>
            )}
            {(display.originalName !== display.primaryName || display.scientificName) && (
              <p className={styles.detailSourceRef}>
                Registro original na fonte: {display.originalName}
                {display.scientificName ? (
                  <>
                    {' '}
                    · <em>{display.scientificName}</em>
                  </>
                ) : null}
              </p>
            )}
          </div>
        ) : (
          <>
            {(food.preparation || display.secondaryDetails) && (
              <div className={styles.modalDetailSubheader}>
                {food.preparation && (
                  <div className={styles.foodMeta}>
                    <Badge variant="brand">{food.preparation}</Badge>
                  </div>
                )}
                {display.secondaryDetails && (
                  <p className={styles.detailSubline}>{display.secondaryDetails}</p>
                )}
              </div>
            )}
            {(display.originalName !== display.primaryName || display.scientificName) && (
              <p className={styles.detailSourceRef}>
                Registro original na fonte: {display.originalName}
                {display.scientificName ? (
                  <>
                    {' '}
                    · <em>{display.scientificName}</em>
                  </>
                ) : null}
              </p>
            )}
          </>
        )}

        {calculatedPortion && !calculatedPortion.isLoggable && (
          <div className={styles.alertWarning} role="note">
            <span>
              <strong>Dados energéticos indisponíveis nesta fonte:</strong> na TACO 4ª edição,
              energia e macronutrientes deste item constam como <code>*</code> (análises a
              reavaliar). Para registrar no diário com precisão, utilize o equivalente oficial na{' '}
              <strong>TBCA/USP</strong> ou cadastre um alimento personalizado.
            </span>
            <div className={styles.quickGrams}>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => handleSearchEquivalentInTbca(food)}
              >
                Buscar equivalente na TBCA/USP
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => handleCreateCustomFromFood(food)}
              >
                Cadastrar personalizado
              </Button>
            </div>
          </div>
        )}

        {calculatedPortion && calculatedPortion.energyStatus === 'atwater_calculated' && (
          <div className={styles.alertInfo}>
            Energia estimada pelo método de Atwater (4 kcal/g P/C · 9 kcal/g G) a partir dos
            macronutrientes da fonte.
          </div>
        )}

        {supplementMeta && (
          <div className={styles.supplementDetailNote} role="note">
            <p>{supplementMeta.referenceNote}</p>
            <p className={styles.supplementRange}>{supplementMeta.observedRangeNote}</p>
            <p className={styles.supplementRange}>
              <strong>Rótulos analisados:</strong>{' '}
              {supplementMeta.sources
                .map((s) => `${s.manufacturer} (${s.product}, porção ${s.servingGrams} g)`)
                .join(' · ')}
              .
            </p>
            <div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => handleCreateCustomFromFood(food)}
              >
                Cadastrar meu produto pelo rótulo
              </Button>
            </div>
          </div>
        )}

        <div className={styles.portionControls}>
          <Input
            label="Quantidade consumida"
            type="number"
            min={1}
            max={5000}
            step="1"
            unit="g"
            value={gramsInput}
            onChange={(e) => setGramsInput(e.target.value)}
            error={
              validGrams <= 0 ? 'Informe uma quantidade maior que zero em gramas.' : undefined
            }
          />

          <div className={styles.quickGrams} role="group" aria-label="Porções rápidas">
            {food.servingGrams !== null && (
              <button
                type="button"
                className={`${styles.quickButton} ${validGrams === food.servingGrams ? styles.quickButtonActive : ''}`}
                onClick={() => setGramsInput(String(food.servingGrams))}
              >
                {food.servingLabel ?? '1 porção'} ({food.servingGrams} g)
              </button>
            )}
            {QUICK_GRAM_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`${styles.quickButton} ${validGrams === preset ? styles.quickButtonActive : ''}`}
                onClick={() => setGramsInput(String(preset))}
              >
                {preset} g
              </button>
            ))}
          </div>
        </div>

        {calculatedPortion && (
          <>
            <div className={styles.macroHighlights}>
              <div className={styles.macroBox}>
                <span className={styles.macroBoxLabel}>
                  Energia ({calculatedPortion.grams} g)
                  {calculatedPortion.energyStatus === 'atwater_calculated' ? ' · Atwater' : ''}
                </span>
                <strong className={styles.macroBoxValue}>
                  {formatNutrientValue(calculatedPortion.nutrients.kcal, 'kcal')}
                </strong>
              </div>
              <div className={`${styles.macroBox} ${styles.proteinAccent}`}>
                <span className={styles.macroBoxLabel}>Proteínas</span>
                <strong className={styles.macroBoxValue}>
                  {formatNutrientValue(calculatedPortion.nutrients.proteinG, 'g')}
                </strong>
              </div>
              <div className={`${styles.macroBox} ${styles.carbsAccent}`}>
                <span className={styles.macroBoxLabel}>Carboidratos</span>
                <strong className={styles.macroBoxValue}>
                  {formatNutrientValue(calculatedPortion.nutrients.carbsG, 'g')}
                </strong>
              </div>
              <div className={`${styles.macroBox} ${styles.fatAccent}`}>
                <span className={styles.macroBoxLabel}>Lipídios (Gorduras)</span>
                <strong className={styles.macroBoxValue}>
                  {formatNutrientValue(calculatedPortion.nutrients.fatG, 'g')}
                </strong>
              </div>
            </div>

            {todayMealOptions.length > 0 && (
              <div className={styles.diaryActionBox}>
                <div className={styles.diaryActionControls}>
                  <div className={styles.diaryMealSelect}>
                    <Select
                      label="Adicionar ao diário de hoje em"
                      value={targetMealId}
                      onChange={(e) => setTargetMealId(e.target.value)}
                      options={todayMealOptions}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={addingToDiary || validGrams <= 0 || !calculatedPortion.isLoggable}
                    onClick={() => void handleAddFoodToDiary(food)}
                  >
                    <Plus size={15} aria-hidden="true" />
                    {addingToDiary ? 'Adicionando...' : 'Adicionar ao diário de hoje'}
                  </Button>
                </div>

                {diaryError && (
                  <div className={styles.alertError} role="alert">
                    {diaryError}
                  </div>
                )}

                {diaryNotice && (
                  <div className={styles.diarySuccessBox} role="status">
                    <span>{diaryNotice}</span>
                    <Link
                      to="/rastreador"
                      className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                      onClick={() => setMobileDetailOpen(false)}
                    >
                      Ver no Rastreador
                    </Link>
                  </div>
                )}
              </div>
            )}

            <table className={styles.nutrientTable} aria-label="Detalhes nutricionais">
              <tbody>
                <tr>
                  <th>Fibra alimentar</th>
                  <td>{formatNutrientValue(calculatedPortion.nutrients.fiberG, 'g')}</td>
                </tr>
                <tr>
                  <th>Gordura saturada</th>
                  <td>{formatNutrientValue(calculatedPortion.nutrients.saturatedFatG, 'g', 2)}</td>
                </tr>
                <tr>
                  <th>Colesterol</th>
                  <td>{formatNutrientValue(calculatedPortion.nutrients.cholesterolMg, 'mg')}</td>
                </tr>
                <tr>
                  <th>Sódio</th>
                  <td>{formatNutrientValue(calculatedPortion.nutrients.sodiumMg, 'mg')}</td>
                </tr>
                <tr>
                  <th>Cálcio</th>
                  <td>{formatNutrientValue(calculatedPortion.nutrients.calciumMg, 'mg')}</td>
                </tr>
                <tr>
                  <th>Ferro</th>
                  <td>{formatNutrientValue(calculatedPortion.nutrients.ironMg, 'mg', 2)}</td>
                </tr>
              </tbody>
            </table>
          </>
        )}
      </>
    );
  }

  const hasFilters = query.trim() !== '' || category !== '';
  const hasMore = foods.length < totalMatches;
  const supplementGuidance = useMemo(() => {
    const fromQuery = detectSupplementGuidance(query);
    if (fromQuery) return fromQuery;
    if (activeTab === 'supplement') {
      return detectSupplementGuidance('suplementos');
    }
    return null;
  }, [query, activeTab]);

  const customPrefillKey = [
    customPrefill.name,
    customPrefill.category ?? '',
    customPrefill.mode ?? '',
    customPrefill.servingLabel ?? '',
    customPrefill.servingGrams ?? '',
  ].join('|');

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>TACO · TBCA/USP · Suplementos · Personalizados</Badge>
          </div>
          <h1 className={styles.title}>
            {activeTab === 'taco'
              ? 'Tabela Nutricional TACO'
              : activeTab === 'tbca'
                ? 'Catálogo TBCA/USP'
                : activeTab === 'supplement'
                  ? 'Suplementos (genéricos)'
                  : 'Meus Alimentos Personalizados'}
          </h1>
          <p className={styles.subtitle}>
            Consulte os {TACO_METADATA.totalFoods} alimentos oficiais da TACO, os{' '}
            {TBCA_METADATA.totalFoods.toLocaleString('pt-BR')} alimentos da TBCA/USP, as{' '}
            {GENERIC_SUPPLEMENTS.length} referências genéricas de suplementos ou gerencie seus
            próprios alimentos cadastrados pelo rótulo.
          </p>
        </header>

        <div className={styles.tabBar} role="tablist" aria-label="Origem dos alimentos">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'taco'}
            className={`${styles.tabButton} ${activeTab === 'taco' ? styles.tabButtonActive : ''}`}
            onClick={() => handleSelectTab('taco')}
          >
            Tabela TACO ({TACO_METADATA.totalFoods})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tbca'}
            className={`${styles.tabButton} ${activeTab === 'tbca' ? styles.tabButtonActive : ''}`}
            onClick={() => handleSelectTab('tbca')}
          >
            TBCA/USP ({TBCA_METADATA.totalFoods.toLocaleString('pt-BR')})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'supplement'}
            className={`${styles.tabButton} ${activeTab === 'supplement' ? styles.tabButtonActive : ''}`}
            onClick={() => handleSelectTab('supplement')}
          >
            Suplementos (genéricos) ({GENERIC_SUPPLEMENTS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'custom'}
            className={`${styles.tabButton} ${activeTab === 'custom' ? styles.tabButtonActive : ''}`}
            onClick={() => handleSelectTab('custom')}
          >
            Meus alimentos ({customCount})
          </button>
        </div>

        {activeTab === 'custom' ? (
          <CustomFoodsSection
            key={customPrefillKey || 'custom-default'}
            initialName={customPrefill.name}
            initialCategory={customPrefill.category}
            initialMode={customPrefill.mode}
            initialServingLabel={customPrefill.servingLabel}
            initialServingGrams={customPrefill.servingGrams}
            onCountChange={setCustomCount}
          />
        ) : (
          <>
            <Card>
              <div
                className={`${styles.controls} ${
                  activeTab === 'supplement' ? styles.controlsSingle : ''
                }`}
              >
                <Input
                  label="Pesquisar alimento"
                  type="search"
                  placeholder={
                    activeTab === 'taco'
                      ? 'Ex.: arroz integral cozido, frango peito grelhado, feijão carioca...'
                      : activeTab === 'tbca'
                        ? 'Ex.: leite vaca integral, arroz polido cozido, iogurte grego, tapioca...'
                        : 'Ex.: whey concentrado, wpi, wph, albumina, hipercalórico...'
                  }
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                />

                {activeTab !== 'supplement' && (
                  <Select
                    label="Grupo alimentar"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setLimit(PAGE_SIZE);
                    }}
                    options={categoryOptions}
                  />
                )}

                {hasFilters && (
                  <Button type="button" variant="ghost" size="sm" onClick={handleClearFilters}>
                    <RotateCcw size={14} aria-hidden="true" />
                    Limpar filtros
                  </Button>
                )}
              </div>
            </Card>

            {supplementGuidance && (
              <div className={styles.supplementBanner} role="note">
                <div className={styles.supplementBannerText}>
                  <strong>{supplementGuidance.title}</strong>
                  <span>{supplementGuidance.description}</span>
                </div>
                <div className={styles.supplementBannerActions}>
                  {activeTab !== 'supplement' && supplementGuidance.hasGenericOptions && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleSelectTab('supplement')}
                    >
                      Ver suplementos genéricos
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleOpenLabelRegistration(
                        supplementGuidance.suggestedPrefill,
                        query.trim() || undefined,
                      )
                    }
                  >
                    Cadastrar meu produto pelo rótulo
                  </Button>
                </div>
              </div>
            )}

            <div className={styles.layout}>
              <Card>
                <div className={styles.listMeta}>
                  <span>
                    {searching ? (
                      'Buscando alimentos...'
                    ) : (
                      <>
                        Exibindo <strong>{foods.length}</strong> de{' '}
                        <strong>{totalMatches}</strong>{' '}
                        {totalMatches === 1 ? 'alimento' : 'alimentos'}
                      </>
                    )}
                  </span>
                  <span>{isCompactLayout ? 'Toque para ver detalhes · 100 g' : 'Valores base: 100 g'}</span>
                </div>

                {foods.length === 0 ? (
                  <p className={styles.emptyState}>
                    Nenhum alimento encontrado para os filtros informados.
                  </p>
                ) : (
                  <>
                    <div
                      className={styles.foodList}
                      role="listbox"
                      aria-label={
                        activeTab === 'taco'
                          ? 'Alimentos TACO'
                          : activeTab === 'tbca'
                            ? 'Alimentos TBCA/USP'
                            : 'Suplementos genéricos'
                      }
                    >
                      {foods.map((food) => {
                        const isSelected = selectedFood?.id === food.id;
                        const energy = resolveFoodEnergy(food);
                        const display = formatFoodDisplay(food);

                        return (
                          <button
                            key={food.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={`${styles.foodItem} ${isSelected ? styles.foodItemActive : ''}`}
                            onClick={() => {
                              setSelectedFood(food);
                              if (food.source === 'supplement' && food.servingGrams !== null) {
                                setGramsInput(String(food.servingGrams));
                              }
                              if (isCompactLayout) {
                                setMobileDetailOpen(true);
                              }
                            }}
                          >
                            <div className={styles.foodTop}>
                              <span className={styles.foodName}>{display.primaryName}</span>
                              <span className={styles.foodTopRight}>
                                {food.source === 'supplement' ? (
                                  <Badge variant="info">Genérico · Estimativa</Badge>
                                ) : (
                                  <span className={styles.foodCode}>
                                    {food.source === 'tbca'
                                      ? `TBCA ${food.tbcaCode}`
                                      : `TACO #${food.tacoCode}`}
                                  </span>
                                )}
                                <ChevronRight
                                  size={16}
                                  className={styles.mobileChevron}
                                  aria-hidden="true"
                                />
                              </span>
                            </div>
                            {display.secondaryDetails && (
                              <span className={styles.foodDetails}>{display.secondaryDetails}</span>
                            )}
                            <div className={styles.foodMeta}>
                              <Badge variant="neutral">{food.category}</Badge>
                              {display.preparationLabel ? (
                                <Badge variant={display.preparationState === 'raw' ? 'warning' : 'brand'}>
                                  {display.preparationLabel}
                                </Badge>
                              ) : (
                                food.preparation && <Badge variant="brand">{food.preparation}</Badge>
                              )}
                              {!energy.isLoggable && (
                                <Badge variant="warning">Dados indisponíveis na fonte</Badge>
                              )}
                              {energy.status === 'atwater_calculated' && (
                                <Badge variant="neutral">Calculado (Atwater)</Badge>
                              )}
                            </div>
                            <div className={styles.macroPreview}>
                              <span>{formatNutrientValue(energy.kcalPer100g, 'kcal')}</span>
                              <span>P: {formatNutrientValue(food.per100g.proteinG, 'g')}</span>
                              <span>C: {formatNutrientValue(food.per100g.carbsG, 'g')}</span>
                              <span>G: {formatNutrientValue(food.per100g.fatG, 'g')}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {hasMore && (
                      <div className={styles.loadMoreWrap}>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
                        >
                          Carregar mais ({totalMatches - foods.length} restantes)
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </Card>

              {!isCompactLayout && (
                <Card className={styles.detailCard}>
                  {selectedFood ? (
                    renderFoodDetailContent(selectedFood, true)
                  ) : (
                    <p className={styles.emptyState}>
                      Selecione um alimento à esquerda para visualizar seus nutrientes e calcular
                      porções.
                    </p>
                  )}
                </Card>
              )}
            </div>

            {isCompactLayout && mobileDetailOpen && selectedFood && (
              <Modal
                title={formatFoodDisplay(selectedFood).primaryName}
                subtitle={`${selectedFood.category} · ${
                  selectedFood.source === 'supplement'
                    ? 'Genérico · Estimativa'
                    : selectedFood.source === 'tbca'
                      ? `TBCA ${selectedFood.tbcaCode}`
                      : `TACO #${selectedFood.tacoCode}`
                }`}
                size="md"
                mobileMode="sheet"
                closeLabel="Fechar detalhes do alimento"
                onClose={() => setMobileDetailOpen(false)}
              >
                <div className={styles.modalDetailBody}>
                  {renderFoodDetailContent(selectedFood, false)}
                </div>
              </Modal>
            )}

            <Card>
              <div className={styles.sourceBox}>
                {activeTab === 'taco' ? (
                  <>
                    <p>
                      <strong>Fonte oficial:</strong> {TACO_METADATA.title} —{' '}
                      {TACO_METADATA.edition}, {TACO_METADATA.institution}.
                    </p>
                    <p>
                      <strong>Legenda de integridade:</strong> {TACO_METADATA.missingValuePolicy}
                    </p>
                  </>
                ) : activeTab === 'tbca' ? (
                  <>
                    <p>
                      <strong>Fonte oficial:</strong> {TBCA_METADATA.title} —{' '}
                      {TBCA_METADATA.edition}, {TBCA_METADATA.institution} ({TBCA_METADATA.portalUrl}
                      ).
                    </p>
                    <p>
                      <strong>Critérios de curadoria:</strong> {TBCA_METADATA.curationNotes}
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      <strong>Biblioteca isolada de suplementos genéricos:</strong> os 5 itens desta
                      aba são mantidos separados das bases oficiais TACO e TBCA/USP e representam a
                      média por 100 g de 4 rótulos comerciais brasileiros por categoria (WPH 100%
                      hidrolisado, albumina pura e hipercalórico em pó sem leite).
                    </p>
                    <p>
                      <strong>Transparência nutricional:</strong> os valores são estimativas de
                      referência (diferenças &lt; 1% frente a Atwater refletem arredondamentos
                      regulamentares de rotulagem). Para exatidão com sua marca e sabor, cadastre o
                      produto em <strong>Meus alimentos</strong>.
                    </p>
                  </>
                )}
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
