import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { Badge, Button, Input, Select } from '@/components/ui';
import {
  calculatePortionNutrients,
  formatNutrientValue,
} from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, FoodSource } from '@/domain/types';
import styles from './AddFoodModal.module.css';

const QUICK_GRAMS = [50, 100, 150, 200];

const SOURCE_OPTIONS = [
  { value: 'all', label: 'Todos (TACO + Meus)' },
  { value: 'taco', label: 'Somente Tabela TACO' },
  { value: 'custom', label: 'Somente Meus alimentos' },
];

export interface AddFoodModalProps {
  userId: string;
  mealName: string;
  trackerService: CalorieTrackerService;
  onConfirm: (
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    food: CatalogFood,
  ) => Promise<void>;
  onClose: () => void;
}

export function AddFoodModal({
  userId,
  mealName,
  trackerService,
  onConfirm,
  onClose,
}: AddFoodModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | FoodSource>('all');
  const [categories, setCategories] = useState<string[]>([]);
  const [results, setResults] = useState<CatalogFood[]>([]);
  const [selectedFood, setSelectedFood] = useState<CatalogFood | null>(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let mounted = true;
    async function loadCategories() {
      const list = await trackerService.listFoodCategories(userId);
      if (mounted) setCategories(list);
    }
    void loadCategories();
    return () => {
      mounted = false;
    };
  }, [trackerService, userId]);

  useEffect(() => {
    let mounted = true;
    async function runSearch() {
      const foods = await trackerService.searchCatalog(userId, {
        query,
        category: category || undefined,
        source: sourceFilter,
        limit: 40,
      });
      if (!mounted) return;
      setResults(foods);
      setSelectedFood((prev) => {
        if (prev && foods.some((f) => f.id === prev.id)) return prev;
        return foods[0] ?? null;
      });
    }
    void runSearch();
    return () => {
      mounted = false;
    };
  }, [trackerService, userId, query, category, sourceFilter]);

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Todos os grupos' },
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFood) {
      setError('Selecione um alimento do catálogo.');
      return;
    }
    if (validGrams <= 0) {
      setError('Informe uma quantidade válida em gramas.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onConfirm(selectedFood.id, validGrams, selectedFood.source, selectedFood);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar alimento.');
      setSaving(false);
    }
  }

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-food-modal-title"
      >
        <header className={styles.header}>
          <div>
            <h2 id="add-food-modal-title" className={styles.title}>
              Adicionar alimento em {mealName}
            </h2>
            <p className={styles.subtitle}>
              Pesquise na Tabela TACO (4ª edição) ou nos seus alimentos personalizados.
            </p>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Fechar seleção de alimentos"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.filters}>
          <Input
            label="Pesquisar alimento TACO ou personalizado"
            type="search"
            placeholder="Ex.: peito de frango grelhado, arroz integral, whey..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <Select
            label="Grupo alimentar"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={categoryOptions}
          />
          <Select
            label="Origem"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | FoodSource)}
            options={SOURCE_OPTIONS}
          />
        </div>

        <div className={styles.results} role="listbox" aria-label="Resultados de alimentos">
          {results.length === 0 ? (
            <p className={styles.empty}>Nenhum alimento encontrado para essa busca.</p>
          ) : (
            results.map((food) => {
              const selected = selectedFood?.id === food.id;
              return (
                <button
                  key={food.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`${styles.resultItem} ${selected ? styles.resultItemSelected : ''}`}
                  onClick={() => {
                    setSelectedFood(food);
                    if (food.servingGrams) {
                      setGramsInput(String(food.servingGrams));
                    }
                  }}
                >
                  <div className={styles.resultTop}>
                    <span className={styles.resultName}>{food.name}</span>
                    {food.source === 'custom' ? (
                      <Badge variant="warning">Personalizado</Badge>
                    ) : (
                      <span className={styles.resultCode}>TACO #{food.tacoCode}</span>
                    )}
                  </div>
                  <div className={styles.resultMeta}>
                    <span>{food.category}</span>
                    {food.preparation && <Badge variant="brand">{food.preparation}</Badge>}
                    {food.brandOrNotes && <span>{food.brandOrNotes}</span>}
                    <span>{formatNutrientValue(food.per100g.kcal, 'kcal')} / 100g</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {selectedFood && (
          <form className={styles.selectedPanel} onSubmit={handleSubmit} noValidate>
            {error && (
              <div className={styles.alertError} role="alert">
                {error}
              </div>
            )}

            <h3 className={styles.selectedTitle}>{selectedFood.name}</h3>

            <div className={styles.portionRow}>
              <Input
                label="Quantidade consumida"
                type="number"
                min={1}
                max={5000}
                step="1"
                unit="g"
                value={gramsInput}
                onChange={(e) => setGramsInput(e.target.value)}
                required
              />
              <div className={styles.quickGrams}>
                {selectedFood.servingGrams !== null && (
                  <button
                    type="button"
                    className={styles.quickBtn}
                    onClick={() => setGramsInput(String(selectedFood.servingGrams))}
                  >
                    {selectedFood.servingLabel ?? '1 porção'} ({selectedFood.servingGrams} g)
                  </button>
                )}
                {QUICK_GRAMS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={styles.quickBtn}
                    onClick={() => setGramsInput(String(preset))}
                  >
                    {preset} g
                  </button>
                ))}
              </div>
            </div>

            {preview && (
              <div className={styles.previewGrid}>
                <div className={styles.previewBox}>
                  <span className={styles.previewLabel}>Calorias</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(preview.totals.kcal, 'kcal')}
                  </strong>
                </div>
                <div className={styles.previewBox}>
                  <span className={styles.previewLabel}>Proteínas</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(preview.totals.proteinG, 'g')}
                  </strong>
                </div>
                <div className={styles.previewBox}>
                  <span className={styles.previewLabel}>Carboidratos</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(preview.totals.carbsG, 'g')}
                  </strong>
                </div>
                <div className={styles.previewBox}>
                  <span className={styles.previewLabel}>Gorduras</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(preview.totals.fatG, 'g')}
                  </strong>
                </div>
              </div>
            )}

            <div className={styles.footer}>
              <Button variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving || validGrams <= 0}>
                {saving ? 'Adicionando...' : 'Adicionar à refeição'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
