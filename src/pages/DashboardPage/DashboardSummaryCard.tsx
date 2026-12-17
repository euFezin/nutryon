import { useState, type FormEvent } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NutritionQualityError } from '@/application/NutritionQualityService';
import { Badge, Button, buttonClassName, Input, ProgressBar } from '@/components/ui';
import type { DailyNutritionBalance } from '@/domain/tracker/mealAggregator';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  DailyQualityTotals,
  NutritionQualityGoals,
  ResolvedNutritionQualityGoals,
} from '@/domain/types';
import { CalorieArcGauge } from './CalorieArcGauge';
import styles from './DashboardSummaryCard.module.css';

export interface DashboardSummaryCardProps {
  loading: boolean;
  balance: DailyNutritionBalance;
  burnedKcal: number;
  exerciseBurnedKcal?: number;
  stepsBurnedKcal?: number;
  sessionsCount: number;
  dailyQuality: DailyQualityTotals;
  qualityGoals: ResolvedNutritionQualityGoals;
  showFirstMealSuggestion: boolean;
  savedMealsCount: number;
  onSaveQualityGoals: (goals: NutritionQualityGoals) => Promise<void>;
  onResetQualityGoals: () => Promise<void>;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

function formatMacroCompact(consumed: number, target: number | null): string {
  const consumedStr = Math.round(consumed).toLocaleString('pt-BR');
  if (target === null) {
    return `${consumedStr} g`;
  }
  return `${consumedStr} / ${integerFormatter.format(target)} g`;
}

export function DashboardSummaryCard({
  loading,
  balance,
  burnedKcal,
  exerciseBurnedKcal = burnedKcal,
  stepsBurnedKcal = 0,
  sessionsCount,
  dailyQuality,
  qualityGoals,
  showFirstMealSuggestion,
  savedMealsCount,
  onSaveQualityGoals,
  onResetQualityGoals,
}: DashboardSummaryCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingGoals, setEditingGoals] = useState(false);
  const [fiberInput, setFiberInput] = useState(String(qualityGoals.fiberTargetG));
  const [sodiumInput, setSodiumInput] = useState(String(qualityGoals.sodiumLimitMg));
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [savingGoals, setSavingGoals] = useState(false);

  function handleOpenEditGoals() {
    setFiberInput(String(qualityGoals.fiberTargetG));
    setSodiumInput(String(qualityGoals.sodiumLimitMg));
    setGoalsError(null);
    setEditingGoals((prev) => !prev);
  }

  async function handleSubmitGoals(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoalsError(null);
    setSavingGoals(true);
    try {
      const fiberVal = fiberInput.trim() === '' ? null : Number(fiberInput.replace(',', '.'));
      const sodiumVal = sodiumInput.trim() === '' ? null : Number(sodiumInput.replace(',', '.'));
      await onSaveQualityGoals({ fiberTargetG: fiberVal, sodiumLimitMg: sodiumVal });
      setEditingGoals(false);
    } catch (err) {
      setGoalsError(
        err instanceof NutritionQualityError || err instanceof Error
          ? err.message
          : 'Não foi possível salvar as referências.',
      );
    } finally {
      setSavingGoals(false);
    }
  }

  async function handleReset() {
    setGoalsError(null);
    setSavingGoals(true);
    try {
      await onResetQualityGoals();
      setEditingGoals(false);
    } finally {
      setSavingGoals(false);
    }
  }

  const burnedLabel = integerFormatter.format(Math.round(burnedKcal));
  const eatenLabel = integerFormatter.format(Math.round(balance.consumed.kcal));

  return (
    <section aria-label="Resumo nutricional" className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Resumo</h2>
        <button
          type="button"
          className={styles.detailsTrigger}
          aria-expanded={detailsOpen}
          aria-controls="dashboard-quality-details"
          onClick={() => setDetailsOpen((open) => !open)}
        >
          {dailyQuality.exceededSodiumLimit && (
            <span className={styles.warningDot} aria-hidden="true" title="Sódio acima da referência" />
          )}
          <span>Detalhes</span>
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={`${styles.chevron} ${detailsOpen ? styles.chevronOpen : ''}`}
          />
        </button>
      </div>

      <div className={styles.card}>
        {loading ? (
          <p className={styles.loadingText}>Carregando resumo do dia...</p>
        ) : (
          <>
            <div className={styles.heroRow}>
              <div className={styles.sideStat}>
                <strong className={styles.sideValue}>{eatenLabel}</strong>
                <span className={styles.sideLabel}>Consumidas</span>
              </div>

              <CalorieArcGauge
                consumedKcal={balance.consumed.kcal}
                targetKcal={balance.target?.targetCalories ?? null}
                remainingKcal={balance.remaining?.kcal ?? null}
                exceeded={balance.exceededCalories}
              />

              <Link
                to="/exercicios"
                className={styles.sideStatLink}
                title={
                  stepsBurnedKcal > 0
                    ? `Estimativa informativa: ~${integerFormatter.format(Math.round(exerciseBurnedKcal))} kcal de exercícios + ~${integerFormatter.format(Math.round(stepsBurnedKcal))} kcal de passos — não altera sua meta alimentar.`
                    : 'Estimativa informativa dos exercícios registrados — não altera sua meta alimentar.'
                }
                aria-label={`Calorias gastas (informativo): ${burnedLabel} kcal${
                  sessionsCount > 0 ? ` em ${sessionsCount} ${sessionsCount === 1 ? 'sessão' : 'sessões'}` : ''
                }${stepsBurnedKcal > 0 ? ` incluindo ~${integerFormatter.format(Math.round(stepsBurnedKcal))} kcal de passos` : ''}. Abrir página de Exercícios.`}
              >
                <strong className={styles.sideValue}>{burnedLabel}</strong>
                <span className={styles.sideLabel}>Gastas</span>
              </Link>
            </div>

            <div className={styles.macrosRow} aria-label="Macronutrientes do dia">
              <div className={styles.macroCol}>
                <span className={styles.macroName}>Proteínas</span>
                <ProgressBar
                  value={balance.consumed.proteinG}
                  max={balance.target?.proteinG ?? 100}
                  inactive={!balance.target}
                  tone="protein"
                  label="Proteínas consumidas"
                />
                <span className={styles.macroValue}>
                  {formatMacroCompact(balance.consumed.proteinG, balance.target?.proteinG ?? null)}
                </span>
              </div>

              <div className={styles.macroCol}>
                <span className={styles.macroName}>Carboidratos</span>
                <ProgressBar
                  value={balance.consumed.carbsG}
                  max={balance.target?.carbsG ?? 100}
                  inactive={!balance.target}
                  tone="carbs"
                  label="Carboidratos consumidos"
                />
                <span className={styles.macroValue}>
                  {formatMacroCompact(balance.consumed.carbsG, balance.target?.carbsG ?? null)}
                </span>
              </div>

              <div className={styles.macroCol}>
                <span className={styles.macroName}>Gorduras</span>
                <ProgressBar
                  value={balance.consumed.fatG}
                  max={balance.target?.fatG ?? 100}
                  inactive={!balance.target}
                  tone="fat"
                  label="Gorduras consumidas"
                />
                <span className={styles.macroValue}>
                  {formatMacroCompact(balance.consumed.fatG, balance.target?.fatG ?? null)}
                </span>
              </div>
            </div>

            {!balance.target && (
              <div className={styles.inlineNotice}>
                <span>Sem meta calórica ativa.</span>
                <Link to="/calculadora" className={styles.inlineActionLink}>
                  Ativar meta
                </Link>
              </div>
            )}

            {showFirstMealSuggestion && (
              <div className={styles.nextStepRow}>
                <span>Próximo passo sugerido: registre sua primeira refeição de hoje.</span>
                {savedMealsCount > 0 && (
                  <div className={styles.nextStepActions}>
                    <Link
                      to="/rastreador?tab=templates"
                      className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                    >
                      Usar refeição salva
                    </Link>
                  </div>
                )}
              </div>
            )}

            {detailsOpen && (
              <div id="dashboard-quality-details" className={styles.detailsDrawer}>
                <div className={styles.detailsHeader}>
                  <span className={styles.detailsTitle}>Qualidade nutricional</span>
                  {dailyQuality.exceededSodiumLimit && (
                    <Badge variant="warning">Sódio acima da ref.</Badge>
                  )}
                </div>

                <div className={styles.qualityGrid}>
                  <div className={styles.qualityItem}>
                    <div className={styles.qualityTop}>
                      <span className={styles.qualityName}>Fibras</span>
                      <strong className={styles.qualityValue}>
                        {dailyQuality.itemsWithFiber > 0
                          ? dailyQuality.fiberG.toLocaleString('pt-BR', {
                              maximumFractionDigits: 1,
                            })
                          : '—'}{' '}
                        / {integerFormatter.format(qualityGoals.fiberTargetG)} g
                      </strong>
                    </div>
                    <ProgressBar
                      value={dailyQuality.fiberG}
                      max={qualityGoals.fiberTargetG}
                      inactive={dailyQuality.itemsWithFiber === 0}
                      tone="brand"
                      label="Fibras frente à referência informativa"
                    />
                  </div>

                  <div className={styles.qualityItem}>
                    <div className={styles.qualityTop}>
                      <span className={styles.qualityName}>Sódio</span>
                      <strong
                        className={`${styles.qualityValue} ${
                          dailyQuality.exceededSodiumLimit ? styles.qualityExceeded : ''
                        }`}
                      >
                        {dailyQuality.itemsWithSodium > 0
                          ? dailyQuality.sodiumMg.toLocaleString('pt-BR', {
                              maximumFractionDigits: 1,
                            })
                          : '—'}{' '}
                        / {integerFormatter.format(qualityGoals.sodiumLimitMg)} mg
                      </strong>
                    </div>
                    <ProgressBar
                      value={dailyQuality.sodiumMg}
                      max={qualityGoals.sodiumLimitMg}
                      inactive={dailyQuality.itemsWithSodium === 0}
                      tone={dailyQuality.exceededSodiumLimit ? 'danger' : 'carbs'}
                      label="Sódio frente ao limite referencial"
                    />
                  </div>

                  {dailyQuality.itemsWithSugar > 0 && (
                    <div className={styles.qualityItem}>
                      <div className={styles.qualityTop}>
                        <span className={styles.qualityName}>Açúcares totais</span>
                        <strong className={styles.qualityValue}>
                          {formatNutrientValue(dailyQuality.sugarG, 'g')}
                        </strong>
                      </div>
                      <span className={styles.qualityNote}>
                        {dailyQuality.itemsWithSugar}{' '}
                        {dailyQuality.itemsWithSugar === 1 ? 'alimento' : 'alimentos'} com rótulo
                      </span>
                    </div>
                  )}
                </div>

                <div className={styles.detailsFooter}>
                  <span className={styles.qualityNote}>
                    {dailyQuality.totalItems === 0
                      ? 'Gastas é uma estimativa informativa de exercícios e não altera sua meta alimentar.'
                      : dailyQuality.itemsWithFiber < dailyQuality.totalItems ||
                          dailyQuality.itemsWithSodium < dailyQuality.totalItems
                        ? `Fibras em ${dailyQuality.itemsWithFiber}/${dailyQuality.totalItems} e sódio em ${dailyQuality.itemsWithSodium}/${dailyQuality.totalItems} itens · Gastas não soma à meta.`
                        : `Baseado nos ${dailyQuality.totalItems} ${
                            dailyQuality.totalItems === 1 ? 'item' : 'itens'
                          } do dia · Gastas não soma à meta.`}
                  </span>
                  <Button type="button" size="sm" variant="ghost" onClick={handleOpenEditGoals}>
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    Referências
                  </Button>
                </div>

                {editingGoals && (
                  <form className={styles.goalsForm} onSubmit={handleSubmitGoals} noValidate>
                    {goalsError && (
                      <div className={styles.goalsError} role="alert">
                        {goalsError}
                      </div>
                    )}
                    <div className={styles.goalsInputs}>
                      <Input
                        label="Fibras (ref.)"
                        type="number"
                        min={5}
                        max={100}
                        step="1"
                        unit="g/dia"
                        value={fiberInput}
                        onChange={(e) => setFiberInput(e.target.value)}
                      />
                      <Input
                        label="Sódio (limite ref.)"
                        type="number"
                        min={500}
                        max={6000}
                        step="50"
                        unit="mg/dia"
                        value={sodiumInput}
                        onChange={(e) => setSodiumInput(e.target.value)}
                      />
                    </div>
                    <div className={styles.goalsActions}>
                      <Button type="submit" size="sm" disabled={savingGoals}>
                        {savingGoals ? 'Salvando...' : 'Salvar'}
                      </Button>
                      {(qualityGoals.isFiberCustom || qualityGoals.isSodiumCustom) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={savingGoals}
                          onClick={() => void handleReset()}
                        >
                          Padrão
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingGoals(false);
                          setGoalsError(null);
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
