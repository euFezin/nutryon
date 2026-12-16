import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Copy } from 'lucide-react';
import {
  CalorieTrackerError,
  CalorieTrackerService,
  type CopyableMealDay,
} from '@/application/CalorieTrackerService';
import { Badge, Button, Modal, Select } from '@/components/ui';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import { calculateMealTotals } from '@/domain/tracker/mealAggregator';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type { ISODateString, MealSection } from '@/domain/types';
import styles from './CopyMealModal.module.css';

export interface CopyMealModalProps {
  userId: string;
  targetDate: ISODateString;
  targetMeal: MealSection;
  trackerService: CalorieTrackerService;
  onConfirm: (sourceDate: ISODateString, sourceMealId: string) => Promise<void>;
  onClose: () => void;
}

function formatShortDate(dateStr: ISODateString): string {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}`;
}

function formatDateOptionLabel(day: CopyableMealDay): string {
  const [y, m, d] = day.date.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
    .format(dateObj)
    .replace(/\.$/, '');
  const short = formatShortDate(day.date);
  return day.isYesterday ? `Ontem (${short}) · ${weekday}` : `${short}/${y} · ${weekday}`;
}

export function CopyMealModal({
  userId,
  targetDate,
  targetMeal,
  trackerService,
  onConfirm,
  onClose,
}: CopyMealModalProps) {
  const [days, setDays] = useState<CopyableMealDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<ISODateString>('');
  const [selectedMealId, setSelectedMealId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await trackerService.listCopyableMeals(
          userId,
          targetDate,
          targetMeal.slot,
          targetMeal.name,
          14,
        );
        if (!mounted) return;
        setDays(list);

        if (list.length > 0) {
          // Prioriza ontem (com equivalente), depois o dia mais recente com equivalente, depois o mais recente geral
          const preferredDay =
            list.find((d) => d.isYesterday && d.equivalentMealId) ??
            list.find((d) => d.equivalentMealId) ??
            list[0];
          setSelectedDate(preferredDay.date);
          setSelectedMealId(preferredDay.equivalentMealId ?? preferredDay.meals[0]?.id ?? '');
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof CalorieTrackerError || err instanceof Error
              ? err.message
              : 'Não foi possível carregar as refeições anteriores.',
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [trackerService, userId, targetDate, targetMeal.slot, targetMeal.name]);

  const yesterdayDay = useMemo(
    () => days.find((day) => day.isYesterday && day.equivalentMealId !== null) ?? null,
    [days],
  );

  const activeDay = useMemo(
    () => days.find((day) => day.date === selectedDate) ?? days[0] ?? null,
    [days, selectedDate],
  );

  const activeMeal = useMemo(() => {
    if (!activeDay) return null;
    return (
      activeDay.meals.find((meal) => meal.id === selectedMealId) ??
      (activeDay.equivalentMealId
        ? activeDay.meals.find((meal) => meal.id === activeDay.equivalentMealId)
        : undefined) ??
      activeDay.meals[0] ??
      null
    );
  }, [activeDay, selectedMealId]);

  const previewTotals = useMemo(
    () => (activeMeal ? calculateMealTotals(activeMeal) : null),
    [activeMeal],
  );

  const dateOptions = useMemo(
    () =>
      days.map((day) => ({
        value: day.date,
        label: formatDateOptionLabel(day),
      })),
    [days],
  );

  const mealOptions = useMemo(() => {
    if (!activeDay) return [];
    return activeDay.meals.map((meal) => ({
      value: meal.id,
      label:
        meal.id === activeDay.equivalentMealId
          ? `${meal.name} (${meal.items.length} ${meal.items.length === 1 ? 'item' : 'itens'} · equivalente)`
          : `${meal.name} (${meal.items.length} ${meal.items.length === 1 ? 'item' : 'itens'})`,
    }));
  }, [activeDay]);

  function handleSelectDate(nextDate: ISODateString) {
    setSelectedDate(nextDate);
    setError(null);
    const nextDay = days.find((d) => d.date === nextDate);
    if (nextDay) {
      setSelectedMealId(nextDay.equivalentMealId ?? nextDay.meals[0]?.id ?? '');
    }
  }

  function handleSelectYesterdayQuick() {
    if (!yesterdayDay || !yesterdayDay.equivalentMealId) return;
    setSelectedDate(yesterdayDay.date);
    setSelectedMealId(yesterdayDay.equivalentMealId);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeDay || !activeMeal) return;
    setError(null);
    setCopying(true);
    try {
      await onConfirm(activeDay.date, activeMeal.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof CalorieTrackerError || err instanceof Error
          ? err.message
          : 'Não foi possível copiar os alimentos desta refeição.',
      );
      setCopying(false);
    }
  }

  const isYesterdaySelected =
    yesterdayDay !== null &&
    activeDay?.date === yesterdayDay.date &&
    activeMeal?.id === yesterdayDay.equivalentMealId;

  return (
    <Modal
      title={`Copiar anterior para ${targetMeal.name}`}
      subtitle="Reutilize alimentos e gramaturas de um dia anterior recente sem redigitar."
      titleId="copy-meal-modal-title"
      closeLabel="Fechar cópia de refeição anterior"
      size="md"
      mobileMode="sheet"
      onClose={onClose}
    >
      {loading ? (
        <div className={styles.emptyPanel}>
          <p className={styles.emptyText}>Buscando refeições de datas anteriores...</p>
        </div>
      ) : days.length === 0 ? (
        <div className={styles.emptyPanel}>
          <p className={styles.emptyText}>
            Você ainda não possui refeições registradas em datas anteriores. Assim que houver
            registros em dias passados, eles aparecerão aqui para cópia rápida.
          </p>
          <div className={styles.footer}>
            <Button variant="secondary" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
      ) : (
        <form className={styles.body} onSubmit={handleSubmit} noValidate>
          {error && (
            <div className={styles.alertError} role="alert">
              {error}
            </div>
          )}

          {yesterdayDay && (
            <div className={styles.quickRow}>
              <button
                type="button"
                className={`${styles.quickChip} ${
                  isYesterdaySelected ? styles.quickChipActive : ''
                }`}
                aria-pressed={isYesterdaySelected}
                onClick={handleSelectYesterdayQuick}
              >
                <CalendarClock size={14} aria-hidden="true" />
                Ontem ({formatShortDate(yesterdayDay.date)}) · {targetMeal.name}
              </button>
            </div>
          )}

          <div className={styles.selectorsGrid}>
            <Select
              label="Data de origem"
              value={activeDay?.date ?? ''}
              onChange={(e) => handleSelectDate(e.target.value)}
              options={dateOptions}
            />
            <Select
              label="Refeição de origem"
              value={activeMeal?.id ?? ''}
              onChange={(e) => {
                setSelectedMealId(e.target.value);
                setError(null);
              }}
              options={mealOptions}
            />
          </div>

          {activeDay && activeMeal && previewTotals && (
            <div className={styles.previewPanel}>
              <div className={styles.previewHeader}>
                <h3 className={styles.previewTitle}>
                  {activeMeal.name} · {formatShortDate(activeDay.date)}
                </h3>
                <Badge variant="neutral">
                  {activeMeal.items.length} {activeMeal.items.length === 1 ? 'item' : 'itens'}
                </Badge>
              </div>

              <ul className={styles.itemsList} aria-label="Prévia dos alimentos a copiar">
                {activeMeal.items.map((item) => {
                  const display = formatFoodDisplay({
                    name: item.foodName,
                    source: item.foodSource ?? 'taco',
                  });
                  const itemUnit = resolveFoodUnit({
                    name: item.foodName,
                    source: item.foodSource,
                    unit: item.unit,
                  });
                  return (
                    <li key={item.id} className={styles.itemRow}>
                      <div className={styles.itemInfo}>
                        <span
                          className={styles.itemName}
                          title={
                            display.originalName !== display.primaryName
                              ? display.originalName
                              : undefined
                          }
                        >
                          {display.primaryName} ({item.grams} {itemUnit})
                        </span>
                        {display.secondaryDetails && (
                          <span className={styles.itemDetails}>{display.secondaryDetails}</span>
                        )}
                      </div>
                      <span className={styles.itemKcal}>
                        {formatNutrientValue(item.kcal, 'kcal')}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className={styles.previewGrid}>
                <div className={styles.previewBox}>
                  <span className={styles.previewLabel}>Calorias</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(previewTotals.kcal, 'kcal')}
                  </strong>
                </div>
                <div className={`${styles.previewBox} ${styles.proteinAccent}`}>
                  <span className={styles.previewLabel}>Proteínas</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(previewTotals.proteinG, 'g')}
                  </strong>
                </div>
                <div className={`${styles.previewBox} ${styles.carbsAccent}`}>
                  <span className={styles.previewLabel}>Carboidratos</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(previewTotals.carbsG, 'g')}
                  </strong>
                </div>
                <div className={`${styles.previewBox} ${styles.fatAccent}`}>
                  <span className={styles.previewLabel}>Gorduras</span>
                  <strong className={styles.previewValue}>
                    {formatNutrientValue(previewTotals.fatG, 'g')}
                  </strong>
                </div>
              </div>

              {targetMeal.items.length > 0 && (
                <p className={styles.appendHint}>
                  Os itens copiados serão adicionados aos {targetMeal.items.length}{' '}
                  {targetMeal.items.length === 1 ? 'alimento já lançado' : 'alimentos já lançados'}{' '}
                  em {targetMeal.name}.
                </p>
              )}
            </div>
          )}

          <div className={styles.footer}>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={copying || !activeDay || !activeMeal}>
              <Copy size={15} aria-hidden="true" />
              {copying ? 'Copiando...' : `Copiar para ${targetMeal.name}`}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
