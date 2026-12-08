import { useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Input, Modal } from '@/components/ui';
import { calculateSavedMealTotals } from '@/domain/tracker/savedMealUtils';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type { MealSection, SavedMeal } from '@/domain/types';
import styles from './SavedMealModals.module.css';

const QUICK_SCALES = [
  { value: 0.5, label: '0,5x' },
  { value: 1, label: '1x (padrão)' },
  { value: 1.5, label: '1,5x' },
  { value: 2, label: '2x' },
];

export interface SaveMealTemplateModalProps {
  meal: MealSection;
  onConfirm: (name: string, notes: string | null) => Promise<void>;
  onClose: () => void;
}

export function SaveMealTemplateModal({
  meal,
  onConfirm,
  onClose,
}: SaveMealTemplateModalProps) {
  const [name, setName] = useState(`${meal.name} padrão`);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const subtitle =
    meal.items.length === 1
      ? 'O 1 alimento e sua quantidade atual serão salvos para reutilização rápida.'
      : `Os ${meal.items.length} alimentos e suas quantidades atuais serão salvos para reutilização rápida.`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onConfirm(name, notes.trim() ? notes : null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar modelo.');
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`Salvar "${meal.name}" como modelo`}
      subtitle={subtitle}
      titleId="save-template-modal-title"
      closeLabel="Fechar janela de salvar modelo"
      size="sm"
      mobileMode="sheet"
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        <Input
          label="Nome da refeição salva"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Café da manhã proteico"
          autoFocus
          required
        />

        <Input
          label="Observação (opcional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex.: Dias de treino"
        />

        <div className={styles.footer}>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar modelo'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export interface ApplySavedMealModalProps {
  mealName: string;
  savedMeals: SavedMeal[];
  onConfirm: (savedMealId: string, scaleFactor: number) => Promise<void>;
  onOpenManageTab: () => void;
  onClose: () => void;
}

export function ApplySavedMealModal({
  mealName,
  savedMeals,
  onConfirm,
  onOpenManageTab,
  onClose,
}: ApplySavedMealModalProps) {
  const [selectedId, setSelectedId] = useState<string>(savedMeals[0]?.id ?? '');
  const [scaleFactor, setScaleFactor] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const selectedMeal = useMemo(
    () => savedMeals.find((m) => m.id === selectedId) ?? savedMeals[0] ?? null,
    [savedMeals, selectedId],
  );

  const scaledPreview = useMemo(() => {
    if (!selectedMeal) return null;
    const scaledItems = selectedMeal.items.map((item) => ({
      grams: Math.round(item.grams * scaleFactor * 10) / 10,
      snapshotPer100g: item.snapshotPer100g,
    }));
    return calculateSavedMealTotals(scaledItems);
  }, [selectedMeal, scaleFactor]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMeal) return;
    setError(null);
    setApplying(true);
    try {
      await onConfirm(selectedMeal.id, scaleFactor);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aplicar modelo.');
      setApplying(false);
    }
  }

  return (
    <Modal
      title={`Usar modelo em ${mealName}`}
      subtitle="Adicione todos os alimentos de uma refeição salva mantendo suas referências originais."
      titleId="apply-template-modal-title"
      closeLabel="Fechar seleção de modelos"
      size="md"
      mobileMode="sheet"
      onClose={onClose}
    >
      {savedMeals.length === 0 ? (
        <div className={styles.emptyPanel}>
          <p className={styles.emptyText}>
            Você ainda não possui refeições salvas. Crie um modelo para reutilizar suas combinações
            favoritas em segundos.
          </p>
          <div className={styles.footer}>
            <Button variant="secondary" onClick={onClose}>
              Fechar
            </Button>
            <Button
              onClick={() => {
                onClose();
                onOpenManageTab();
              }}
            >
              Ir para Refeições salvas
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.applyBody}>
          <div
            className={styles.templateList}
            role="listbox"
            aria-label="Modelos de refeições salvos"
          >
            {savedMeals.map((meal) => {
              const totals = calculateSavedMealTotals(meal.items);
              const selected = selectedMeal?.id === meal.id;

              return (
                <button
                  key={meal.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`${styles.templateItem} ${selected ? styles.templateItemSelected : ''}`}
                  onClick={() => setSelectedId(meal.id)}
                >
                  <div className={styles.templateTop}>
                    <span className={styles.templateName}>{meal.name}</span>
                    <Badge variant="neutral">
                      {meal.items.length} {meal.items.length === 1 ? 'item' : 'itens'}
                    </Badge>
                  </div>
                  <div className={styles.templateMeta}>
                    <span>{formatNutrientValue(totals.kcal, 'kcal')}</span>
                    <span>P: {formatNutrientValue(totals.proteinG, 'g')}</span>
                    <span>C: {formatNutrientValue(totals.carbsG, 'g')}</span>
                    <span>G: {formatNutrientValue(totals.fatG, 'g')}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMeal && scaledPreview && (
            <form className={styles.previewPanel} onSubmit={handleSubmit} noValidate>
              {error && (
                <div className={styles.alertError} role="alert">
                  {error}
                </div>
              )}

              <div className={styles.previewHeader}>
                <h3 className={styles.previewTitle}>{selectedMeal.name}</h3>
                <Badge variant="brand">Escala {scaleFactor.toLocaleString('pt-BR')}x</Badge>
              </div>

              <div className={styles.scaleGroup} role="group" aria-label="Multiplicador de porção">
                {QUICK_SCALES.map((preset) => {
                  const isActive = scaleFactor === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      className={`${styles.scaleBtn} ${isActive ? styles.scaleBtnActive : ''}`}
                      aria-pressed={isActive}
                      onClick={() => setScaleFactor(preset.value)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className={styles.previewGrid}>
                <div className={styles.previewBox}>
                  <span className={styles.previewLabel}>Calorias</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(scaledPreview.kcal, 'kcal')}
                  </strong>
                </div>
                <div className={`${styles.previewBox} ${styles.proteinAccent}`}>
                  <span className={styles.previewLabel}>Proteínas</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(scaledPreview.proteinG, 'g')}
                  </strong>
                </div>
                <div className={`${styles.previewBox} ${styles.carbsAccent}`}>
                  <span className={styles.previewLabel}>Carboidratos</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(scaledPreview.carbsG, 'g')}
                  </strong>
                </div>
                <div className={`${styles.previewBox} ${styles.fatAccent}`}>
                  <span className={styles.previewLabel}>Gorduras</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(scaledPreview.fatG, 'g')}
                  </strong>
                </div>
              </div>

              <div className={styles.footer}>
                <Button variant="secondary" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={applying}>
                  {applying ? 'Aplicando...' : 'Aplicar modelo à refeição'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
