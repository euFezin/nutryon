import {
  Apple,
  ChevronRight,
  Coffee,
  Plus,
  Soup,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import { calculateMealTotals } from '@/domain/tracker/mealAggregator';
import {
  estimateMealCalorieTargets,
  orderMealsForDashboard,
} from '@/domain/tracker/mealTargetDistribution';
import type { ISODateString, MealSection } from '@/domain/types';
import styles from './DashboardNutritionSection.module.css';

export interface DashboardNutritionSectionProps {
  loading: boolean;
  selectedDate: ISODateString;
  meals: readonly MealSection[];
  targetCalories: number | null;
  onAddFood: (meal: MealSection) => void;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const RING_RADIUS = 21;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function MealSlotIcon({ slot }: { slot: MealSection['slot'] }) {
  if (slot === 'breakfast') return <Coffee size={20} aria-hidden="true" />;
  if (slot === 'lunch') return <Utensils size={20} aria-hidden="true" />;
  if (slot === 'dinner') return <UtensilsCrossed size={20} aria-hidden="true" />;
  if (slot === 'snack') return <Apple size={20} aria-hidden="true" />;
  return <Soup size={20} aria-hidden="true" />;
}

export function DashboardNutritionSection({
  loading,
  selectedDate,
  meals,
  targetCalories,
  onAddFood,
}: DashboardNutritionSectionProps) {
  const orderedMeals = orderMealsForDashboard(meals);
  const targetsByMealId = estimateMealCalorieTargets(targetCalories, orderedMeals);
  const trackerUrl = `/rastreador?date=${encodeURIComponent(selectedDate)}`;

  return (
    <section aria-label="Nutrição" className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Nutrição</h2>
        <Link
          to={trackerUrl}
          className={styles.headerLink}
          aria-label="Abrir diário completo em Refeições"
        >
          Ver tudo
        </Link>
      </div>

      <div className={styles.card}>
        {loading ? (
          <p className={styles.loadingText}>Carregando refeições...</p>
        ) : orderedMeals.length === 0 ? (
          <p className={styles.loadingText}>Nenhuma refeição configurada para esta data.</p>
        ) : (
          <div className={styles.mealList}>
            {orderedMeals.map((meal) => {
              const totals = calculateMealTotals(meal);
              const suggestedTarget = targetsByMealId.get(meal.id) ?? null;
              const consumedRounded = Math.round(totals.kcal);
              const hasItems = meal.items.length > 0;

              const ratio =
                suggestedTarget !== null && suggestedTarget > 0
                  ? Math.max(0, Math.min(1, totals.kcal / suggestedTarget))
                  : hasItems
                    ? 1
                    : 0;
              const exceeded =
                suggestedTarget !== null && suggestedTarget > 0 && totals.kcal > suggestedTarget;
              const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

              const foodPreview = hasItems
                ? meal.items
                    .map((item) => {
                      const primaryName = formatFoodDisplay({
                        name: item.foodName,
                        source: item.foodSource ?? 'taco',
                      }).primaryName;
                      const unit = resolveFoodUnit({
                        name: item.foodName,
                        source: item.foodSource,
                        unit: item.unit,
                      });
                      return `${primaryName} (${item.grams} ${unit})`;
                    })
                    .join(', ')
                : null;

              return (
                <div key={meal.id} className={styles.mealRow}>
                  <Link
                    to={trackerUrl}
                    className={styles.mealLink}
                    aria-label={`${meal.name}: ${
                      suggestedTarget !== null
                        ? `${integerFormatter.format(consumedRounded)} de ${integerFormatter.format(
                            suggestedTarget,
                          )} kcal sugeridas`
                        : `${integerFormatter.format(consumedRounded)} kcal`
                    }. Abrir em Refeições.`}
                  >
                    <div className={styles.ringWrap} aria-hidden="true">
                      <svg className={styles.ringSvg} viewBox="0 0 50 50">
                        <circle cx="25" cy="25" r={RING_RADIUS} className={styles.ringTrack} />
                        {ratio > 0 && (
                          <circle
                            cx="25"
                            cy="25"
                            r={RING_RADIUS}
                            className={`${styles.ringProgress} ${
                              exceeded ? styles.ringExceeded : ''
                            }`}
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 25 25)"
                          />
                        )}
                      </svg>
                      <span
                        className={`${styles.ringIcon} ${hasItems ? styles.ringIconActive : ''}`}
                      >
                        <MealSlotIcon slot={meal.slot} />
                      </span>
                    </div>

                    <div className={styles.mealInfo}>
                      <div className={styles.mealNameRow}>
                        <strong className={styles.mealName}>{meal.name}</strong>
                        <ChevronRight size={14} className={styles.mealArrow} aria-hidden="true" />
                      </div>
                      <span className={styles.mealKcal}>
                        {suggestedTarget !== null
                          ? `${integerFormatter.format(consumedRounded)} / ${integerFormatter.format(
                              suggestedTarget,
                            )} kcal`
                          : `${integerFormatter.format(consumedRounded)} kcal`}
                      </span>
                      <span
                        className={`${styles.mealPreview} ${
                          !foodPreview ? styles.mealPreviewEmpty : ''
                        }`}
                      >
                        {foodPreview ?? 'Nenhum item'}
                      </span>
                    </div>
                  </Link>

                  <button
                    type="button"
                    className={styles.addBtn}
                    aria-label={`Adicionar alimento em ${meal.name}`}
                    title={`Adicionar alimento em ${meal.name}`}
                    onClick={() => onAddFood(meal)}
                  >
                    <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
