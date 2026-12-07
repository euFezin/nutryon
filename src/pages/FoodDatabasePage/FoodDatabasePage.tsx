import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Card, Input, Select } from '@/components/ui';
import { TACO_METADATA } from '@/data/taco/metadata';
import {
  calculatePortionNutrients,
  formatNutrientValue,
} from '@/domain/tracker/tacoCalculator';
import type { TacoFood } from '@/domain/types';
import { CustomFoodsSection } from './CustomFoodsSection';
import styles from './FoodDatabasePage.module.css';

const QUICK_GRAM_PRESETS = [50, 100, 150, 200];

type FoodsTab = 'taco' | 'custom';

export function FoodDatabasePage() {
  const { user } = useAuth();
  const { foodCatalog, customFoods } = useRepositories();

  const [activeTab, setActiveTab] = useState<FoodsTab>('taco');
  const [customCount, setCustomCount] = useState(0);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [foods, setFoods] = useState<TacoFood[]>([]);
  const [selectedFood, setSelectedFood] = useState<TacoFood | null>(null);
  const [gramsInput, setGramsInput] = useState('100');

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
    let mounted = true;
    async function loadCategories() {
      const list = await foodCatalog.listCategories();
      if (mounted) {
        setCategories(list);
      }
    }
    void loadCategories();
    return () => {
      mounted = false;
    };
  }, [foodCatalog]);

  useEffect(() => {
    let mounted = true;
    async function runSearch() {
      const results = await foodCatalog.search({
        query,
        category: category || undefined,
        limit: 80,
      });
      if (!mounted) return;
      setFoods(results);
      setSelectedFood((prev) => {
        if (prev && results.some((item) => item.id === prev.id)) {
          return prev;
        }
        return results[0] ?? null;
      });
    }
    void runSearch();
    return () => {
      mounted = false;
    };
  }, [foodCatalog, query, category]);

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Todos os grupos (15)' },
      ...categories.map((cat) => ({ value: cat, label: cat })),
    ],
    [categories],
  );

  const parsedGrams = Number(gramsInput.replace(',', '.'));
  const validGrams = Number.isFinite(parsedGrams) && parsedGrams > 0 ? parsedGrams : 0;

  const calculatedPortion = useMemo(() => {
    if (!selectedFood || validGrams <= 0) return null;
    return calculatePortionNutrients(selectedFood, validGrams);
  }, [selectedFood, validGrams]);

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>TACO 4ª Edição · Alimentos Personalizados</Badge>
          </div>
          <h1 className={styles.title}>
            {activeTab === 'taco' ? 'Tabela Nutricional TACO' : 'Meus Alimentos Personalizados'}
          </h1>
          <p className={styles.subtitle}>
            Consulte os {TACO_METADATA.totalFoods} alimentos oficiais da TACO ou gerencie seus
            próprios alimentos personalizados para usar no Rastreador de Calorias.
          </p>
        </header>

        <div className={styles.tabBar} role="tablist" aria-label="Origem dos alimentos">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'taco'}
            className={`${styles.tabButton} ${activeTab === 'taco' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('taco')}
          >
            Tabela TACO ({TACO_METADATA.totalFoods})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'custom'}
            className={`${styles.tabButton} ${activeTab === 'custom' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('custom')}
          >
            Meus alimentos ({customCount})
          </button>
        </div>

        {activeTab === 'custom' ? (
          <CustomFoodsSection onCountChange={setCustomCount} />
        ) : (
          <>
            <Card>
              <div className={styles.controls}>
                <Input
                  label="Pesquisar alimento"
                  type="search"
                  placeholder="Ex.: arroz integral cozido, frango peito grelhado, feijão carioca..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />

                <Select
                  label="Grupo alimentar"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  options={categoryOptions}
                />
              </div>
            </Card>

            <div className={styles.layout}>
              <Card>
                <div className={styles.listMeta}>
                  <span>
                    Exibindo <strong>{foods.length}</strong>{' '}
                    {foods.length === 1 ? 'alimento' : 'alimentos'}
                    {foods.length === 80 ? ' (refine a busca para resultados específicos)' : ''}
                  </span>
                  <span>Valores base: 100 g</span>
                </div>

                {foods.length === 0 ? (
                  <p className={styles.emptyState}>
                    Nenhum alimento encontrado para os filtros informados.
                  </p>
                ) : (
                  <div className={styles.foodList} role="listbox" aria-label="Alimentos TACO">
                    {foods.map((food) => {
                      const isSelected = selectedFood?.id === food.id;
                      return (
                        <button
                          key={food.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={`${styles.foodItem} ${isSelected ? styles.foodItemActive : ''}`}
                          onClick={() => setSelectedFood(food)}
                        >
                          <div className={styles.foodTop}>
                            <span className={styles.foodName}>{food.name}</span>
                            <span className={styles.foodCode}>TACO #{food.tacoCode}</span>
                          </div>
                          <div className={styles.foodMeta}>
                            <Badge variant="neutral">{food.category}</Badge>
                            {food.preparation && <Badge variant="brand">{food.preparation}</Badge>}
                          </div>
                          <div className={styles.macroPreview}>
                            <span>{formatNutrientValue(food.per100g.kcal, 'kcal')}</span>
                            <span>P: {formatNutrientValue(food.per100g.proteinG, 'g')}</span>
                            <span>C: {formatNutrientValue(food.per100g.carbsG, 'g')}</span>
                            <span>G: {formatNutrientValue(food.per100g.fatG, 'g')}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card className={styles.detailCard}>
                {selectedFood ? (
                  <>
                    <div className={styles.detailHeader}>
                      <div className={styles.foodMeta}>
                        <Badge variant="neutral">{selectedFood.category}</Badge>
                        <Badge variant="neutral">TACO #{selectedFood.tacoCode}</Badge>
                        {selectedFood.preparation && (
                          <Badge variant="brand">{selectedFood.preparation}</Badge>
                        )}
                      </div>
                      <h2 className={styles.detailTitle}>{selectedFood.name}</h2>
                    </div>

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
                          validGrams <= 0
                            ? 'Informe uma quantidade maior que zero em gramas.'
                            : undefined
                        }
                      />

                      <div className={styles.quickGrams} role="group" aria-label="Porções rápidas">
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

                        <table className={styles.nutrientTable} aria-label="Detalhes nutricionais">
                          <tbody>
                            <tr>
                              <th>Fibra alimentar</th>
                              <td>{formatNutrientValue(calculatedPortion.nutrients.fiberG, 'g')}</td>
                            </tr>
                            <tr>
                              <th>Gordura saturada</th>
                              <td>
                                {formatNutrientValue(
                                  calculatedPortion.nutrients.saturatedFatG,
                                  'g',
                                  2,
                                )}
                              </td>
                            </tr>
                            <tr>
                              <th>Colesterol</th>
                              <td>
                                {formatNutrientValue(
                                  calculatedPortion.nutrients.cholesterolMg,
                                  'mg',
                                )}
                              </td>
                            </tr>
                            <tr>
                              <th>Sódio</th>
                              <td>
                                {formatNutrientValue(calculatedPortion.nutrients.sodiumMg, 'mg')}
                              </td>
                            </tr>
                            <tr>
                              <th>Cálcio</th>
                              <td>
                                {formatNutrientValue(calculatedPortion.nutrients.calciumMg, 'mg')}
                              </td>
                            </tr>
                            <tr>
                              <th>Ferro</th>
                              <td>
                                {formatNutrientValue(calculatedPortion.nutrients.ironMg, 'mg', 2)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </>
                    )}
                  </>
                ) : (
                  <p className={styles.emptyState}>
                    Selecione um alimento à esquerda para visualizar seus nutrientes e calcular
                    porções.
                  </p>
                )}
              </Card>
            </div>

            <Card>
              <div className={styles.sourceBox}>
                <p>
                  <strong>Fonte oficial:</strong> {TACO_METADATA.title} — {TACO_METADATA.edition},{' '}
                  {TACO_METADATA.institution}.
                </p>
                <p>
                  <strong>Legenda de integridade:</strong> {TACO_METADATA.missingValuePolicy}
                </p>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
