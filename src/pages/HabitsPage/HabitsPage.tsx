import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ChevronDown,
  Droplets,
  Footprints,
  Moon,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  DailyHabitService,
  HabitValidationError,
  type WaterSuggestionInfo,
} from '@/application/DailyHabitService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import {
  Badge,
  Button,
  buttonClassName,
  Card,
  DateNavigator,
  Input,
  ProgressBar,
  useToast,
} from '@/components/ui';
import { formatPtBrDisplayDate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { DailyHabitRecord, ISODateString } from '@/domain/types';
import { scrollToElement } from '@/utils/scrollToElement';
import styles from './HabitsPage.module.css';

const SLEEP_QUICK_PRESETS = [6, 7, 8] as const;

function formatShortBrDate(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function HabitsPage() {
  const { user } = useAuth();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.profilePlans, repositories.preferences],
  );

  const today = toLocalISODate();
  const [selectedDate, setSelectedDate] = useState<ISODateString>(today);
  const [record, setRecord] = useState<DailyHabitRecord | null>(null);
  const [history, setHistory] = useState<DailyHabitRecord[]>([]);
  const [waterSuggestion, setWaterSuggestion] = useState<WaterSuggestionInfo>({
    ml: 2000,
    source: 'default',
  });

  const [waterInput, setWaterInput] = useState('0');
  const [waterSuggestionInput, setWaterSuggestionInput] = useState('2000');
  const [waterConfigOpen, setWaterConfigOpen] = useState(false);
  const [sleepInput, setSleepInput] = useState('');
  const [stepsInput, setStepsInput] = useState('0');

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [highlightedCard, setHighlightedCard] = useState<'agua' | 'sono' | 'passos' | null>(null);

  const habitsGridRef = useRef<HTMLDivElement | null>(null);
  const waterCardRef = useRef<HTMLDivElement | null>(null);
  const sleepCardRef = useRef<HTMLDivElement | null>(null);
  const stepsCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const hash = location.hash.replace('#', '');
    if (hash !== 'agua' && hash !== 'sono' && hash !== 'passos') return;

    const targetRef =
      hash === 'sono' ? sleepCardRef : hash === 'passos' ? stepsCardRef : waterCardRef;
    scrollToElement(targetRef.current, 'center');
    setHighlightedCard(hash);

    const timer = window.setTimeout(() => {
      setHighlightedCard((current) => (current === hash ? null : current));
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const syncInputs = useCallback((nextRecord: DailyHabitRecord) => {
    setRecord(nextRecord);
    setWaterInput(String(nextRecord.waterMl));
    setSleepInput(nextRecord.sleepHours !== null ? String(nextRecord.sleepHours) : '');
    setStepsInput(String(nextRecord.steps));
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!user) return;
    const list = await habitService.listHistory(user.id, 30);
    setHistory(list);
  }, [habitService, user]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function load() {
      const [dayRecord, suggestion, list] = await Promise.all([
        habitService.getByDate(user!.id, selectedDate),
        habitService.getWaterSuggestion(user!.id),
        habitService.listHistory(user!.id, 30),
      ]);
      if (!mounted) return;
      syncInputs(dayRecord);
      setWaterSuggestion(suggestion);
      setWaterSuggestionInput(String(suggestion.ml));
      setHistory(list);
    }

    setError(null);
    setStatusMessage(null);
    void load();
    return () => {
      mounted = false;
    };
  }, [habitService, selectedDate, syncInputs, user]);

  async function handleAddWater(deltaMl: number) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.addWaterMl(user.id, selectedDate, deltaMl);
      syncInputs(updated);
      await refreshHistory();
      showToast({
        message: `+${deltaMl} ml de água registrados (${updated.waterMl} ml).`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao atualizar água.');
    }
  }

  async function handleResetWater() {
    if (!user) return;
    const previousWater = record?.waterMl ?? 0;
    if (previousWater === 0) return;
    setError(null);
    setStatusMessage(null);
    const targetDate = selectedDate;
    const updated = await habitService.setWaterMl(user.id, targetDate, 0);
    syncInputs(updated);
    await refreshHistory();
    showToast({
      message: 'Água do dia zerada.',
      tone: 'warning',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setWaterMl(user.id, targetDate, previousWater);
          syncInputs(restored);
          await refreshHistory();
          showToast({
            message: `Água restaurada para ${previousWater} ml.`,
            tone: 'info',
          });
        },
      },
    });
  }

  async function handleSaveWaterManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(waterInput);
      const updated = await habitService.setWaterMl(user.id, selectedDate, value);
      syncInputs(updated);
      await refreshHistory();
      setStatusMessage('Consumo de água atualizado.');
      showToast({ message: `Água atualizada para ${updated.waterMl} ml.`, tone: 'success' });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Valor de água inválido.');
    }
  }

  async function handleSaveWaterSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(waterSuggestionInput);
      const updated = await habitService.setWaterSuggestion(user.id, value);
      setWaterSuggestion(updated);
      setWaterSuggestionInput(String(updated.ml));
      setWaterConfigOpen(false);
      const msg = `Sugestão de hidratação atualizada para ${updated.ml} ml/dia.`;
      setStatusMessage(msg);
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      setError(
        err instanceof HabitValidationError ? err.message : 'Valor de sugestão de água inválido.',
      );
    }
  }

  async function handleQuickSleep(hours: number) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.setSleepHours(user.id, selectedDate, hours);
      syncInputs(updated);
      await refreshHistory();
      showToast({
        message: `Sono registrado: ${hours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Horas de sono inválidas.');
    }
  }

  async function handleSaveSleep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const trimmed = sleepInput.trim();
      const parsed = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
      const updated = await habitService.setSleepHours(user.id, selectedDate, parsed);
      syncInputs(updated);
      await refreshHistory();
      setStatusMessage('Registro de sono salvo.');
      showToast({
        message:
          updated.sleepHours !== null
            ? `Sono salvo: ${updated.sleepHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h.`
            : 'Registro de sono limpo.',
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Horas de sono inválidas.');
    }
  }

  async function handleClearSleep() {
    if (!user) return;
    const previousSleep = record?.sleepHours ?? null;
    if (previousSleep === null) return;
    setError(null);
    setStatusMessage(null);
    const targetDate = selectedDate;
    const updated = await habitService.setSleepHours(user.id, targetDate, null);
    syncInputs(updated);
    await refreshHistory();
    showToast({
      message: 'Registro de sono removido.',
      tone: 'warning',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setSleepHours(user.id, targetDate, previousSleep);
          syncInputs(restored);
          await refreshHistory();
          showToast({
            message: `Sono restaurado para ${previousSleep.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h.`,
            tone: 'info',
          });
        },
      },
    });
  }

  async function handleAddSteps(deltaSteps: number) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await habitService.addSteps(user.id, selectedDate, deltaSteps);
      syncInputs(updated);
      await refreshHistory();
      showToast({
        message: `+${deltaSteps.toLocaleString('pt-BR')} passos registrados.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Erro ao atualizar passos.');
    }
  }

  async function handleSaveStepsManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      const value = Number(stepsInput);
      const updated = await habitService.setSteps(user.id, selectedDate, value);
      syncInputs(updated);
      await refreshHistory();
      setStatusMessage('Contagem de passos salva.');
      showToast({
        message: `Passos atualizados para ${updated.steps.toLocaleString('pt-BR')}.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof HabitValidationError ? err.message : 'Valor de passos inválido.');
    }
  }

  async function handleResetSteps() {
    if (!user) return;
    const previousSteps = record?.steps ?? 0;
    if (previousSteps === 0) return;
    setError(null);
    setStatusMessage(null);
    const targetDate = selectedDate;
    const updated = await habitService.setSteps(user.id, targetDate, 0);
    syncInputs(updated);
    await refreshHistory();
    showToast({
      message: 'Passos do dia zerados.',
      tone: 'warning',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          const restored = await habitService.setSteps(user.id, targetDate, previousSteps);
          syncInputs(restored);
          await refreshHistory();
          showToast({
            message: `Passos restaurados para ${previousSteps.toLocaleString('pt-BR')}.`,
            tone: 'info',
          });
        },
      },
    });
  }

  const currentWater = record?.waterMl ?? 0;
  const currentSleep = record?.sleepHours ?? null;
  const currentSteps = record?.steps ?? 0;

  // Compatibilidade com links anteriores `/habitos?tab=exercises`
  if (searchParams.get('tab') === 'exercises') {
    return <Navigate to="/exercicios" replace />;
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Acompanhamento Diário</Badge>
            <h1 className={styles.title}>Hábitos Diários</h1>
            <p className={styles.subtitle}>{formatPtBrDisplayDate(selectedDate)}</p>
          </div>

          <DateNavigator
            value={selectedDate}
            today={today}
            onChange={setSelectedDate}
            navAriaLabel="Selecionar data dos hábitos"
            inputAriaLabel="Data dos hábitos"
          />
        </header>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}
        {statusMessage && (
          <div className={styles.alertSuccess} role="status">
            {statusMessage}
          </div>
        )}

        <div ref={habitsGridRef} className={styles.cardsGrid}>
          <div id="agua" ref={waterCardRef} className={styles.cardAnchor}>
          <Card
            className={`${styles.habitCard} ${
              highlightedCard === 'agua' ? styles.habitCardHighlighted : ''
            }`}
          >
            <div className={styles.cardTop}>
              <div className={styles.cardTitleGroup}>
                <span className={styles.cardIcon} aria-hidden="true">
                  <Droplets size={18} />
                </span>
                <h2 className={styles.cardTitle}>Água</h2>
              </div>
              <Badge variant="neutral">Ref.: {waterSuggestion.ml} ml</Badge>
            </div>

            <div>
              <strong className={styles.bigValue}>{currentWater} ml</strong>
              <p className={styles.metaText}>
                {Math.min(100, Math.round((currentWater / waterSuggestion.ml) * 100))}% ·{' '}
                {waterSuggestion.source === 'weight_estimate' ? (
                  'Calculada pelo seu peso (35 ml/kg)'
                ) : waterSuggestion.source === 'custom' ? (
                  'Baseada na sua referência personalizada'
                ) : (
                  <>
                    Referência inicial padrão (2.000 ml) ·{' '}
                    <Link to="/calculadora" className={styles.inlineLink}>
                      informe seu peso em Perfil e Metas
                    </Link>{' '}
                    para personalizar
                  </>
                )}
              </p>
            </div>

            <ProgressBar
              value={currentWater}
              max={waterSuggestion.ml}
              tone="carbs"
              label="Consumo diário de água"
            />

            <div className={styles.quickRow}>
              <Button size="sm" onClick={() => handleAddWater(250)}>
                +250 ml
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleAddWater(500)}>
                +500 ml
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Zerar água do dia"
                onClick={handleResetWater}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Zerar
              </Button>
            </div>

            <div className={styles.cardBottom}>
              <form className={styles.inlineForm} onSubmit={handleSaveWaterManual} noValidate>
                <div className={styles.inlineInputWrap}>
                  <Input
                    label="Definir valor exato"
                    type="number"
                    min={0}
                    max={20000}
                    step={50}
                    unit="ml"
                    value={waterInput}
                    onChange={(e) => setWaterInput(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  Salvar
                </Button>
              </form>

              <div className={styles.suggestionBox}>
                <button
                  type="button"
                  className={styles.configToggle}
                  aria-expanded={waterConfigOpen}
                  aria-controls="water-reference-panel"
                  onClick={() => setWaterConfigOpen((open) => !open)}
                >
                  <span className={styles.configToggleLabel}>
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    Configurar referência diária
                  </span>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={`${styles.configChevron} ${waterConfigOpen ? styles.configChevronOpen : ''}`}
                  />
                </button>

                {waterConfigOpen && (
                  <div id="water-reference-panel" className={styles.configPanel}>
                    <form
                      className={styles.inlineForm}
                      onSubmit={handleSaveWaterSuggestion}
                      noValidate
                    >
                      <div className={styles.inlineInputWrap}>
                        <Input
                          label="Referência diária (configurável)"
                          type="number"
                          min={500}
                          max={10000}
                          step={50}
                          unit="ml"
                          value={waterSuggestionInput}
                          onChange={(e) => setWaterSuggestionInput(e.target.value)}
                        />
                      </div>
                      <Button type="submit" size="sm" variant="secondary">
                        Ajustar
                      </Button>
                    </form>
                    <p className={styles.suggestionNote}>
                      Estimativa configurável de referência geral — não constitui prescrição médica ou
                      nutricional.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Card>
          </div>

          <div id="sono" ref={sleepCardRef} className={styles.cardAnchor}>
          <Card
            className={`${styles.habitCard} ${
              highlightedCard === 'sono' ? styles.habitCardHighlighted : ''
            }`}
          >
            <div className={styles.cardTop}>
              <div className={styles.cardTitleGroup}>
                <span className={styles.cardIcon} aria-hidden="true">
                  <Moon size={18} />
                </span>
                <h2 className={styles.cardTitle}>Sono</h2>
              </div>
              <Badge variant="neutral">0 a 24 h</Badge>
            </div>

            <div>
              <strong className={styles.bigValue}>
                {currentSleep !== null
                  ? `${currentSleep.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`
                  : '—'}
              </strong>
              <p className={styles.metaText}>
                {currentSleep !== null
                  ? 'Horas de sono registradas para esta data'
                  : 'Nenhum registro de sono nesta data'}
              </p>
            </div>

            <div
              className={styles.sleepPresets}
              role="group"
              aria-label="Atalhos rápidos de duração do sono"
            >
              <span className={styles.sleepPresetsLabel}>Registro rápido:</span>
              <div className={styles.quickRow}>
                {SLEEP_QUICK_PRESETS.map((hours) => {
                  const isPresetActive = currentSleep === hours;
                  return (
                    <button
                      key={hours}
                      type="button"
                      aria-label={`Registrar ${hours} horas de sono`}
                      aria-pressed={isPresetActive}
                      className={`${styles.presetPill} ${isPresetActive ? styles.presetPillActive : ''}`}
                      onClick={() => void handleQuickSleep(hours)}
                    >
                      {hours}h
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.cardBottom}>
              <form className={styles.inlineForm} onSubmit={handleSaveSleep} noValidate>
                <div className={styles.inlineInputWrap}>
                  <Input
                    label="Horas dormidas"
                    type="number"
                    min={0}
                    max={24}
                    step="0.5"
                    unit="h"
                    placeholder="Ex.: 7.5"
                    value={sleepInput}
                    onChange={(e) => setSleepInput(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm">
                  Salvar
                </Button>
              </form>

              {currentSleep !== null && (
                <div className={styles.quickRow}>
                  <Button size="sm" variant="ghost" onClick={handleClearSleep}>
                    Limpar sono
                  </Button>
                </div>
              )}
            </div>
          </Card>
          </div>

          <div id="passos" ref={stepsCardRef} className={styles.cardAnchor}>
          <Card
            className={`${styles.habitCard} ${
              highlightedCard === 'passos' ? styles.habitCardHighlighted : ''
            }`}
          >
            <div className={styles.cardTop}>
              <div className={styles.cardTitleGroup}>
                <span className={styles.cardIcon} aria-hidden="true">
                  <Footprints size={18} />
                </span>
                <h2 className={styles.cardTitle}>Passos</h2>
              </div>
              <Badge variant="neutral">Registro manual</Badge>
            </div>

            <div>
              <strong className={styles.bigValue}>
                {currentSteps.toLocaleString('pt-BR')} passos
              </strong>
              <p className={styles.metaText}>Total de passos registrados nesta data</p>
            </div>

            <div className={styles.quickRow}>
              <Button size="sm" onClick={() => handleAddSteps(1000)}>
                +1.000
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleAddSteps(2500)}>
                +2.500
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Zerar passos do dia"
                onClick={handleResetSteps}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Zerar
              </Button>
            </div>

            <div className={styles.cardBottom}>
              <form className={styles.inlineForm} onSubmit={handleSaveStepsManual} noValidate>
                <div className={styles.inlineInputWrap}>
                  <Input
                    label="Definir total de passos"
                    type="number"
                    min={0}
                    max={200000}
                    step={100}
                    value={stepsInput}
                    onChange={(e) => setStepsInput(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  Salvar
                </Button>
              </form>
            </div>
          </Card>
          </div>
        </div>

        <Card>
          <div className={styles.historyHeader}>
            <div>
              <h2 className={styles.cardTitle}>Histórico recente por data</h2>
              <span className={styles.metaText}>Clique em uma data para consultar ou editar</span>
            </div>
            <Link
              to="/evolucao?tab=habits"
              className={buttonClassName({ size: 'sm', variant: 'secondary' })}
            >
              Ver métricas (7, 30 e 90 dias)
            </Link>
          </div>

          {history.length === 0 ? (
            <p className={styles.emptyHistory}>
              Ainda não há hábitos registrados. Adicione água, sono ou passos acima para começar.
            </p>
          ) : (
            <div className={styles.historyList}>
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.historyRow} ${item.date === selectedDate ? styles.historyRowActive : ''}`}
                  onClick={() => {
                    setSelectedDate(item.date);
                    scrollToElement(habitsGridRef.current, 'start');
                    showToast({
                      message: `Exibindo hábitos de ${formatShortBrDate(item.date)}.`,
                      tone: 'info',
                    });
                  }}
                >
                  <span className={styles.historyDate}>{formatShortBrDate(item.date)}</span>
                  <div className={styles.historyMetrics}>
                    <span>Água: {item.waterMl} ml</span>
                    <span>
                      Sono:{' '}
                      {item.sleepHours !== null
                        ? `${item.sleepHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`
                        : '—'}
                    </span>
                    <span>Passos: {item.steps.toLocaleString('pt-BR')}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
