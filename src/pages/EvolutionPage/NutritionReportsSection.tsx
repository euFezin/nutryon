import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import {
  NutritionReportService,
  type NutritionReportResult,
} from '@/application/NutritionReportService';
import { CalorieHistoryChart } from '@/components/charts/CalorieHistoryChart';
import { Badge, Button, Card, ProgressBar } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import type { DayRecordQuality, ReportPeriod } from '@/domain/reports/nutritionReport';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString } from '@/domain/types';
import styles from './NutritionReportsSection.module.css';

export interface NutritionReportsSectionProps {
  userId: string;
  reportService: NutritionReportService;
}

const PERIOD_OPTIONS: Array<{ value: ReportPeriod; label: string }> = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'all', label: 'Todo o Período' },
];

function formatShortBrDate(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function formatSigned(value: number, unit: string): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit}`;
}

function formatFullBrDate(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function getQualityBadgeInfo(quality: DayRecordQuality): {
  label: string;
  variant: 'brand' | 'warning' | 'neutral';
} {
  if (quality === 'apparently_complete') {
    return { label: 'Dia completo', variant: 'brand' };
  }
  if (quality === 'partial_heuristic') {
    return { label: 'Registro parcial', variant: 'warning' };
  }
  return { label: 'Sem registros', variant: 'neutral' };
}

export function NutritionReportsSection({
  userId,
  reportService,
}: NutritionReportsSectionProps) {
  const { isSimplifiedActive } = useUiPreferences();
  const today = toLocalISODate();
  const [period, setPeriod] = useState<ReportPeriod>('7d');
  const [endDate, setEndDate] = useState<ISODateString>(today);
  const [selectedChartDate, setSelectedChartDate] = useState<ISODateString | null>(null);
  const [includePartial, setIncludePartial] = useState(false);
  const [onlyLoggedDays, setOnlyLoggedDays] = useState(false);
  const [showMethodInfo, setShowMethodInfo] = useState(false);
  const [showQualityPanel, setShowQualityPanel] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [result, setResult] = useState<NutritionReportResult | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await reportService.getReport(userId, {
        period,
        endDate: period === 'all' ? today : endDate,
        includePartialDaysInAverages: includePartial,
      });
      setResult(data);
    } finally {
      setLoading(false);
    }
  }, [reportService, userId, period, endDate, today, includePartial]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const stepDays = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const canGoNext = endDate < today;

  const daysNewestFirst = useMemo(
    () => (result ? [...result.report.days].reverse() : []),
    [result],
  );

  const visibleDays = useMemo(
    () =>
      onlyLoggedDays
        ? daysNewestFirst.filter((day) => day.quality !== 'empty')
        : daysNewestFirst,
    [daysNewestFirst, onlyLoggedDays],
  );

  const inspectedDay = useMemo(() => {
    if (!result || result.report.days.length === 0) return null;
    const defaultDay =
      [...result.report.days].reverse().find((d) => d.quality !== 'empty') ??
      result.report.days[result.report.days.length - 1];
    return result.report.days.find((d) => d.date === selectedChartDate) ?? defaultDay;
  }, [result, selectedChartDate]);

  if (loading || !result) {
    return (
      <Card className={styles.midnightCard}>
        <p className={styles.kpiMeta}>Carregando relatório nutricional...</p>
      </Card>
    );
  }

  const { report, activePlan } = result;
  const avg = report.effectiveAverages;
  const cmp = report.comparison;

  const baseDescription =
    report.effectiveDayCount === 0
      ? 'Nenhum dia elegível na base atual'
      : includePartial
        ? `Base: ${report.effectiveDayCount} ${
            report.effectiveDayCount === 1 ? 'dia com registro' : 'dias com registros'
          } (incluindo parciais)`
        : `Base: ${report.effectiveDayCount} ${
            report.effectiveDayCount === 1 ? 'dia completo' : 'dias completos'
          }`;

  return (
    <div className={styles.section}>
      <Card className={styles.midnightCard}>
        <div className={styles.controlsHeader}>
          <h2 className={styles.sectionTitle}>Minha Nutrição</h2>
          <div className={styles.periodGroup} role="group" aria-label="Janela do relatório">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`${styles.periodBtn} ${
                  period === opt.value ? styles.periodBtnActive : ''
                }`}
                aria-pressed={period === opt.value}
                onClick={() => {
                  setPeriod(opt.value);
                  setOnlyLoggedDays(opt.value !== '7d');
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {report.counts.loggedDays === 0 ? (
          <div className={styles.emptyReportContent}>
            <h3 className={styles.emptyTitle}>Nenhum registro alimentar neste período</h3>
            {!isSimplifiedActive && (
              <p className={styles.emptyReportText}>
                Entre {formatShortBrDate(report.startDate)} e {formatShortBrDate(report.endDate)}{' '}
                ainda não há refeições lançadas. Registre suas refeições para acompanhar suas médias
                e o gráfico diário.
              </p>
            )}
            {period !== 'all' && (
              <div className={styles.dateRangeNav} aria-label="Navegação de período">
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Período anterior"
                  onClick={() => setEndDate((d) => shiftISODate(d, -stepDays))}
                >
                  <ChevronLeft size={16} />
                </Button>
                <span className={styles.dateRangeLabel}>
                  {formatShortBrDate(report.startDate)} — {formatShortBrDate(report.endDate)}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Próximo período"
                  disabled={!canGoNext}
                  onClick={() =>
                    setEndDate((d) => {
                      const next = shiftISODate(d, stepDays);
                      return next > today ? today : next;
                    })
                  }
                >
                  <ChevronRight size={16} />
                </Button>
                {endDate !== today && (
                  <Button size="sm" variant="ghost" onClick={() => setEndDate(today)}>
                    Período atual
                  </Button>
                )}
              </div>
            )}
            <div className={styles.emptyReportActions}>
              <Link to="/rastreador" className={buttonClassName({ size: 'sm' })}>
                Registrar refeições
              </Link>
              {!activePlan && (
                <Link
                  to="/calculadora"
                  className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                >
                  Configurar Perfil e Metas
                </Link>
              )}
            </div>
          </div>
        ) : (
          <CalorieHistoryChart
            days={report.days}
            targetCalories={activePlan?.targetCalories ?? null}
            showReadout={false}
            selectedDate={selectedChartDate}
            onSelectDate={setSelectedChartDate}
          />
        )}
      </Card>

      {report.counts.loggedDays > 0 && (
        <>
          {inspectedDay && (
            <Card compact className={styles.dayInspectorCard} aria-live="polite">
              <div className={styles.dayInspectorHeader}>
                <strong className={styles.dayInspectorDate}>
                  {formatFullBrDate(inspectedDay.date)}
                </strong>
                <span className={styles.dayInspectorStatus}>
                  <span
                    className={`${styles.qualityDot} ${
                      inspectedDay.quality === 'apparently_complete'
                        ? styles.qualityDotBrand
                        : inspectedDay.quality === 'partial_heuristic'
                          ? styles.qualityDotWarning
                          : styles.qualityDotMuted
                    }`}
                    aria-hidden="true"
                  />
                  {getQualityBadgeInfo(inspectedDay.quality).label}
                </span>
              </div>
              {inspectedDay.quality === 'empty' ? (
                <span className={styles.dayInspectorEmpty}>Nenhum registro nesta data</span>
              ) : (
                <div className={styles.dayInspectorStats}>
                  <span className={styles.dayInspectorKcal}>
                    {Math.round(inspectedDay.totals.kcal)} kcal
                    {inspectedDay.caloriePctOfTarget !== null && !isSimplifiedActive
                      ? ` (${inspectedDay.caloriePctOfTarget}% da meta)`
                      : ''}
                  </span>
                  <span className={styles.dayInspectorMacros}>
                    P: <strong>{inspectedDay.totals.proteinG}g</strong> · C:{' '}
                    <strong>{inspectedDay.totals.carbsG}g</strong> · G:{' '}
                    <strong>{inspectedDay.totals.fatG}g</strong>
                  </span>
                </div>
              )}
            </Card>
          )}

          <section aria-label="Médias nutricionais do período" className={styles.kpiGrid}>
            <Card compact className={`${styles.kpiCard} ${styles.kpiCardEmerald}`}>
              <span className={styles.kpiLabel}>Média diária de calorias</span>
              <strong className={styles.kpiValue}>{avg ? `${avg.kcal} kcal` : '—'}</strong>
              {cmp && cmp.kcal.target !== null && (
                <ProgressBar
                  value={cmp.kcal.average}
                  max={cmp.kcal.target}
                  tone={cmp.kcal.average > cmp.kcal.target * 1.1 ? 'danger' : 'brand'}
                  label="Média de calorias frente à meta"
                />
              )}
              {!isSimplifiedActive && <span className={styles.kpiMeta}>{baseDescription}</span>}
            </Card>

            <Card compact className={`${styles.kpiCard} ${styles.kpiCardProtein}`}>
              <span className={styles.kpiLabel}>Proteínas</span>
              <strong className={styles.kpiValue}>{avg ? `${avg.proteinG} g` : '—'}</strong>
              {cmp && cmp.proteinG.target !== null && (
                <ProgressBar
                  value={cmp.proteinG.average}
                  max={cmp.proteinG.target}
                  tone="protein"
                  label="Média de proteínas frente à meta"
                />
              )}
              {!isSimplifiedActive && (
                <span className={styles.kpiMeta}>
                  {cmp && cmp.proteinG.target !== null && cmp.proteinG.delta !== null
                    ? `Meta: ${cmp.proteinG.target} g (${formatSigned(cmp.proteinG.delta, 'g')})`
                    : activePlan
                      ? `Meta: ${activePlan.proteinG} g`
                      : 'Sem meta'}
                </span>
              )}
            </Card>

            <Card compact className={`${styles.kpiCard} ${styles.kpiCardCarbs}`}>
              <span className={styles.kpiLabel}>Carboidratos</span>
              <strong className={styles.kpiValue}>{avg ? `${avg.carbsG} g` : '—'}</strong>
              {cmp && cmp.carbsG.target !== null && (
                <ProgressBar
                  value={cmp.carbsG.average}
                  max={cmp.carbsG.target}
                  tone="carbs"
                  label="Média de carboidratos frente à meta"
                />
              )}
              {!isSimplifiedActive && (
                <span className={styles.kpiMeta}>
                  {cmp && cmp.carbsG.target !== null && cmp.carbsG.delta !== null
                    ? `Meta: ${cmp.carbsG.target} g (${formatSigned(cmp.carbsG.delta, 'g')})`
                    : activePlan
                      ? `Meta: ${activePlan.carbsG} g`
                      : 'Sem meta'}
                </span>
              )}
            </Card>

            <Card compact className={`${styles.kpiCard} ${styles.kpiCardFat}`}>
              <span className={styles.kpiLabel}>Gorduras</span>
              <strong className={styles.kpiValue}>{avg ? `${avg.fatG} g` : '—'}</strong>
              {cmp && cmp.fatG.target !== null && (
                <ProgressBar
                  value={cmp.fatG.average}
                  max={cmp.fatG.target}
                  tone="fat"
                  label="Média de gorduras frente à meta"
                />
              )}
              {!isSimplifiedActive && (
                <span className={styles.kpiMeta}>
                  {cmp && cmp.fatG.target !== null && cmp.fatG.delta !== null
                    ? `Meta: ${cmp.fatG.target} g (${formatSigned(cmp.fatG.delta, 'g')})`
                    : activePlan
                      ? `Meta: ${activePlan.fatG} g`
                      : 'Sem meta'}
                </span>
              )}
            </Card>
          </section>

          <Card className={styles.midnightCard}>
            <div className={styles.cardHeaderRow}>
              <h2 className={styles.sectionTitle}>Período e Qualidade dos Registros</h2>
              {period !== 'all' && (
                <div className={styles.dateRangeNav} aria-label="Navegação de período">
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label="Período anterior"
                    onClick={() => setEndDate((d) => shiftISODate(d, -stepDays))}
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <span className={styles.dateRangeLabel}>
                    {formatShortBrDate(report.startDate)} — {formatShortBrDate(report.endDate)}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label="Próximo período"
                    disabled={!canGoNext}
                    onClick={() =>
                      setEndDate((d) => {
                        const next = shiftISODate(d, stepDays);
                        return next > today ? today : next;
                      })
                    }
                  >
                    <ChevronRight size={16} />
                  </Button>
                  {endDate !== today && (
                    <Button size="sm" variant="ghost" onClick={() => setEndDate(today)}>
                      Período atual
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className={styles.qualityStrip}>
              <div
                className={styles.qualityMetricsRow}
                aria-label="Qualidade dos registros no período"
              >
                <span className={styles.qualityStatCell}>
                  <span
                    className={`${styles.qualityDot} ${styles.qualityDotBrand}`}
                    aria-hidden="true"
                  />
                  <span>
                    {report.counts.apparentlyCompleteDays}{' '}
                    {report.counts.apparentlyCompleteDays === 1 ? 'dia completo' : 'dias completos'}
                  </span>
                </span>
                <span className={styles.qualityStatCell}>
                  <span
                    className={`${styles.qualityDot} ${styles.qualityDotWarning}`}
                    aria-hidden="true"
                  />
                  <span>
                    {report.counts.partialDays}{' '}
                    {report.counts.partialDays === 1 ? 'registro parcial' : 'registros parciais'}
                  </span>
                </span>
                <span className={styles.qualityStatCell}>
                  <span
                    className={`${styles.qualityDot} ${styles.qualityDotMuted}`}
                    aria-hidden="true"
                  />
                  <span>{report.counts.emptyDays} sem registros</span>
                </span>
              </div>

              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  checked={includePartial}
                  onChange={(e) => setIncludePartial(e.target.checked)}
                />
                Incluir dias com registro parcial nas médias
              </label>
            </div>

            {!isSimplifiedActive &&
              report.effectiveDayCount === 0 &&
              report.counts.partialDays > 0 && (
                <div className={styles.emptyNotice}>
                  Neste período{' '}
                  {report.counts.partialDays === 1
                    ? 'existe 1 dia com registro parcial'
                    : `existem ${report.counts.partialDays} dias com registro parcial`}{' '}
                  e nenhum dia completo. Marque &quot;Incluir dias com registro parcial nas
                  médias&quot; acima para incluí-los.
                </div>
              )}

            <div className={styles.accordionsStack}>
              <div className={styles.methodBox}>
                <button
                  type="button"
                  className={styles.methodToggle}
                  aria-expanded={showQualityPanel}
                  aria-controls="report-quality-details"
                  onClick={() => setShowQualityPanel((open) => !open)}
                >
                  <span className={styles.methodToggleLabel}>
                    <span>Exibir qualidade nutricional (fibras e sódio)</span>
                    {report.qualityAverages.daysExceedingSodiumLimit > 0 && (
                      <Badge variant="warning">
                        Sódio acima em {report.qualityAverages.daysExceedingSodiumLimit}{' '}
                        {report.qualityAverages.daysExceedingSodiumLimit === 1 ? 'dia' : 'dias'}
                      </Badge>
                    )}
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`${styles.methodChevron} ${
                      showQualityPanel ? styles.methodChevronOpen : ''
                    }`}
                  />
                </button>

                {showQualityPanel && (
                  <div id="report-quality-details" className={styles.qualityAccordionPanel}>
                    {report.qualityAverages.daysWithFiberData === 0 &&
                    report.qualityAverages.daysWithSodiumData === 0 &&
                    report.qualityAverages.daysWithSugarData === 0 ? (
                      !isSimplifiedActive && (
                        <p className={styles.kpiMeta}>
                          Nenhum dia elegível deste período possui dados de fibras ou sódio
                          registrados.
                        </p>
                      )
                    ) : (
                      <div className={styles.qualityKpiGrid}>
                        <div className={styles.qualityKpiCard}>
                          <span className={styles.kpiLabel}>Média diária de fibras</span>
                          <strong className={styles.qualityKpiValue}>
                            {report.qualityAverages.averageFiberG !== null
                              ? `${report.qualityAverages.averageFiberG.toLocaleString('pt-BR', {
                                  maximumFractionDigits: 1,
                                })} g`
                              : '—'}
                          </strong>
                          <ProgressBar
                            value={report.qualityAverages.averageFiberG ?? 0}
                            max={report.qualityAverages.fiberTargetG}
                            inactive={report.qualityAverages.averageFiberG === null}
                            tone="brand"
                            label="Média diária de fibras frente à referência informativa"
                          />
                          {!isSimplifiedActive && (
                            <span className={styles.kpiMeta}>
                              Ref.: {report.qualityAverages.fiberTargetG.toLocaleString('pt-BR')}{' '}
                              g/dia
                            </span>
                          )}
                        </div>

                        <div className={styles.qualityKpiCard}>
                          <span className={styles.kpiLabel}>Média diária de sódio</span>
                          <strong className={styles.qualityKpiValue}>
                            {report.qualityAverages.averageSodiumMg !== null
                              ? `${report.qualityAverages.averageSodiumMg.toLocaleString('pt-BR', {
                                  maximumFractionDigits: 1,
                                })} mg`
                              : '—'}
                          </strong>
                          <ProgressBar
                            value={report.qualityAverages.averageSodiumMg ?? 0}
                            max={report.qualityAverages.sodiumLimitMg}
                            inactive={report.qualityAverages.averageSodiumMg === null}
                            tone={
                              report.qualityAverages.averageSodiumMg !== null &&
                              report.qualityAverages.averageSodiumMg >
                                report.qualityAverages.sodiumLimitMg
                                ? 'danger'
                                : 'carbs'
                            }
                            label="Média diária de sódio frente ao limite referencial"
                          />
                          {!isSimplifiedActive && (
                            <span className={styles.kpiMeta}>
                              Limite: {report.qualityAverages.sodiumLimitMg.toLocaleString('pt-BR')}{' '}
                              mg/dia
                            </span>
                          )}
                        </div>

                        {report.qualityAverages.daysWithSugarData > 0 &&
                          report.qualityAverages.averageSugarG !== null && (
                            <div className={styles.qualityKpiCard}>
                              <span className={styles.kpiLabel}>Média diária de açúcares totais</span>
                              <strong className={styles.qualityKpiValue}>
                                {report.qualityAverages.averageSugarG.toLocaleString('pt-BR', {
                                  maximumFractionDigits: 1,
                                })}{' '}
                                g
                              </strong>
                              {!isSimplifiedActive && (
                                <span className={styles.kpiMeta}>
                                  Base: {report.qualityAverages.daysWithSugarData}{' '}
                                  {report.qualityAverages.daysWithSugarData === 1 ? 'dia' : 'dias'}
                                </span>
                              )}
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!isSimplifiedActive && (
                <div className={styles.methodBox}>
                  <button
                    type="button"
                    className={styles.methodToggle}
                    aria-expanded={showMethodInfo}
                    aria-controls="report-averages-explanation"
                    onClick={() => setShowMethodInfo((open) => !open)}
                  >
                    <span className={styles.methodToggleLabel}>
                      <Info size={15} aria-hidden="true" />
                      Entenda como calculamos as médias
                    </span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`${styles.methodChevron} ${
                        showMethodInfo ? styles.methodChevronOpen : ''
                      }`}
                    />
                  </button>
                  {showMethodInfo && (
                    <p id="report-averages-explanation" className={styles.methodText}>
                      Dias sem alimentos nunca puxam sua média para baixo como zero. Quando um dia
                      fica abaixo de 50% da meta calórica (ou tem apenas 1 refeição sem meta ativa),
                      ele é marcado como <strong>registro parcial</strong> para evitar distorções
                      caso você tenha esquecido de lançar alguma refeição.
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      <Card className={styles.midnightCard}>
        <div className={styles.goalHeaderRow}>
          <h2 className={styles.sectionTitle}>Registro e Meta</h2>
          <div className={styles.goalQuickLinks}>
            <Link to="/rastreador" className={buttonClassName({ size: 'sm' })}>
              Registrar refeição
            </Link>
            <Link
              to="/calculadora"
              className={buttonClassName({ size: 'sm', variant: 'secondary' })}
            >
              Ajustar meta
            </Link>
          </div>
        </div>

        <div className={styles.goalSplit}>
          <div className={styles.goalReadoutCol}>
            <span className={styles.goalCaption}>Sua meta calórica é:</span>
            <strong className={styles.goalHeroValue}>
              {activePlan ? `${activePlan.targetCalories.toLocaleString('pt-BR')} kcal` : 'Não definida'}
            </strong>
            {!isSimplifiedActive && (
              <span className={styles.kpiMeta}>
                {cmp && cmp.kcal.delta !== null
                  ? `${formatSigned(cmp.kcal.delta, 'kcal')} vs. meta (${cmp.kcal.percentOfTarget}%)`
                  : 'Configure um plano em Perfil e Metas'}
              </span>
            )}
          </div>

          <div className={styles.forecastCol}>
            <span className={styles.goalCaption}>Aderência no período:</span>
            <strong className={styles.forecastHeroValue}>
              {activePlan && report.counts.apparentlyCompleteDays > 0
                ? `${report.daysWithinTargetBand} de ${report.counts.apparentlyCompleteDays} dias`
                : `${report.counts.loggedDays} ${report.counts.loggedDays === 1 ? 'dia' : 'dias'}`}
            </strong>
            {!isSimplifiedActive && (
              <span className={styles.kpiMeta}>
                {activePlan && report.counts.apparentlyCompleteDays > 0
                  ? 'Dentro de ±10% da meta'
                  : 'com algum registro'}
              </span>
            )}
          </div>
        </div>
      </Card>

      {report.counts.loggedDays > 0 && (
        <Card className={styles.midnightCard}>
          <button
            type="button"
            className={styles.historyAccordionHeader}
            aria-expanded={historyExpanded}
            onClick={() => setHistoryExpanded((prev) => !prev)}
          >
            <h2 className={styles.sectionTitle}>
              Ver histórico completo ({report.counts.loggedDays}{' '}
              {report.counts.loggedDays === 1 ? 'dia registrado' : 'dias registrados'})
            </h2>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={`${styles.methodChevron} ${
                historyExpanded ? styles.methodChevronOpen : ''
              }`}
            />
          </button>

          {historyExpanded && (
            <div className={styles.historyExpandedBody}>
              <div className={styles.detailHeader}>
                <span className={styles.kpiMeta}>
                  {report.counts.loggedDays} de {report.totalDays} dias com algum registro
                </span>
                {report.counts.emptyDays > 0 && (
                  <label className={styles.toggleLabel}>
                    <input
                      type="checkbox"
                      checked={onlyLoggedDays}
                      onChange={(e) => setOnlyLoggedDays(e.target.checked)}
                    />
                    Mostrar apenas dias com registro
                  </label>
                )}
              </div>

              {visibleDays.length === 0 ? (
                <p className={styles.kpiMeta}>
                  Nenhum dia com registro neste período. Desmarque o filtro acima para visualizar
                  todos os dias.
                </p>
              ) : (
                <div className={styles.dayList}>
                  {visibleDays.map((day) => {
                    const badge = getQualityBadgeInfo(day.quality);
                    return (
                      <div key={day.date} className={styles.dayRow}>
                        <div className={styles.dayMain}>
                          <div className={styles.dayTop}>
                            <span className={styles.dayDate}>{formatShortBrDate(day.date)}</span>
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </div>
                          <span className={styles.dayMacros}>
                            {day.quality === 'empty'
                              ? 'Nenhum alimento registrado neste dia'
                              : `${day.itemCount} ${day.itemCount === 1 ? 'item' : 'itens'} · P: ${day.totals.proteinG}g · C: ${day.totals.carbsG}g · G: ${day.totals.fatG}g`}
                          </span>
                        </div>

                        <div className={styles.dayKcal}>
                          {day.quality === 'empty' ? (
                            <span className={styles.kpiMeta}>—</span>
                          ) : (
                            <>
                              <div>{Math.round(day.totals.kcal)} kcal</div>
                              {day.caloriePctOfTarget !== null && (
                                <div className={styles.kpiMeta}>
                                  {day.caloriePctOfTarget}% da meta
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
