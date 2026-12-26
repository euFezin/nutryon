import { useRef, useState } from 'react';
import {
  Apple,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { YesterdayMealEquivalent } from '@/application/CalorieTrackerService';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Button, buttonClassName } from '@/components/ui';
import { suggestHouseholdMeasures } from '@/domain/food/householdMeasures';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  calculateMealTotals,
  type DailyNutritionBalance,
} from '@/domain/tracker/mealAggregator';
import { orderMealsForDashboard } from '@/domain/tracker/mealTargetDistribution';
import type {
  DailyMealLog,
  ISODateString,
  MealSection,
  NutritionWeeklyScore,
  PhysicalProfile,
  SimplifiedFocusMacro,
} from '@/domain/types';
import styles from './SimplifiedTrackerView.module.css';

export interface SimplifiedTrackerViewProps {
  selectedDate: ISODateString;
  today: ISODateString;
  onSelectDate: (nextDate: ISODateString) => void;
  dailyLog: DailyMealLog | null;
  loading: boolean;
  profile: PhysicalProfile | null;
  hasActivePlan: boolean;
  balance: DailyNutritionBalance;
  focusMacro: SimplifiedFocusMacro;
  onChangeFocusMacro: (macro: SimplifiedFocusMacro) => Promise<void>;
  onAddFoodToMeal: (meal: MealSection) => void;
  onEditItemGrams: (mealId: string, itemId: string, grams: number) => Promise<void>;
  onRemoveItem: (mealId: string, itemId: string) => Promise<void>;
  yesterdayEquivalents?: Record<string, YesterdayMealEquivalent>;
  onRepeatYesterday?: (meal: MealSection) => Promise<void>;
  onOpenSuggestions?: () => void;
  nutritionScore?: NutritionWeeklyScore | null;
  nutritionScoreLoading?: boolean;
  error: string | null;
  notice: string | null;
}

const MACRO_OPTIONS: ReadonlyArray<{ key: SimplifiedFocusMacro; label: string }> = [
  { key: 'protein', label: 'Proteína' },
  { key: 'carbs', label: 'Carboidratos' },
  { key: 'fat', label: 'Gorduras' },
];

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

function formatDayLabel(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
    .format(new Date(year, month - 1, day))
    .replace(/\.$/, '');
}

function formatFullPtBrDate(isoDate: ISODateString): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(year, month - 1, day));
}

function renderMealIcon(slot: MealSection['slot']) {
  if (slot === 'breakfast') return <Coffee size={17} aria-hidden="true" />;
  if (slot === 'dinner') return <Moon size={17} aria-hidden="true" />;
  if (slot === 'snack') return <Apple size={17} aria-hidden="true" />;
  return <Utensils size={17} aria-hidden="true" />;
}

function getMealIconClass(slot: MealSection['slot']): string {
  if (slot === 'breakfast') return styles.mealIconWarm;
  if (slot === 'lunch') return styles.mealIconGreen;
  if (slot === 'dinner') return styles.mealIconIndigo;
  return styles.mealIconCyan;
}

export function SimplifiedTrackerView({
  selectedDate,
  today,
  onSelectDate,
  dailyLog,
  loading,
  profile,
  hasActivePlan,
  balance,
  focusMacro,
  onChangeFocusMacro,
  onAddFoodToMeal,
  onEditItemGrams,
  onRemoveItem,
  yesterdayEquivalents,
  onRepeatYesterday,
  onOpenSuggestions,
  error,
  notice,
}: SimplifiedTrackerViewProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [macroPickerOpen, setMacroPickerOpen] = useState(false);
  const [editing, setEditing] = useState<{
    mealId: string;
    itemId: string;
    grams: string;
    portionMode: 'household' | 'manual';
    measureId: string | null;
    multiplier: number;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const isToday = selectedDate === today;
  const dayLabel = formatDayLabel(selectedDate, today);
  const fullDateLabel = formatFullPtBrDate(selectedDate);

  const targetCalories = balance.target?.targetCalories ?? null;
  const kcalPct =
    targetCalories && targetCalories > 0
      ? Math.min(100, Math.round((balance.consumed.kcal / targetCalories) * 100))
      : 0;

  const macroMeta = (() => {
    if (focusMacro === 'carbs') {
      return {
        label: 'Carboidratos',
        consumed: balance.consumed.carbsG,
        target: balance.target?.carbsG ?? null,
        fillClass: styles.macroFillCarbs,
      };
    }
    if (focusMacro === 'fat') {
      return {
        label: 'Gorduras',
        consumed: balance.consumed.fatG,
        target: balance.target?.fatG ?? null,
        fillClass: styles.macroFillFat,
      };
    }
    return {
      label: 'Proteína',
      consumed: balance.consumed.proteinG,
      target: balance.target?.proteinG ?? null,
      fillClass: styles.macroFillProtein,
    };
  })();

  const macroPercent =
    macroMeta.target && macroMeta.target > 0
      ? Math.round((macroMeta.consumed / macroMeta.target) * 100)
      : 0;
  const macroWidthPct = Math.max(0, Math.min(100, macroPercent));

  async function handleConfirmEdit() {
    if (!editing) return;
    const parsed = Number(editing.grams.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setSavingEdit(true);
    try {
      await onEditItemGrams(editing.mealId, editing.itemId, parsed);
      setEditing(null);
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Refeições" streakRefreshKey={dailyLog?.updatedAt} />

        <div className={styles.dateRow}>
          <button
            type="button"
            className={styles.dateNavBtn}
            aria-label="Dia anterior"
            onClick={() => onSelectDate(shiftISODate(selectedDate, -1))}
          >
            <ChevronLeft size={19} aria-hidden="true" />
          </button>

          <div className={styles.dateTitleWrap}>
            <span className={styles.dateLabel} title={fullDateLabel}>
              {dayLabel}
            </span>
            <button
              type="button"
              className={styles.calendarTrigger}
              aria-label={`Selecionar data (${fullDateLabel})`}
              onClick={() => {
                const input = dateInputRef.current;
                if (!input) return;
                if (typeof input.showPicker === 'function') {
                  input.showPicker();
                } else {
                  input.focus();
                  input.click();
                }
              }}
            >
              <Calendar size={16} aria-hidden="true" />
            </button>
            <input
              ref={dateInputRef}
              type="date"
              className={styles.hiddenDateInput}
              aria-label="Data selecionada"
              max={today}
              value={selectedDate}
              onChange={(e) => {
                if (isValidISODate(e.target.value) && e.target.value <= today) {
                  onSelectDate(e.target.value);
                }
              }}
            />
          </div>

          <button
            type="button"
            className={styles.dateNavBtn}
            aria-label="Próximo dia"
            disabled={isToday}
            onClick={() => {
              const next = shiftISODate(selectedDate, 1);
              onSelectDate(next > today ? today : next);
            }}
          >
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {notice && (
          <div className={styles.alertSuccess} role="status">
            {notice}
          </div>
        )}

        <section className={styles.summaryCard} aria-label="Resumo do Dia">
          <span className={styles.summaryEyebrow}>Resumo do Dia</span>

          <div className={styles.kcalLine}>
            <strong className={styles.kcalMain}>
              {integerFormatter.format(Math.round(balance.consumed.kcal))}
              {targetCalories !== null
                ? ` / ${integerFormatter.format(Math.round(targetCalories))}`
                : ''}
            </strong>
            <span className={styles.kcalUnit}>kcal</span>
          </div>

          <div className={styles.track} aria-hidden="true">
            <div
              className={`${styles.kcalFill} ${
                balance.exceededCalories ? styles.kcalFillExceeded : ''
              }`}
              style={{ width: `${kcalPct}%` }}
            />
          </div>

          <div className={styles.macroBlock}>
            <div className={styles.macroHeaderRow}>
              <button
                type="button"
                className={styles.macroSwitchTrigger}
                aria-expanded={macroPickerOpen}
                aria-label={`Macro em destaque: ${macroMeta.label}. Toque para trocar`}
                onClick={() => setMacroPickerOpen((open) => !open)}
              >
                <strong className={styles.macroLabel}>{macroMeta.label}:</strong>{' '}
                <strong className={styles.macroConsumed}>
                  {Math.round(macroMeta.consumed)}g
                </strong>
                {macroMeta.target !== null && (
                  <span className={styles.macroTarget}>
                    {' '}
                    / {integerFormatter.format(Math.round(macroMeta.target))}g
                  </span>
                )}
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={`${styles.macroChevron} ${
                    macroPickerOpen ? styles.macroChevronOpen : ''
                  }`}
                />
              </button>
              <span className={styles.macroPct}>
                {macroMeta.target !== null ? `${macroPercent}%` : '—'}
              </span>
            </div>

            <div className={styles.track} aria-hidden="true">
              <div
                className={`${styles.macroFill} ${macroMeta.fillClass}`}
                style={{ width: `${macroWidthPct}%` }}
              />
            </div>

            <span className={styles.macroHint}>Toque acima para alternar macro</span>

            {macroPickerOpen && (
              <div
                className={styles.macroSelectorRow}
                role="radiogroup"
                aria-label="Escolher macro em destaque"
              >
                {MACRO_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={focusMacro === opt.key}
                    className={`${styles.macroSelectorPill} ${
                      focusMacro === opt.key ? styles.macroSelectorPillActive : ''
                    }`}
                    onClick={() => {
                      void onChangeFocusMacro(opt.key);
                      setMacroPickerOpen(false);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!loading && !hasActivePlan && (
            <div className={styles.noPlanRow}>
              <span>Meta diária ainda não configurada.</span>
              <Link
                to={profile ? '/calculadora#recomendacoes' : '/calculadora'}
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                Configurar meta
              </Link>
            </div>
          )}

          {!loading && hasActivePlan && onOpenSuggestions && (
            <button
              type="button"
              className={styles.suggestionsBtn}
              onClick={onOpenSuggestions}
            >
              <Sparkles size={16} aria-hidden="true" />
              <span>O que posso comer agora?</span>
            </button>
          )}
        </section>

        <section className={styles.mealsSection} aria-labelledby="simplified-meals-heading">
          <div className={styles.mealsSectionHeader}>
            <h2 id="simplified-meals-heading" className={styles.sectionTitle}>
              {isToday ? 'Refeições de Hoje' : `Refeições · ${dayLabel}`}
            </h2>
            {dailyLog &&
              yesterdayEquivalents &&
              onRepeatYesterday &&
              dailyLog.meals.some((m) => m.items.length === 0 && Boolean(yesterdayEquivalents[m.id])) && (
                <button
                  type="button"
                  className={styles.repeatAllYesterdayPill}
                  onClick={() => {
                    const pendingMeals = dailyLog.meals.filter(
                      (m) => m.items.length === 0 && Boolean(yesterdayEquivalents[m.id]),
                    );
                    void (async () => {
                      for (const m of pendingMeals) {
                        await onRepeatYesterday(m);
                      }
                    })();
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Repetir ontem</span>
                </button>
              )}
          </div>

          {loading || !dailyLog ? (
            <div className={styles.mealCard}>
              <p className={styles.emptyMealText}>Carregando refeições...</p>
            </div>
          ) : (
            <div className={styles.mealsList}>
              {orderMealsForDashboard(dailyLog.meals).map((meal) => {
                const totals = calculateMealTotals(meal);
                const isEmpty = meal.items.length === 0;
                const yesterdayEq = yesterdayEquivalents?.[meal.id];

                return (
                  <article key={meal.id} className={styles.mealCard}>
                    <div className={styles.mealHeader}>
                      <div className={styles.mealTitleGroup}>
                        <span className={`${styles.mealIcon} ${getMealIconClass(meal.slot)}`}>
                          {renderMealIcon(meal.slot)}
                        </span>
                        <h3 className={styles.mealName}>{meal.name}</h3>
                      </div>
                      <strong className={styles.mealKcal}>
                        {integerFormatter.format(Math.round(totals.kcal))} kcal
                      </strong>
                    </div>

                    {isEmpty ? (
                      <p className={styles.emptyMealText}>Nenhum item adicionado ainda</p>
                    ) : (
                      <ul className={styles.itemsList}>
                        {meal.items.map((item) => {
                          const display = formatFoodDisplay({
                            name: item.foodName,
                            source: item.foodSource ?? 'taco',
                          });
                          const unit = resolveFoodUnit({
                            name: item.foodName,
                            source: item.foodSource,
                            unit: item.unit,
                          });
                          const portionLabel = `${item.grams} ${unit}`;
                          const isEditing =
                            editing?.mealId === meal.id && editing?.itemId === item.id;
                          const inlineMeasures = isEditing
                            ? suggestHouseholdMeasures({
                                name: item.foodName,
                                source: item.foodSource ?? 'taco',
                                unit,
                              })
                            : [];
                          const activeMeasure = isEditing
                            ? (inlineMeasures.find((m) => m.id === editing.measureId) ?? null)
                            : null;
                          const showHouseholdControls =
                            isEditing &&
                            editing !== null &&
                            inlineMeasures.length > 0 &&
                            editing.portionMode === 'household';

                          return (
                            <li key={item.id} className={styles.itemRow}>
                              <div className={styles.itemMainLine}>
                                <span className={styles.itemText}>
                                  <span className={styles.itemBullet} aria-hidden="true">
                                    •
                                  </span>{' '}
                                  <strong className={styles.itemName}>{display.primaryName}</strong>{' '}
                                  <span className={styles.itemPortion}>· {portionLabel}</span>
                                </span>

                                <div className={styles.itemActions}>
                                  <button
                                    type="button"
                                    className={styles.iconActionBtn}
                                    aria-label={`Editar gramas de ${display.primaryName}`}
                                    onClick={() => {
                                      if (isEditing) {
                                        setEditing(null);
                                        return;
                                      }
                                      const initialMeasures = suggestHouseholdMeasures({
                                        name: item.foodName,
                                        source: item.foodSource ?? 'taco',
                                        unit,
                                      });
                                      const matched =
                                        initialMeasures.find((m) => m.amount === item.grams) ??
                                        null;
                                      setEditing({
                                        mealId: meal.id,
                                        itemId: item.id,
                                        grams: String(item.grams),
                                        portionMode:
                                          initialMeasures.length > 0 ? 'household' : 'manual',
                                        measureId: matched?.id ?? null,
                                        multiplier: 1,
                                      });
                                    }}
                                  >
                                    <Pencil size={15} aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.iconActionBtnDanger}
                                    aria-label={`Remover ${display.primaryName}`}
                                    onClick={() => void onRemoveItem(meal.id, item.id)}
                                  >
                                    <Trash2 size={15} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              {isEditing && editing && (
                                <div className={styles.inlineEditor}>
                                  {inlineMeasures.length > 0 && (
                                    <div className={styles.inlineModeToggleRow}>
                                      <div
                                        className={styles.inlineModeSwitch}
                                        role="group"
                                        aria-label={`Modo de porção para ${display.primaryName}`}
                                      >
                                        <button
                                          type="button"
                                          aria-pressed={editing.portionMode === 'household'}
                                          className={`${styles.inlineModeBtn} ${
                                            editing.portionMode === 'household'
                                              ? styles.inlineModeBtnActive
                                              : ''
                                          }`}
                                          onClick={() => {
                                            const targetMeasure =
                                              activeMeasure ?? inlineMeasures[0];
                                            setEditing({
                                              ...editing,
                                              portionMode: 'household',
                                              measureId: targetMeasure?.id ?? null,
                                              multiplier: 1,
                                              grams: targetMeasure
                                                ? String(targetMeasure.amount)
                                                : editing.grams,
                                            });
                                          }}
                                        >
                                          <Scale size={13} aria-hidden="true" />
                                          <span>Porção caseira</span>
                                        </button>
                                        <button
                                          type="button"
                                          aria-pressed={editing.portionMode === 'manual'}
                                          className={`${styles.inlineModeBtn} ${
                                            editing.portionMode === 'manual'
                                              ? styles.inlineModeBtnActive
                                              : ''
                                          }`}
                                          onClick={() =>
                                            setEditing({
                                              ...editing,
                                              portionMode: 'manual',
                                            })
                                          }
                                        >
                                          <span>{unit}</span>
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {showHouseholdControls && (
                                    <>
                                      <div className={styles.inlineMeasureChips}>
                                        {inlineMeasures.map((m) => (
                                          <button
                                            key={m.id}
                                            type="button"
                                            className={`${styles.inlineChip} ${
                                              editing.measureId === m.id
                                                ? styles.inlineChipActive
                                                : ''
                                            }`}
                                            onClick={() =>
                                              setEditing({
                                                ...editing,
                                                portionMode: 'household',
                                                grams: String(m.amount),
                                                measureId: m.id,
                                                multiplier: 1,
                                              })
                                            }
                                          >
                                            <span className={styles.inlineChipLabel}>{m.label}</span>
                                            <span className={styles.inlineChipAmt}>
                                              {m.amount} {m.unit}
                                            </span>
                                          </button>
                                        ))}
                                      </div>

                                      {activeMeasure && (
                                        <div className={styles.inlineStepperRow}>
                                          <span className={styles.inlineStepperLabel}>
                                            Quantidade:
                                          </span>
                                          <div className={styles.inlineStepper}>
                                            <button
                                              type="button"
                                              className={styles.inlineStepBtn}
                                              aria-label="Diminuir porções"
                                              disabled={editing.multiplier <= 0.5}
                                              onClick={() => {
                                                const next = Math.max(
                                                  0.5,
                                                  Math.round(
                                                    (editing.multiplier <= 1
                                                      ? editing.multiplier - 0.5
                                                      : editing.multiplier - 1) * 10,
                                                  ) / 10,
                                                );
                                                setEditing({
                                                  ...editing,
                                                  multiplier: next,
                                                  grams: String(
                                                    Math.max(
                                                      1,
                                                      Math.round(activeMeasure.amount * next),
                                                    ),
                                                  ),
                                                });
                                              }}
                                            >
                                              −
                                            </button>
                                            <span className={styles.inlineStepValue}>
                                              {editing.multiplier}×
                                            </span>
                                            <button
                                              type="button"
                                              className={styles.inlineStepBtn}
                                              aria-label="Aumentar porções"
                                              disabled={editing.multiplier >= 20}
                                              onClick={() => {
                                                const next = Math.min(
                                                  20,
                                                  Math.round(
                                                    (editing.multiplier < 1
                                                      ? editing.multiplier + 0.5
                                                      : editing.multiplier + 1) * 10,
                                                  ) / 10,
                                                );
                                                setEditing({
                                                  ...editing,
                                                  multiplier: next,
                                                  grams: String(
                                                    Math.max(
                                                      1,
                                                      Math.round(activeMeasure.amount * next),
                                                    ),
                                                  ),
                                                });
                                              }}
                                            >
                                              +
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </>
                                  )}

                                  <div className={styles.inlineEditControls}>
                                    {showHouseholdControls ? (
                                      <span className={styles.inlineEstimateText}>
                                        Total: <strong>{editing.grams} {unit}</strong>
                                      </span>
                                    ) : (
                                      <div className={styles.inlineInputBox}>
                                        <input
                                          type="number"
                                          min={1}
                                          max={5000}
                                          step="1"
                                          aria-label={`Nova gramagem para ${display.primaryName}`}
                                          className={styles.inlineGramsInput}
                                          value={editing.grams}
                                          onChange={(e) =>
                                            setEditing({
                                              ...editing,
                                              grams: e.target.value,
                                              measureId: null,
                                              multiplier: 1,
                                            })
                                          }
                                        />
                                        <span className={styles.inlineUnitLabel}>{unit}</span>
                                      </div>
                                    )}
                                    <div className={styles.inlineEditActions}>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setEditing(null)}
                                      >
                                        Cancelar
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        disabled={savingEdit}
                                        onClick={() => void handleConfirmEdit()}
                                      >
                                        Salvar
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {isEmpty && yesterdayEq && onRepeatYesterday && (
                      <button
                        type="button"
                        className={styles.repeatYesterdayBtn}
                        aria-label={`Repetir ontem em ${meal.name}`}
                        onClick={() => void onRepeatYesterday(meal)}
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        <span>
                          Repetir ontem ({yesterdayEq.itemCount}{' '}
                          {yesterdayEq.itemCount === 1 ? 'item' : 'itens'} ·{' '}
                          {Math.round(yesterdayEq.kcal)} kcal)
                        </span>
                      </button>
                    )}

                    <div className={styles.mealActionsRow}>
                      {!isEmpty && yesterdayEq && onRepeatYesterday && (
                        <button
                          type="button"
                          className={styles.repeatInlineBtn}
                          aria-label={`Repetir ontem em ${meal.name}`}
                          onClick={() => void onRepeatYesterday(meal)}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          <span>Ontem</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className={`${styles.addFoodBtn} ${
                          isEmpty ? styles.addFoodBtnEmpty : styles.addFoodBtnFilled
                        }`}
                        aria-label={`Adicionar alimento em ${meal.name}`}
                        onClick={() => onAddFoodToMeal(meal)}
                      >
                        {isEmpty ? (
                          <Utensils size={17} aria-hidden="true" />
                        ) : (
                          <Plus size={18} aria-hidden="true" />
                        )}
                        <span>Adicionar alimento</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
