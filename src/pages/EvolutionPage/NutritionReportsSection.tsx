import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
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

function formatShortBrDate(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function formatSigned(value: number, unit: string): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit}`;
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
  const today = toLocalISODate();
  const [period, setPeriod] = useState<ReportPeriod>('7d');
  const [endDate, setEndDate] = useState<ISODateString>(today);
  const [includePartial, setIncludePartial] = useState(false);
  const [onlyLoggedDays, setOnlyLoggedDays] = useState(false);
  const [showMethodInfo, setShowMethodInfo] = useState(false);
  const [showQualityPanel, setShowQualityPanel] = useState(false);
  const [result, setResult] = useState<NutritionReportResult | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await reportService.getReport(userId, {
        period,
        endDate,
        includePartialDaysInAverages: includePartial,
      });
      setResult(data);
    } finally {
      setLoading(false);
    }
  }, [reportService, userId, period, endDate, includePartial]);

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

  if (loading || !result) {
    return (
      <Card>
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
      <Card>
        <div className={styles.controlsBar}>
          <div className={styles.periodGroup} role="group" aria-label="Janela do relatório">
            <button
              type="button"
              className={`${styles.periodBtn} ${period === '7d' ? styles.periodBtnActive : ''}`}
              aria-pressed={period === '7d'}
              onClick={() => {
                setPeriod('7d');
                setOnlyLoggedDays(false);
              }}
            >
              Resumo semanal (7 dias)
            </button>
            <button
              type="button"
              className={`${styles.periodBtn} ${period === '30d' ? styles.periodBtnActive : ''}`}
              aria-pressed={period === '30d'}
              onClick={() => {
                setPeriod('30d');
                setOnlyLoggedDays(true);
              }}
            >
              Resumo mensal (30 dias)
            </button>
            <button
              type="button"
              className={`${styles.periodBtn} ${period === '90d' ? styles.periodBtnActive : ''}`}
              aria-pressed={period === '90d'}
              onClick={() => {
                setPeriod('90d');
                setOnlyLoggedDays(true);
              }}
            >
              Trimestral (90 dias)
            </button>
          </div>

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
        </div>

        <div className={styles.qualityStrip} style={{ marginTop: 'var(--space-4)' }}>
          <div className={styles.qualityCounts} aria-label="Qualidade dos registros no período">
            <Badge variant="brand">
              {report.counts.apparentlyCompleteDays}{' '}
              {report.counts.apparentlyCompleteDays === 1 ? 'dia completo' : 'dias completos'}
            </Badge>
            <Badge variant="warning">
              {report.counts.partialDays}{' '}
              {report.counts.partialDays === 1 ? 'registro parcial' : 'registros parciais'}
            </Badge>
            <Badge variant="neutral">
              {report.counts.emptyDays} sem registros
            </Badge>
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
      </Card>

      <div className={styles.methodBox}>
        <button
          type="button"
          className={styles.methodToggle}
          aria-expanded={showMethodInfo}
          aria-controls="report-averages-explanation"
          onClick={() => setShowMethodInfo((open) => !open)}
        >
          <span className={styles.methodToggleLabel}>
            <Info size={16} className={styles.heuristicIcon} aria-hidden="true" />
            Entenda como calculamos as médias
          </span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`${styles.methodChevron} ${showMethodInfo ? styles.methodChevronOpen : ''}`}
          />
        </button>

        {showMethodInfo && (
          <p id="report-averages-explanation" className={styles.methodText}>
            Dias sem alimentos nunca puxam sua média para baixo como zero. Quando um dia fica abaixo
            de 50% da meta calórica (ou tem apenas 1 refeição sem meta ativa), ele é marcado como{' '}
            <strong>registro parcial</strong> para evitar distorções caso você tenha esquecido de
            lançar alguma refeição. Se quiser incluir esses dias nas médias, basta marcar a opção
            acima.
          </p>
        )}
      </div>

      {report.counts.loggedDays === 0 ? (
        <Card className={styles.emptyReportCard}>
          <div className={styles.emptyReportContent}>
            <h2 className={styles.sectionTitle}>Nenhum registro alimentar neste período</h2>
            <p className={styles.emptyReportText}>
              Entre {formatShortBrDate(report.startDate)} e {formatShortBrDate(report.endDate)}{' '}
              ainda não há refeições lançadas. Assim que você registrar suas refeições no
              Rastreador, exibiremos aqui suas médias de calorias, macronutrientes e o gráfico
              diário.
            </p>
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
        </Card>
      ) : (
        <>
          {report.effectiveDayCount === 0 && report.counts.partialDays > 0 && (
            <Card>
              <div className={styles.emptyNotice}>
                <span>
                  Neste período existem {report.counts.partialDays}{' '}
                  {report.counts.partialDays === 1
                    ? 'dia com registro parcial'
                    : 'dias com registro parcial'}{' '}
                  e nenhum dia completo. Marque &quot;Incluir dias com registro parcial nas
                  médias&quot; acima se quiser incluí-los no cálculo.
                </span>
              </div>
            </Card>
          )}

          <section aria-label="Médias nutricionais do período" className={styles.kpiGrid}>
            <Card compact className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Média diária de calorias</span>
              <strong className={styles.kpiValue}>
                {avg ? `${avg.kcal} kcal` : '—'}
              </strong>
              {cmp && cmp.kcal.target !== null && (
                <ProgressBar
                  value={cmp.kcal.average}
                  max={cmp.kcal.target}
                  tone={cmp.kcal.average > cmp.kcal.target * 1.1 ? 'danger' : 'brand'}
                  label="Média de calorias frente à meta"
                />
              )}
              <span className={styles.kpiMeta}>
                {cmp && cmp.kcal.target !== null && cmp.kcal.delta !== null ? (
                  `Meta: ${cmp.kcal.target} kcal (${formatSigned(cmp.kcal.delta, 'kcal')} · ${cmp.kcal.percentOfTarget}%)`
                ) : activePlan ? (
                  `Meta configurada: ${activePlan.targetCalories} kcal`
                ) : (
                  <>
                    Ative um plano em{' '}
                    <Link to="/calculadora" className={styles.inlineLink}>
                      Perfil e Metas
                    </Link>{' '}
                    para comparar com sua meta
                  </>
                )}
              </span>
              <span className={styles.kpiMeta}>{baseDescription}</span>
            </Card>

            <Card compact className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Média diária de proteínas</span>
              <strong className={styles.kpiValue}>
                {avg ? `${avg.proteinG} g` : '—'}
              </strong>
              {cmp && cmp.proteinG.target !== null && (
                <ProgressBar
                  value={cmp.proteinG.average}
                  max={cmp.proteinG.target}
                  tone="protein"
                  label="Média de proteínas frente à meta"
                />
              )}
              <span className={styles.kpiMeta}>
                {cmp && cmp.proteinG.target !== null && cmp.proteinG.delta !== null
                  ? `Meta: ${cmp.proteinG.target} g (${formatSigned(cmp.proteinG.delta, 'g')} · ${cmp.proteinG.percentOfTarget}%)`
                  : activePlan
                    ? `Meta configurada: ${activePlan.proteinG} g`
                    : 'Sem meta configurada'}
              </span>
            </Card>

            <Card compact className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Média diária de carboidratos</span>
              <strong className={styles.kpiValue}>
                {avg ? `${avg.carbsG} g` : '—'}
              </strong>
              {cmp && cmp.carbsG.target !== null && (
                <ProgressBar
                  value={cmp.carbsG.average}
                  max={cmp.carbsG.target}
                  tone="carbs"
                  label="Média de carboidratos frente à meta"
                />
              )}
              <span className={styles.kpiMeta}>
                {cmp && cmp.carbsG.target !== null && cmp.carbsG.delta !== null
                  ? `Meta: ${cmp.carbsG.target} g (${formatSigned(cmp.carbsG.delta, 'g')} · ${cmp.carbsG.percentOfTarget}%)`
                  : activePlan
                    ? `Meta configurada: ${activePlan.carbsG} g`
                    : 'Sem meta configurada'}
              </span>
            </Card>

            <Card compact className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Média diária de gorduras</span>
              <strong className={styles.kpiValue}>
                {avg ? `${avg.fatG} g` : '—'}
              </strong>
              {cmp && cmp.fatG.target !== null && (
                <ProgressBar
                  value={cmp.fatG.average}
                  max={cmp.fatG.target}
                  tone="fat"
                  label="Média de gorduras frente à meta"
                />
              )}
              <span className={styles.kpiMeta}>
                {cmp && cmp.fatG.target !== null && cmp.fatG.delta !== null
                  ? `Meta: ${cmp.fatG.target} g (${formatSigned(cmp.fatG.delta, 'g')} · ${cmp.fatG.percentOfTarget}%)`
                  : activePlan
                    ? `Meta configurada: ${activePlan.fatG} g`
                    : 'Sem meta configurada'}
              </span>
            </Card>
          </section>

          <div className={styles.qualityAccordionBox}>
            <button
              type="button"
              className={styles.qualityAccordionToggle}
              aria-expanded={showQualityPanel}
              aria-controls="report-quality-details"
              onClick={() => setShowQualityPanel((open) => !open)}
            >
              <span className={styles.qualityAccordionLabel}>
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
                  <p className={styles.kpiMeta}>
                    Nenhum dia elegível deste período possui dados de fibras ou sódio registrados.
                  </p>
                ) : (
                  <>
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
                        <span className={styles.kpiMeta}>
                          Ref. informativa: {report.qualityAverages.fiberTargetG.toLocaleString('pt-BR')}{' '}
                          g/dia · Base: {report.qualityAverages.daysWithFiberData}{' '}
                          {report.qualityAverages.daysWithFiberData === 1 ? 'dia' : 'dias'} com dado
                        </span>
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
                        <span className={styles.kpiMeta}>
                          Limite referencial:{' '}
                          {report.qualityAverages.sodiumLimitMg.toLocaleString('pt-BR')} mg/dia ·
                          Base: {report.qualityAverages.daysWithSodiumData}{' '}
                          {report.qualityAverages.daysWithSodiumData === 1 ? 'dia' : 'dias'} com dado
                        </span>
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
                            <span className={styles.kpiMeta}>
                              Base: {report.qualityAverages.daysWithSugarData}{' '}
                              {report.qualityAverages.daysWithSugarData === 1 ? 'dia' : 'dias'} com
                              alimentos informados pelo rótulo
                            </span>
                          </div>
                        )}
                    </div>
                    <p className={styles.kpiMeta}>
                      As referências de fibras e sódio são estritamente informativas e podem ser
                      ajustadas no resumo diário do Rastreador.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>

          <Card>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Histórico diário de calorias</h2>
              {activePlan && report.counts.apparentlyCompleteDays > 0 && (
                <span className={styles.kpiMeta}>
                  Dentro de ±10% da meta: <strong>{report.daysWithinTargetBand}</strong> de{' '}
                  {report.counts.apparentlyCompleteDays}{' '}
                  {report.counts.apparentlyCompleteDays === 1 ? 'dia' : 'dias'}
                </span>
              )}
            </div>

            <CalorieHistoryChart
              days={report.days}
              targetCalories={activePlan?.targetCalories ?? null}
            />
          </Card>

          <Card>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Detalhamento por dia</h2>
              <div className={styles.detailHeaderRight}>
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
          </Card>
        </>
      )}
    </div>
  );
}
