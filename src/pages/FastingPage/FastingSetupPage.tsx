import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Repeat,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import {
  ALL_FASTING_WEEKDAYS,
  FASTING_PROTOCOL_GROUPS,
  computeFeedingWindowSummary,
  computeNightlyNaturalFastHours,
  createDefaultFastingState,
  formatRoutineWeekdaysSummary,
  getFastingProtocolMeta,
  parseTimeToMinutes,
  recommendFastingProtocol,
  resolveProtocolTargetHours,
  saveFastingRoutineState,
  startFastingSessionState,
} from '@/domain/habits/intermittentFasting';
import type {
  FastingComfortBand,
  FastingExperienceLevel,
  FastingOnboardingAnswers,
  FastingOnboardingGoal,
  FastingProtocolId,
  WeekdayIndex,
} from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './FastingPage.module.css';

type RepeatMode = 'daily' | 'weekdays' | 'once';

const DEFAULT_ANSWERS: FastingOnboardingAnswers = {
  firstMealTime: '08:00',
  lastMealTime: '20:00',
  comfortBand: '5_to_8h',
  experienceLevel: 'beginner',
  primaryGoal: 'routine',
};

const WEEKDAY_CHIPS: ReadonlyArray<{ idx: WeekdayIndex; short: string; label: string }> = [
  { idx: 0, short: 'Dom', label: 'Domingo' },
  { idx: 1, short: 'Seg', label: 'Segunda' },
  { idx: 2, short: 'Ter', label: 'Terça' },
  { idx: 3, short: 'Qua', label: 'Quarta' },
  { idx: 4, short: 'Qui', label: 'Quinta' },
  { idx: 5, short: 'Sex', label: 'Sexta' },
  { idx: 6, short: 'Sáb', label: 'Sábado' },
];

const COMFORT_OPTIONS: ReadonlyArray<{
  value: FastingComfortBand;
  label: string;
  hint: string;
}> = [
  { value: 'up_to_4h', label: 'Até 4 horas', hint: 'Sinto fome rápido entre as refeições' },
  { value: '5_to_8h', label: '5 a 8 horas', hint: 'Consigo atrasar ou pular um lanche sem esforço' },
  { value: '9_to_12h', label: '9 a 12 horas', hint: 'Fico bem metade do dia só com água ou café' },
  { value: '12h_plus', label: 'Mais de 12 horas', hint: 'Já sou acostumado a longos períodos em jejum' },
];

const EXPERIENCE_OPTIONS: ReadonlyArray<{
  value: FastingExperienceLevel;
  label: string;
  hint: string;
}> = [
  { value: 'beginner', label: 'Nunca fiz ou estou começando', hint: 'Foco em adaptação sem desconforto' },
  { value: 'intermediate', label: 'Já pratiquei algumas vezes', hint: 'Consigo manter consistência semanal' },
  { value: 'experienced', label: 'Pratico com frequência', hint: 'Domino janelas curtas e sinais de fome' },
];

const GOAL_OPTIONS: ReadonlyArray<{
  value: FastingOnboardingGoal;
  label: string;
}> = [
  { value: 'routine', label: 'Organizar horários das refeições' },
  { value: 'appetite_control', label: 'Controlar apetite e aderência calórica' },
  { value: 'compact_window', label: 'Fazer menos refeições no dia' },
];

const INTRO_BENEFIT_CARDS = [
  {
    id: 'metabolic-rest',
    icon: Flame,
    tag: 'Energia estável',
    title: 'Menos picos ao longo do dia',
    description:
      'Pausas planejadas entre as refeições dão descanso ao sistema digestivo e reduzem oscilações bruscas de fome e cansaço.',
  },
  {
    id: 'appetite-clarity',
    icon: Sparkles,
    tag: 'Saciedade real',
    title: 'Controle natural do apetite',
    description:
      'Ajuda a diferenciar fome fisiológica do hábito automático de beliscar, facilitando manter suas calorias dentro da meta.',
  },
  {
    id: 'routine-focus',
    icon: CalendarClock,
    tag: 'Praticidade',
    title: 'Rotina alimentar mais simples',
    description:
      'Definir horários claros de início e janela alimentar reduz decisões impulsivas e organiza refeições maiores e mais satisfatórias.',
  },
  {
    id: 'flexible-pace',
    icon: ShieldCheck,
    tag: 'No seu ritmo',
    title: 'Progressão segura e flexível',
    description:
      'Você pode começar com janelas leves como 12:12 ou criar uma rotina recorrente sem abrir mão de proteína, hidratação e treino.',
  },
] as const;

function toLocalDateTimeInput(dateMs: number): string {
  const d = new Date(dateMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toCurrentHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function buildTodayAtHourMs(hour: number, minute: number = 0): number {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

function buildNextOccurrenceMs(hhmm: string): number {
  const mins = parseTimeToMinutes(hhmm, 20 * 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

function formatDateTimeDisplay(ms: number): string {
  const date = new Date(ms);
  const now = new Date();
  const hhmm = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return `Hoje às ${hhmm}`;

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate()
  ) {
    return `Amanhã às ${hhmm}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return `Ontem às ${hhmm}`;
  }

  return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hhmm}`;
}

function formatShortClock(ms: number): string {
  return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function FastingSetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { fastingState, updateUiPreferences } = useUiPreferences();

  const state = fastingState ?? createDefaultFastingState();
  const existingRoutine = state.routine ?? null;
  const isEditMode =
    searchParams.get('mode') === 'edit' && Boolean(existingRoutine || state.activeSession);

  const [answers, setAnswers] = useState<FastingOnboardingAnswers>(() => ({
    ...DEFAULT_ANSWERS,
    ...state.onboardingAnswers,
  }));
  const [showIntro, setShowIntro] = useState<boolean>(!isEditMode && !state.onboardingCompleted);
  const [activeIntroSlide, setActiveIntroSlide] = useState<number>(0);
  const introCarouselRef = useRef<HTMLDivElement | null>(null);
  const [step, setStep] = useState<number>(isEditMode ? 3 : 0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');

  const recommendation = useMemo(() => recommendFastingProtocol(answers), [answers]);
  const naturalHours = useMemo(
    () => computeNightlyNaturalFastHours(answers.firstMealTime, answers.lastMealTime),
    [answers.firstMealTime, answers.lastMealTime],
  );

  const [selectedProtocol, setSelectedProtocol] = useState<FastingProtocolId>(
    isEditMode
      ? (existingRoutine?.protocolId ?? state.activeSession?.protocolId ?? state.selectedProtocolId)
      : state.selectedProtocolId,
  );
  const [customHours, setCustomHours] = useState<number>(
    isEditMode
      ? (existingRoutine?.targetHours ?? state.activeSession?.targetHours ?? state.customTargetHours)
      : state.customTargetHours || 16,
  );

  const [repeatMode, setRepeatMode] = useState<RepeatMode>(() => {
    if (existingRoutine) {
      return existingRoutine.weekdays.length === 7 ? 'daily' : 'weekdays';
    }
    if (isEditMode && state.activeSession) {
      return 'once';
    }
    return 'daily';
  });
  const [selectedWeekdays, setSelectedWeekdays] = useState<WeekdayIndex[]>(() =>
    existingRoutine && existingRoutine.weekdays.length > 0
      ? [...existingRoutine.weekdays]
      : [...ALL_FASTING_WEEKDAYS],
  );
  const [routineStartTime, setRoutineStartTime] = useState<string>(
    () => existingRoutine?.startTime ?? answers.lastMealTime ?? '20:00',
  );
  const [startInput, setStartInput] = useState<string>(() => {
    if (isEditMode && state.activeSession) {
      const parsed = Date.parse(state.activeSession.startedAtIso);
      if (Number.isFinite(parsed)) {
        return toLocalDateTimeInput(parsed);
      }
    }
    return toLocalDateTimeInput(Date.now());
  });
  const [saving, setSaving] = useState(false);

  const parsedStartMs = useMemo(() => {
    if (repeatMode !== 'once') {
      return buildNextOccurrenceMs(routineStartTime);
    }
    const parsed = Date.parse(startInput);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }, [repeatMode, routineStartTime, startInput]);

  const targetHours = resolveProtocolTargetHours(selectedProtocol, customHours);
  const selectedMeta = getFastingProtocolMeta(selectedProtocol);
  const startIsoResolved = useMemo(() => new Date(parsedStartMs).toISOString(), [parsedStartMs]);
  const isFutureSchedule = parsedStartMs > Date.now() + 60_000;

  const feedingSummary = useMemo(
    () => computeFeedingWindowSummary(startIsoResolved, targetHours, parsedStartMs),
    [parsedStartMs, startIsoResolved, targetHours],
  );

  const effectiveWeekdays: WeekdayIndex[] =
    repeatMode === 'daily'
      ? [...ALL_FASTING_WEEKDAYS]
      : selectedWeekdays.length > 0
        ? selectedWeekdays
        : [...ALL_FASTING_WEEKDAYS];

  const frequencySummaryLabel =
    repeatMode === 'once'
      ? 'Apenas hoje (sessão única)'
      : formatRoutineWeekdaysSummary(effectiveWeekdays);

  function exitFlow() {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/habitos');
    }
  }

  function goToStep(nextStep: number) {
    setDirection(nextStep >= step ? 'forward' : 'back');
    if (nextStep === 3 && step < 3 && !isEditMode) {
      setSelectedProtocol(recommendFastingProtocol(answers).protocolId);
      setRoutineStartTime(answers.lastMealTime || '20:00');
    }
    setStep(nextStep);
  }

  function toggleWeekday(idx: WeekdayIndex) {
    setSelectedWeekdays((prev) => {
      if (prev.includes(idx)) {
        if (prev.length <= 1) return prev;
        return prev.filter((d) => d !== idx);
      }
      return [...prev, idx].sort((a, b) => a - b) as WeekdayIndex[];
    });
  }

  function handleIntroCarouselScroll() {
    const track = introCarouselRef.current;
    if (!track || track.children.length === 0) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((child, idx) => {
      const el = child as HTMLElement;
      const elCenter = el.offsetLeft - track.offsetLeft + el.clientWidth / 2;
      const distance = Math.abs(elCenter - center);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = idx;
      }
    });
    setActiveIntroSlide(closestIndex);
  }

  function handleSelectIntroSlide(index: number) {
    const clamped = Math.max(0, Math.min(INTRO_BENEFIT_CARDS.length - 1, index));
    setActiveIntroSlide(clamped);
    const track = introCarouselRef.current;
    if (!track || typeof track.scrollTo !== 'function') return;
    const cardEl = track.children[clamped] as HTMLElement | undefined;
    if (cardEl) {
      track.scrollTo({
        left: cardEl.offsetLeft - track.offsetLeft,
        behavior: 'smooth',
      });
    }
  }

  async function handleConfirmActivate() {
    if (saving) return;
    setSaving(true);
    try {
      triggerHaptic('success');
      const next =
        repeatMode === 'once'
          ? startFastingSessionState(
              {
                ...state,
                onboardingCompleted: true,
                recommendedProtocolId: recommendation.protocolId,
                onboardingAnswers: answers,
              },
              {
                protocolId: selectedProtocol,
                customTargetHours: customHours,
                startedAtIso: startIsoResolved,
              },
            )
          : saveFastingRoutineState(state, {
              protocolId: selectedProtocol,
              customTargetHours: customHours,
              startTime: routineStartTime,
              weekdays: effectiveWeekdays,
              onboardingAnswers: answers,
              recommendedProtocolId: recommendation.protocolId,
            });
      await updateUiPreferences({ fastingState: next });
      navigate(isEditMode ? '/jejum' : '/habitos', { replace: true });
    } finally {
      setSaving(false);
    }
  }

  const routinePresets = useMemo(
    () => [
      { label: '19:00', value: '19:00' },
      { label: '20:00', value: '20:00' },
      { label: '21:00', value: '21:00' },
      { label: '22:00', value: '22:00' },
      { label: 'Agora', value: toCurrentHHMM() },
    ],
    [],
  );

  const oncePresets = useMemo(
    () => [
      { label: 'Agora', valueMs: Date.now() },
      { label: 'Hoje às 20:00', valueMs: buildTodayAtHourMs(20, 0) },
      { label: 'Hoje às 21:00', valueMs: buildTodayAtHourMs(21, 0) },
      { label: 'Há 1 hora', valueMs: Date.now() - 3_600_000 },
      { label: 'Há 2 horas', valueMs: Date.now() - 2 * 3_600_000 },
    ],
    [],
  );

  const feedingWindowText =
    feedingSummary.feedingHours > 0
      ? `${formatShortClock(feedingSummary.fastEndMs)} até ${formatShortClock(feedingSummary.feedingEndMs)} (${feedingSummary.feedingHours}h)`
      : `Abertura às ${formatShortClock(feedingSummary.fastEndMs)}`;

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          {showIntro ? (
            <span className={styles.introEyebrow}>Jejum Intermitente</span>
          ) : (
            <>
              <button
                type="button"
                className={styles.circleBtn}
                aria-label={step > 0 || !isEditMode ? 'Voltar etapa' : 'Voltar'}
                disabled={saving}
                onClick={() => {
                  if (step > 0) {
                    goToStep(step - 1);
                  } else if (!isEditMode && !state.onboardingCompleted) {
                    setDirection('back');
                    setShowIntro(true);
                  } else {
                    exitFlow();
                  }
                }}
              >
                <ArrowLeft size={18} aria-hidden="true" />
              </button>

              <div
                className={styles.segmentsTrack}
                role="progressbar"
                aria-label="Etapas do jejum"
                aria-valuemin={1}
                aria-valuemax={6}
                aria-valuenow={step + 1}
              >
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className={`${styles.segmentSlot} ${idx <= step ? styles.segmentActive : ''}`}
                  />
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            className={styles.circleBtn}
            aria-label="Fechar configuração de jejum"
            disabled={saving}
            onClick={exitFlow}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div
          key={showIntro ? `intro-${direction}` : `${step}-${direction}`}
          className={`${styles.stageBody} ${showIntro ? styles.introBody : ''} ${
            direction === 'forward' ? styles.slideForward : styles.slideBackward
          }`}
        >
          {showIntro && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Benefícios do jejum no seu dia</h1>
                <p className={styles.stepSubtitle}>
                  Deslize pelos cards para conhecer como o jejum ajuda sua rotina antes de responder às perguntas.
                </p>
              </div>

              <div className={styles.introCarouselSection} aria-label="Benefícios do jejum intermitente">
                <div
                  ref={introCarouselRef}
                  className={styles.introCarouselTrack}
                  onScroll={handleIntroCarouselScroll}
                >
                  {INTRO_BENEFIT_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <article key={card.id} className={styles.introSlideCard}>
                        <div className={styles.introCardTop}>
                          <span className={styles.introCardIcon} aria-hidden="true">
                            <Icon size={20} />
                          </span>
                          <span className={styles.introCardTag}>{card.tag}</span>
                        </div>
                        <h2 className={styles.introCardTitle}>{card.title}</h2>
                        <p className={styles.introCardDesc}>{card.description}</p>
                      </article>
                    );
                  })}
                </div>

                <div className={styles.introCarouselControls}>
                  <button
                    type="button"
                    className={styles.introNavArrow}
                    aria-label="Card anterior"
                    disabled={activeIntroSlide === 0}
                    onClick={() => handleSelectIntroSlide(activeIntroSlide - 1)}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>

                  <div className={styles.carouselDots} role="tablist" aria-label="Benefícios do jejum">
                    {INTRO_BENEFIT_CARDS.map((card, index) => (
                      <button
                        key={card.id}
                        type="button"
                        role="tab"
                        aria-selected={activeIntroSlide === index}
                        aria-label={card.title}
                        className={`${styles.carouselDot} ${
                          activeIntroSlide === index ? styles.carouselDotActive : ''
                        }`}
                        onClick={() => handleSelectIntroSlide(index)}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    className={styles.introNavArrow}
                    aria-label="Próximo card"
                    disabled={activeIntroSlide === INTRO_BENEFIT_CARDS.length - 1}
                    onClick={() => handleSelectIntroSlide(activeIntroSlide + 1)}
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}

          {!showIntro && step === 0 && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Como são seus horários hoje?</h1>
                <p className={styles.stepSubtitle}>
                  Informe o horário habitual da sua primeira e da sua última refeição.
                </p>
              </div>

              <div className={styles.timeGrid}>
                <label className={styles.fieldCard}>
                  <span className={styles.fieldLabel}>Primeira refeição</span>
                  <input
                    type="time"
                    className={styles.bigInput}
                    value={answers.firstMealTime}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        firstMealTime: e.target.value || '08:00',
                      }))
                    }
                  />
                </label>

                <label className={styles.fieldCard}>
                  <span className={styles.fieldLabel}>Última refeição</span>
                  <input
                    type="time"
                    className={styles.bigInput}
                    value={answers.lastMealTime}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        lastMealTime: e.target.value || '20:00',
                      }))
                    }
                  />
                </label>
              </div>

              <div className={styles.naturalInfoPill}>
                Sua pausa noturna natural hoje é de <strong>{naturalHours}h</strong>
              </div>
            </>
          )}

          {!showIntro && step === 1 && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Quanto tempo você fica tranquilo sem comer?</h1>
                <p className={styles.stepSubtitle}>
                  Considere o intervalo durante o dia em que você se sente bem sem beliscar.
                </p>
              </div>

              <div
                className={styles.optionList}
                role="radiogroup"
                aria-label="Tempo confortável sem comer"
              >
                {COMFORT_OPTIONS.map((opt) => {
                  const active = answers.comfortBand === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.optionCard} ${active ? styles.optionCardActive : ''}`}
                      onClick={() => setAnswers((prev) => ({ ...prev, comfortBand: opt.value }))}
                    >
                      <div className={styles.optionTextCol}>
                        <strong>{opt.label}</strong>
                        <span>{opt.hint}</span>
                      </div>
                      {active && <Check size={18} className={styles.optionCheck} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {!showIntro && step === 2 && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Qual sua experiência com jejum?</h1>
                <p className={styles.stepSubtitle}>
                  Ajustamos o protocolo recomendado para respeitar sua adaptação.
                </p>
              </div>

              <div
                className={styles.optionList}
                role="radiogroup"
                aria-label="Experiência com jejum"
              >
                {EXPERIENCE_OPTIONS.map((opt) => {
                  const active = answers.experienceLevel === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.optionCard} ${active ? styles.optionCardActive : ''}`}
                      onClick={() => setAnswers((prev) => ({ ...prev, experienceLevel: opt.value }))}
                    >
                      <div className={styles.optionTextCol}>
                        <strong>{opt.label}</strong>
                        <span>{opt.hint}</span>
                      </div>
                      {active && <Check size={18} className={styles.optionCheck} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className={styles.goalChipsCol} role="radiogroup" aria-label="Objetivo com jejum">
                <span className={styles.tierGroupLabel}>Seu foco principal</span>
                {GOAL_OPTIONS.map((opt) => {
                  const active = answers.primaryGoal === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.goalPillBtn} ${active ? styles.goalPillBtnActive : ''}`}
                      onClick={() => setAnswers((prev) => ({ ...prev, primaryGoal: opt.value }))}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {!showIntro && step === 3 && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Escolha seu protocolo de jejum</h1>
                {isEditMode && (
                  <div className={styles.stepTopUtilityRow}>
                    <button
                      type="button"
                      className={styles.utilityLink}
                      onClick={() => goToStep(0)}
                    >
                      Refazer 3 perguntas
                    </button>
                  </div>
                )}
              </div>

              <div className={styles.recommendationHero}>
                <div className={styles.recTopRow}>
                  <span className={styles.recBadge}>
                    <Sparkles size={13} aria-hidden="true" />
                    <span>Recomendado para você</span>
                  </span>
                  <span className={styles.tierPill}>{recommendation.difficultyTier}</span>
                </div>
                <strong className={styles.recHeadline}>
                  Protocolo {getFastingProtocolMeta(recommendation.protocolId).label} ·{' '}
                  {getFastingProtocolMeta(recommendation.protocolId).shortLabel}
                </strong>
                <p className={styles.recReason}>{recommendation.reason}</p>
              </div>

              <div className={styles.tierGroupsStack}>
                {FASTING_PROTOCOL_GROUPS.map((group) => (
                  <div key={group.tier} className={styles.tierGroupBlock}>
                    <span className={styles.tierGroupLabel}>{group.tier}</span>
                    <div className={styles.protoGrid}>
                      {group.protocols.map((proto) => {
                        const selected = selectedProtocol === proto.id;
                        const isRec = recommendation.protocolId === proto.id;
                        return (
                          <button
                            key={proto.id}
                            type="button"
                            aria-pressed={selected}
                            className={`${styles.protoCard} ${selected ? styles.protoCardActive : ''}`}
                            onClick={() => setSelectedProtocol(proto.id)}
                          >
                            <div className={styles.protoCardHead}>
                              <strong>{proto.label}</strong>
                              {isRec && <span className={styles.suggestedTag}>Sugerido</span>}
                            </div>
                            <span className={styles.protoSubLabel}>{proto.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {selectedProtocol === 'custom' && (
                <label className={styles.fieldCard}>
                  <span className={styles.fieldLabel}>Duração personalizada (horas)</span>
                  <input
                    type="number"
                    min={8}
                    max={48}
                    step={1}
                    className={styles.bigInput}
                    value={customHours}
                    onChange={(e) => setCustomHours(Number(e.target.value) || 16)}
                  />
                </label>
              )}
            </>
          )}

          {!showIntro && step === 4 && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Horário e rotina do seu jejum</h1>
                <p className={styles.stepSubtitle}>
                  Defina o horário de início e se deseja repetir automaticamente como rotina.
                </p>
              </div>

              <div className={styles.repeatSection}>
                <span className={styles.tierGroupLabel}>Frequência</span>
                <div className={styles.repeatModeRow} role="radiogroup" aria-label="Frequência do jejum">
                  {(
                    [
                      { id: 'daily', label: 'Todos os dias' },
                      { id: 'weekdays', label: 'Dias da semana' },
                      { id: 'once', label: 'Apenas hoje' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      role="radio"
                      aria-checked={repeatMode === mode.id}
                      className={`${styles.repeatModeBtn} ${
                        repeatMode === mode.id ? styles.repeatModeBtnActive : ''
                      }`}
                      onClick={() => setRepeatMode(mode.id)}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {repeatMode === 'weekdays' && (
                  <div className={styles.weekdayPillsRow} aria-label="Selecionar dias da semana">
                    {WEEKDAY_CHIPS.map((day) => {
                      const active = selectedWeekdays.includes(day.idx);
                      return (
                        <button
                          key={day.idx}
                          type="button"
                          aria-pressed={active}
                          aria-label={day.label}
                          className={`${styles.weekdayPill} ${
                            active ? styles.weekdayPillActive : ''
                          }`}
                          onClick={() => toggleWeekday(day.idx)}
                        >
                          {day.short}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {repeatMode !== 'once' ? (
                <>
                  <div className={styles.presetsGrid}>
                    {routinePresets.map((preset) => {
                      const active = routineStartTime === preset.value;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          className={`${styles.presetBtn} ${active ? styles.presetBtnActive : ''}`}
                          onClick={() => setRoutineStartTime(preset.value)}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <label className={styles.fieldCard}>
                    <span className={styles.fieldLabel}>Horário diário de início</span>
                    <input
                      type="time"
                      aria-label="Horário diário de início"
                      className={styles.bigInput}
                      value={routineStartTime}
                      onChange={(e) => setRoutineStartTime(e.target.value || '20:00')}
                    />
                  </label>

                  <div className={styles.schedulePreviewBox}>
                    <Repeat size={15} className={styles.previewInlineIcon} aria-hidden="true" />
                    <span>
                      Rotina <strong>{selectedMeta.label}</strong> ({frequencySummaryLabel}) começando
                      às <strong>{routineStartTime}</strong> e liberando às{' '}
                      <strong>{formatShortClock(feedingSummary.fastEndMs)}</strong>. O card na
                      Dashboard aparecerá apenas 1h antes, durante o jejum e ao abrir a janela.
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.presetsGrid}>
                    {oncePresets.map((preset) => {
                      const presetValue = toLocalDateTimeInput(preset.valueMs);
                      const active = startInput === presetValue;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          className={`${styles.presetBtn} ${active ? styles.presetBtnActive : ''}`}
                          onClick={() => setStartInput(presetValue)}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <label className={styles.fieldCard}>
                    <span className={styles.fieldLabel}>Data e horário de início</span>
                    <input
                      type="datetime-local"
                      aria-label="Data e horário de início"
                      className={styles.bigInput}
                      value={startInput}
                      onChange={(e) => setStartInput(e.target.value)}
                    />
                  </label>

                  <div className={styles.schedulePreviewBox}>
                    {isFutureSchedule ? (
                      <span>
                        Agendado apenas para esta sessão: a contagem do protocolo{' '}
                        <strong>{selectedMeta.label}</strong> iniciará em{' '}
                        <strong>{formatDateTimeDisplay(parsedStartMs)}</strong>.
                      </span>
                    ) : (
                      <span>
                        Sessão única iniciada em{' '}
                        <strong>{formatDateTimeDisplay(parsedStartMs)}</strong>.
                      </span>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {!showIntro && step === 5 && (
            <>
              <div className={styles.questionHead}>
                <h1 className={styles.stepTitle}>Deseja prosseguir com essa escolha?</h1>
                <p className={styles.stepSubtitle}>
                  Confira seu plano e janela alimentar antes de ativar.
                </p>
              </div>

              <div className={styles.summaryCard}>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Protocolo</span>
                  <strong className={styles.summaryVal}>
                    {selectedMeta.label} · {selectedMeta.difficultyTier} ({targetHours}h)
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Frequência</span>
                  <strong className={styles.summaryVal}>{frequencySummaryLabel}</strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Início do jejum</span>
                  <strong className={styles.summaryVal}>
                    {repeatMode === 'once'
                      ? formatDateTimeDisplay(feedingSummary.fastStartMs)
                      : `Às ${routineStartTime}`}
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Liberação prevista</span>
                  <strong className={styles.summaryVal}>
                    {repeatMode === 'once'
                      ? formatDateTimeDisplay(feedingSummary.fastEndMs)
                      : `Às ${formatShortClock(feedingSummary.fastEndMs)}`}
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Janela alimentar</span>
                  <strong className={styles.summaryVal}>{feedingWindowText}</strong>
                </div>
              </div>
            </>
          )}
        </div>

        <footer className={styles.footerActions}>
          {showIntro ? (
            <button
              type="button"
              className={styles.primaryPillBtn}
              onClick={() => {
                setDirection('forward');
                setShowIntro(false);
              }}
            >
              <span>Começar perguntas</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          ) : step < 5 ? (
            <button
              type="button"
              className={styles.primaryPillBtn}
              onClick={() => goToStep(step + 1)}
            >
              <span>{step === 2 ? 'Ver recomendação' : 'Continuar'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          ) : (
            <>
              <button
                type="button"
                className={styles.primaryPillBtn}
                disabled={saving}
                onClick={() => void handleConfirmActivate()}
              >
                <Check size={17} aria-hidden="true" />
                <span>
                  {saving
                    ? 'Ativando...'
                    : repeatMode === 'once'
                      ? 'Confirmar e ativar jejum'
                      : 'Confirmar e salvar rotina'}
                </span>
              </button>
              <button
                type="button"
                className={styles.secondaryTextBtn}
                disabled={saving}
                onClick={() => goToStep(3)}
              >
                Ajustar protocolo ou horário
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
