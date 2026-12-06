import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { Badge, Button, Input, Select } from '@/components/ui';
import {
  calculatePortionNutrients,
  formatNutrientValue,
} from '@/domain/tracker/tacoCalculator';
import type { TacoFood } from '@/domain/types';
import styles from './AddFoodModal.module.css';

const QUICK_GRAMS = [50, 100, 150, 200];

export interface AddFoodModalProps {
  mealName: string;
  trackerService: CalorieTrackerService;
  onConfirm: (foodId: string, grams: number) => Promise<void>;
  onClose: () => void;
}

export function AddFoodModal({
  mealName,
  trackerService,
  onConfirm,
  onClose,
}: AddFoodModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [results, setResults] = useState<TacoFood[]>([]);
  const [selectedFood, setSelectedFood] = useState<TacoFood | null>(null);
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
      const list = await trackerService.listFoodCategories();
      if (mounted) setCategories(list);
    }
    void loadCategories();
    return () => {
      mounted = false;
    };
  }, [trackerService]);

  useEffect(() => {
    let mounted = true;
    async function runSearch() {
      const foods = await trackerService.searchFoods({
        query,
        category: category || undefined,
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
  }, [trackerService, query, category]);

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
      setError('Selecione um alimento da tabela TACO.');
      return;
    }
    if (validGrams <= 0) {
      setError('Informe uma quantidade válida em gramas.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onConfirm(selectedFood.id, validGrams);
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
              Pesquise na Tabela TACO (4ª edição) e informe a quantidade em gramas.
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
            label="Pesquisar alimento TACO"
            type="search"
            placeholder="Ex.: peito de frango grelhado, arroz integral, banana..."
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
        </div>

        <div className={styles.results} role="listbox" aria-label="Resultados TACO">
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
                  onClick={() => setSelectedFood(food)}
                >
                  <div className={styles.resultTop}>
                    <span className={styles.resultName}>{food.name}</span>
                    <span className={styles.resultCode}>TACO #{food.tacoCode}</span>
                  </div>
                  <div className={styles.resultMeta}>
                    <span>{food.category}</span>
                    {food.preparation && <Badge variant="brand">{food.preparation}</Badge>}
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
