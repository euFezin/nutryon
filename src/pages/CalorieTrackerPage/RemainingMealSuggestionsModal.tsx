import { useMemo, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import type { RecentCatalogFoodItem } from '@/application/CalorieTrackerService';
import { Button, Modal } from '@/components/ui';
import {
  buildRemainingMealSuggestions,
  type RemainingMealSuggestion,
} from '@/domain/tracker/remainingMealSuggester';
import type { DailyNutritionBalance } from '@/domain/tracker/mealAggregator';
import type { CatalogFood, ISODateString, MealSection } from '@/domain/types';
import styles from './RemainingMealSuggestionsModal.module.css';

export type { RemainingMealSuggestion };

export interface RemainingMealSuggestionsModalProps {
  open: boolean;
  onClose: () => void;
  meals: readonly MealSection[];
  balance: DailyNutritionBalance;
  recentFoods: readonly RecentCatalogFoodItem[];
  favoriteFoods: readonly CatalogFood[];
  today: ISODateString;
  loading?: boolean;
  onApplySuggestion: (mealId: string, suggestion: RemainingMealSuggestion) => Promise<void>;
}

export function RemainingMealSuggestionsModal({
  open,
  onClose,
  meals,
  balance,
  recentFoods,
  favoriteFoods,
  today,
  loading = false,
  onApplySuggestion,
}: RemainingMealSuggestionsModalProps) {
  const [selectedMealId, setSelectedMealId] = useState<string>(() => meals[0]?.id ?? '');
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const effectiveMealId = meals.some((m) => m.id === selectedMealId)
    ? selectedMealId
    : (meals[0]?.id ?? '');

  const result = useMemo(
    () =>
      buildRemainingMealSuggestions({
        remainingKcal: balance.remaining?.kcal ?? 0,
        remainingProteinG: balance.remaining?.proteinG ?? 0,
        remainingCarbsG: balance.remaining?.carbsG ?? 0,
        remainingFatG: balance.remaining?.fatG ?? 0,
        recentFoods,
        favoriteFoods,
        today,
      }),
    [balance.remaining, favoriteFoods, recentFoods, today],
  );

  if (!open) return null;

  async function handleAdd(suggestion: RemainingMealSuggestion) {
    if (!effectiveMealId || applyingId) return;
    setApplyingId(suggestion.id);
    try {
      await onApplySuggestion(effectiveMealId, suggestion);
      onClose();
    } finally {
      setApplyingId(null);
    }
  }

  return (
    <Modal
      title="O que posso comer agora?"
      subtitle="Sugestões calculadas usando apenas seus alimentos favoritos e registros dos últimos 30 dias."
      size="md"
      onClose={onClose}
    >
      <div className={styles.stack}>
        {balance.remaining && (
          <div className={styles.remainingBanner}>
            <span>
              Saldo restante:{' '}
              <strong>{Math.max(0, Math.round(balance.remaining.kcal))} kcal</strong>
            </span>
            <span className={styles.remainingMacros}>
              P {Math.max(0, Math.round(balance.remaining.proteinG))}g · C{' '}
              {Math.max(0, Math.round(balance.remaining.carbsG))}g · G{' '}
              {Math.max(0, Math.round(balance.remaining.fatG))}g
            </span>
          </div>
        )}

        {meals.length > 0 && (
          <div className={styles.mealPickerWrap}>
            <span className={styles.mealPickerLabel}>Adicionar em:</span>
            <div className={styles.mealPills} role="radiogroup" aria-label="Escolher refeição de destino">
              {meals.map((meal) => {
                const active = meal.id === effectiveMealId;
                return (
                  <button
                    key={meal.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`${styles.mealPill} ${active ? styles.mealPillActive : ''}`}
                    onClick={() => setSelectedMealId(meal.id)}
                  >
                    {meal.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {loading ? (
          <p className={styles.emptyNotice}>Analisando seu histórico recente e favoritos...</p>
        ) : result.status === 'low_remaining' ? (
          <div className={styles.emptyBox}>
            <Sparkles size={18} aria-hidden="true" />
            <div>
              <strong>Meta diária praticamente completa</strong>
              <p>
                Seu saldo restante está muito baixo (até 50 kcal). Caso sinta fome leve, priorize
                água ou chás sem açúcar.
              </p>
            </div>
          </div>
        ) : result.status === 'insufficient_history' ? (
          <div className={styles.emptyBox}>
            <Sparkles size={18} aria-hidden="true" />
            <div>
              <strong>Histórico ainda pequeno</strong>
              <p>
                Registre ou favorite pelo menos 3 alimentos nos últimos 30 dias para liberarmos
                sugestões personalizadas com base na sua rotina.
              </p>
            </div>
          </div>
        ) : (
          <div className={styles.suggestionsList}>
            {result.suggestions.map((suggestion) => (
              <article key={suggestion.id} className={styles.suggestionCard}>
                <div className={styles.suggestionTop}>
                  <div>
                    <h3 className={styles.suggestionTitle}>{suggestion.title}</h3>
                    <span className={styles.suggestionReason}>{suggestion.reason}</span>
                  </div>
                  <strong className={styles.suggestionKcal}>{suggestion.totalKcal} kcal</strong>
                </div>

                <ul className={styles.itemsList}>
                  {suggestion.items.map((item) => (
                    <li key={`${item.food.source}-${item.food.id}`} className={styles.itemRow}>
                      <span>{item.food.name}</span>
                      <span className={styles.itemPortion}>
                        {item.grams} {item.unit} ({item.kcal} kcal)
                      </span>
                    </li>
                  ))}
                </ul>

                <div className={styles.suggestionFooter}>
                  <span className={styles.suggestionMacros}>
                    P {suggestion.totalProteinG}g · C {suggestion.totalCarbsG}g · G{' '}
                    {suggestion.totalFatG}g
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={applyingId === suggestion.id || !effectiveMealId}
                    onClick={() => void handleAdd(suggestion)}
                  >
                    <Plus size={14} aria-hidden="true" />
                    {applyingId === suggestion.id ? 'Adicionando...' : 'Adicionar'}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
