import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DailyHabitService, HabitValidationError } from '@/application/DailyHabitService';
import { ExerciseService, ExerciseValidationError } from '@/application/ExerciseService';
import { HabitMetricsError, HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Button, Input, Modal, useToast } from '@/components/ui';
import { PwaIosInstallModal } from '@/components/PwaInstall/PwaIosInstallModal';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useSafeBack } from '@/hooks/useSafeBack';
import {
  DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS,
  DEFAULT_STANDARD_BOTTOM_NAV_ITEMS,
  MAX_STEPS_SHORTCUT,
  MAX_WATER_SHORTCUT_ML,
  MIN_STEPS_SHORTCUT,
  MIN_WATER_SHORTCUT_ML,
  formatStepsShortcutLabel,
  formatWaterShortcutLabel,
  type BottomNavRouteId,
  type NutritionPlan,
  type ThemePreference,
  type ToastDuration,
} from '@/domain/types';
import { AccountBackupModal } from '@/pages/SettingsPage/AccountBackupModal';
import { APP_VERSION } from '@/shared/appVersion';
import styles from '@/pages/ProfilePage/EditProfilePage.module.css';

type SettingsSheet =
  | 'exerciseGoal'
  | 'waterGoal'
  | 'stepsGoal'
  | 'themePreference'
  | 'toastDuration'
  | 'bottomNav'
  | 'backup'
  | null;

const THEME_PREFERENCE_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  hint: string;
}> = [
  { value: 'dark', label: 'Escuro', hint: 'Tema midnight padrão em tons escuros.' },
  { value: 'light', label: 'Claro', hint: 'Visual diurno suave com fundo cinza-azulado.' },
  { value: 'system', label: 'Sistema', hint: 'Acompanha automaticamente o tema do dispositivo.' },
];

const TOAST_DURATION_OPTIONS: ReadonlyArray<{ value: ToastDuration; label: string; hint: string }> = [
  { value: 'off', label: 'Desativado', hint: 'Oculta confirmações; mantém apenas alertas de erro.' },
  { value: '2s', label: '2 segundos', hint: 'Padrão rápido e discreto (3,5s com Desfazer).' },
  { value: '3s', label: '3 segundos', hint: 'Um pouco mais de tempo para leitura.' },
  { value: '4s', label: '4 segundos', hint: 'Máxima permanência antes de recolher.' },
];

const BOTTOM_NAV_OPTION_LABELS: ReadonlyArray<{ id: BottomNavRouteId; label: string; desc: string }> = [
  { id: 'dashboard', label: 'Painel', desc: 'Resumo diário e hábitos' },
  { id: 'tracker', label: 'Refeições', desc: 'Rastreador calórico do dia' },
  { id: 'habits', label: 'Hábitos', desc: 'Água, passos e sono' },
  { id: 'exercises', label: 'Exercícios', desc: 'Treinos e equilíbrio muscular' },
  { id: 'evolution', label: 'Evolução', desc: 'Peso, nutrição e métricas' },
];

const WATER_SHORTCUT_PRESETS = [250, 500, 1000, 2000] as const;
const STEPS_SHORTCUT_PRESETS = [500, 1000, 2000, 2500] as const;

export function SettingsPage() {
  const { user } = useAuth();
  const handleExit = useSafeBack('/perfil');
  const {
    toastDuration,
    interfaceMode,
    themePreference,
    streakPopupEnabled,
    bottomNavItems,
    waterQuickShortcutsMl,
    stepsQuickShortcuts,
    isMobileViewport,
    isSimplifiedActive,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const {
    isInstallable: canInstallPwa,
    isIosSafari: isIosSafariPwa,
    iosModalOpen: pwaIosModalOpen,
    closeIosModal: closePwaIosModal,
    triggerInstall: triggerPwaInstall,
  } = usePwaInstall();

  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );
  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.profilePlans, repositories.preferences],
  );
  const habitMetricsService = useMemo(
    () =>
      new HabitMetricsService({
        dailyHabits: repositories.dailyHabits,
        mealLogs: repositories.mealLogs,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.dailyHabits,
      repositories.mealLogs,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );
  const exerciseService = useMemo(
    () =>
      new ExerciseService({
        exerciseEntries: repositories.exerciseEntries,
        customExercises: repositories.customExercises,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.exerciseEntries,
      repositories.customExercises,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );

  const [activeSheet, setActiveSheet] = useState<SettingsSheet>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [waterGoalMl, setWaterGoalMl] = useState<number>(2000);
  const [stepsGoal, setStepsGoal] = useState<number>(8000);
  const [sleepGoalHours, setSleepGoalHours] = useState<number>(7);
  const [exerciseDaysGoal, setExerciseDaysGoal] = useState<number>(4);

  const [waterInput, setWaterInput] = useState('2000');
  const [stepsInput, setStepsInput] = useState('8000');
  const [waterShortcutsDraft, setWaterShortcutsDraft] = useState<[number, number]>(() => [
    ...waterQuickShortcutsMl,
  ]);
  const [waterCustomizeOpen, setWaterCustomizeOpen] = useState(false);
  const [waterCustomShortcutInput, setWaterCustomShortcutInput] = useState('1000');
  const [stepsShortcutsDraft, setStepsShortcutsDraft] = useState<[number, number]>(() => [
    ...stepsQuickShortcuts,
  ]);
  const [stepsCustomizeOpen, setStepsCustomizeOpen] = useState(false);
  const [stepsCustomShortcutInput, setStepsCustomShortcutInput] = useState('2000');
  const [navDraft, setNavDraft] = useState<BottomNavRouteId[]>([]);

  const [sheetError, setSheetError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refreshGoals = useCallback(async () => {
    if (!user) return;
    const [plan, waterInfo, refGoals, exGoal] = await Promise.all([
      nutritionService.getActivePlan(user.id),
      habitService.getWaterSuggestion(user.id),
      habitMetricsService.getReferenceGoals(user.id),
      exerciseService.getWeeklyDaysGoal(user.id),
    ]);
    setActivePlan(plan);
    setWaterGoalMl(waterInfo.ml);
    setWaterInput(String(waterInfo.ml));
    setStepsGoal(refGoals.steps.steps);
    setStepsInput(String(refGoals.steps.steps));
    setSleepGoalHours(refGoals.sleep.hours);
    setExerciseDaysGoal(exGoal.days);
  }, [exerciseService, habitMetricsService, habitService, nutritionService, user]);

  useEffect(() => {
    void refreshGoals();
  }, [refreshGoals]);

  const effectiveBottomNavItems: BottomNavRouteId[] = useMemo(() => {
    const custom = bottomNavItems?.filter((id) => id !== 'profile') ?? [];
    if (custom.length > 0) return custom;
    return [
      ...(isSimplifiedActive
        ? DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS
        : DEFAULT_STANDARD_BOTTOM_NAV_ITEMS),
    ];
  }, [bottomNavItems, isSimplifiedActive]);

  function openSheet(sheet: SettingsSheet) {
    setSheetError(null);
    if (sheet === 'waterGoal') {
      setWaterInput(String(waterGoalMl));
      setWaterShortcutsDraft([...waterQuickShortcutsMl]);
      setWaterCustomizeOpen(false);
      setWaterCustomShortcutInput('1000');
    }
    if (sheet === 'stepsGoal') {
      setStepsInput(String(stepsGoal));
      setStepsShortcutsDraft([...stepsQuickShortcuts]);
      setStepsCustomizeOpen(false);
      setStepsCustomShortcutInput('2000');
    }
    if (sheet === 'bottomNav') setNavDraft([...effectiveBottomNavItems]);
    setActiveSheet(sheet);
  }

  function handleReplaceWaterShortcut(slotIndex: 0 | 1) {
    setSheetError(null);
    const parsed = Math.round(Number(waterCustomShortcutInput));
    if (!Number.isFinite(parsed) || parsed < MIN_WATER_SHORTCUT_ML || parsed > MAX_WATER_SHORTCUT_ML) {
      setSheetError(
        `O atalho de água deve ficar entre ${MIN_WATER_SHORTCUT_ML} e ${MAX_WATER_SHORTCUT_ML} ml.`,
      );
      return;
    }
    setWaterShortcutsDraft((prev) => {
      const next: [number, number] = [prev[0], prev[1]];
      next[slotIndex] = parsed;
      return next;
    });
  }

  function handleReplaceStepsShortcut(slotIndex: 0 | 1) {
    setSheetError(null);
    const parsed = Math.round(Number(stepsCustomShortcutInput));
    if (!Number.isFinite(parsed) || parsed < MIN_STEPS_SHORTCUT || parsed > MAX_STEPS_SHORTCUT) {
      setSheetError(
        `O atalho de passos deve ficar entre ${MIN_STEPS_SHORTCUT} e ${MAX_STEPS_SHORTCUT.toLocaleString('pt-BR')} passos.`,
      );
      return;
    }
    setStepsShortcutsDraft((prev) => {
      const next: [number, number] = [prev[0], prev[1]];
      next[slotIndex] = parsed;
      return next;
    });
  }

  async function handleSaveWaterGoal(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      const updated = await habitService.setWaterSuggestion(user.id, Number(waterInput));
      await updateUiPreferences({ waterQuickShortcutsMl: waterShortcutsDraft });
      setWaterGoalMl(updated.ml);
      setActiveSheet(null);
      showToast({ message: `Meta de água atualizada para ${updated.ml} ml.`, tone: 'success' });
    } catch (err) {
      setSheetError(err instanceof HabitValidationError ? err.message : 'Meta de água inválida.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveStepsGoal(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      const updated = await habitMetricsService.saveReferenceGoals(user.id, {
        sleepTargetHours: sleepGoalHours,
        stepsTarget: Number(stepsInput),
      });
      await updateUiPreferences({ stepsQuickShortcuts: stepsShortcutsDraft });
      setStepsGoal(updated.steps.steps);
      setActiveSheet(null);
      showToast({
        message: `Meta de passos atualizada para ${updated.steps.steps.toLocaleString('pt-BR')}.`,
        tone: 'success',
      });
    } catch (err) {
      setSheetError(err instanceof HabitMetricsError ? err.message : 'Meta de passos inválida.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectExerciseGoal(days: number) {
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      const updated = await exerciseService.setWeeklyDaysGoal(user.id, days);
      setExerciseDaysGoal(updated);
      setActiveSheet(null);
      showToast({
        message: `Meta de exercícios atualizada para ${updated}x por semana.`,
        tone: 'success',
      });
    } catch (err) {
      setSheetError(
        err instanceof ExerciseValidationError ? err.message : 'Meta de exercícios inválida.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectToastDuration(value: ToastDuration) {
    await updateUiPreferences({ toastDuration: value });
    setActiveSheet(null);
    if (value !== 'off') {
      showToast({ message: `Avisos rápidos ajustados para ${value}.`, tone: 'success' });
    }
  }

  async function handleSelectThemePreference(value: ThemePreference) {
    await updateUiPreferences({ themePreference: value });
    setActiveSheet(null);
    const label = THEME_PREFERENCE_OPTIONS.find((opt) => opt.value === value)?.label ?? value;
    showToast({ message: `Tema alterado para ${label}.`, tone: 'success' });
  }

  function toggleBottomNavRoute(id: BottomNavRouteId) {
    setSheetError(null);
    setNavDraft((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) {
          setSheetError('Mantenha pelo menos 1 aba antes de Perfil.');
          return prev;
        }
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 4) {
        setSheetError('Escolha no máximo 4 abas fixadas antes de Perfil.');
        return prev;
      }
      return [...prev, id];
    });
  }

  async function handleSaveBottomNav() {
    await updateUiPreferences({ bottomNavItems: navDraft });
    setActiveSheet(null);
    showToast({ message: 'Barra de navegação atualizada.', tone: 'success' });
  }

  const toastDurationLabel =
    TOAST_DURATION_OPTIONS.find((o) => o.value === toastDuration)?.label ?? '2 segundos';
  const themePreferenceLabel =
    THEME_PREFERENCE_OPTIONS.find((o) => o.value === themePreference)?.label ?? 'Escuro';

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Configurações"
          hideStatusPill
          onExit={handleExit}
          exitLabel="Fechar configurações"
        />

        <section className={styles.section} aria-labelledby="section-goals">
          <h2 id="section-goals" className={styles.sectionHeading}>
            Metas
          </h2>
          <div className={styles.listCard}>
            <Link to="/calculadora" className={styles.listRow}>
              <span className={styles.rowLabel}>Meta Nutricional</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {activePlan
                    ? `${Math.round(activePlan.targetCalories).toLocaleString('pt-BR')} kcal`
                    : 'Configurar'}
                </span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </Link>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('exerciseGoal')}
            >
              <span className={styles.rowLabel}>Meta de Exercícios</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{exerciseDaysGoal}x/sem</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('waterGoal')}
            >
              <span className={styles.rowLabel}>Meta de Água</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{waterGoalMl.toLocaleString('pt-BR')} ml</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('stepsGoal')}
            >
              <span className={styles.rowLabel}>Meta de Passos</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{stepsGoal.toLocaleString('pt-BR')}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="section-app-prefs">
          <h2 id="section-app-prefs" className={styles.sectionHeading}>
            Preferências do App
          </h2>
          <div className={styles.listCard}>
            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('themePreference')}
            >
              <span className={styles.rowLabel}>Tema</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{themePreferenceLabel}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('toastDuration')}
            >
              <span className={styles.rowLabel}>Tempo de Avisos Rápidos</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{toastDurationLabel}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={interfaceMode === 'simplified'}
              className={styles.listRow}
              onClick={() =>
                void updateUiPreferences({
                  interfaceMode: interfaceMode === 'simplified' ? 'standard' : 'simplified',
                })
              }
            >
              <span className={styles.rowLabel}>Modo Simplificado</span>
              <span
                className={`${styles.switchTrack} ${
                  interfaceMode === 'simplified' ? styles.switchTrackOn : ''
                }`}
                aria-hidden="true"
              >
                <span className={styles.switchThumb} />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={streakPopupEnabled}
              className={styles.listRow}
              onClick={() =>
                void updateUiPreferences({
                  streakPopupEnabled: !streakPopupEnabled,
                })
              }
            >
              <span className={styles.rowLabel}>Pop-up de streak ao ativar</span>
              <span
                className={`${styles.switchTrack} ${
                  streakPopupEnabled ? styles.switchTrackOn : ''
                }`}
                aria-hidden="true"
              >
                <span className={styles.switchThumb} />
              </span>
            </button>

            {isMobileViewport && (
              <button
                type="button"
                className={styles.listRow}
                onClick={() => openSheet('bottomNav')}
              >
                <span className={styles.rowLabel}>Barra de navegação</span>
                <span className={styles.rowRight}>
                  <span className={styles.rowValue}>{effectiveBottomNavItems.length} abas + Perfil</span>
                  <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
                </span>
              </button>
            )}

            {canInstallPwa && (
              <button
                type="button"
                className={styles.listRow}
                onClick={() => void triggerPwaInstall()}
              >
                <span className={styles.rowLabel}>Instalar aplicativo</span>
                <span className={styles.rowRight}>
                  <span className={styles.rowValue}>
                    {isIosSafariPwa ? 'Ver passos (iOS)' : 'Adicionar ao aparelho'}
                  </span>
                  <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
                </span>
              </button>
            )}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="section-data">
          <h2 id="section-data" className={styles.sectionHeading}>
            Dados
          </h2>
          <div className={styles.listCard}>
            <button type="button" className={styles.listRow} onClick={() => openSheet('backup')}>
              <span className={styles.rowLabel}>Informações/Backup da conta</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>JSON local</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="section-others">
          <h2 id="section-others" className={styles.sectionHeading}>
            Outros
          </h2>
          <div className={styles.listCard}>
            <Link to="/sobre" className={styles.listRow}>
              <span className={styles.rowLabel}>Sobre o Nutryon</span>
              <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
            </Link>
            <Link to="/termos" className={styles.listRow}>
              <span className={styles.rowLabel}>Termos de Uso</span>
              <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
            </Link>
            <Link to="/privacidade" className={styles.listRow}>
              <span className={styles.rowLabel}>Privacidade</span>
              <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
            </Link>
            <div className={`${styles.listRow} ${styles.listRowStatic}`}>
              <span className={styles.rowLabel}>Versão do App</span>
              <span className={styles.rowValue}>v{APP_VERSION}</span>
            </div>
          </div>
        </section>

        {activeSheet === 'exerciseGoal' && (
          <Modal
            title="Meta semanal de Exercícios"
            titleId="settings-exercise-goal-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div className={styles.modalForm}>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <div
                className={styles.choiceGroup}
                role="radiogroup"
                aria-label="Dias de treino por semana"
              >
                {[2, 3, 4, 5, 6, 7].map((days) => {
                  const selected = exerciseDaysGoal === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={saving}
                      className={`${styles.choiceBtn} ${selected ? styles.choiceBtnActive : ''}`}
                      onClick={() => void handleSelectExerciseGoal(days)}
                    >
                      <span className={styles.choiceText}>
                        <strong>{days} dias por semana</strong>
                        <span>{days}x/sem como meta no ritmo de exercícios</span>
                      </span>
                      {selected && <Check size={16} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </Modal>
        )}

        {activeSheet === 'waterGoal' && (
          <Modal
            title="Meta diária de Água"
            titleId="settings-water-goal-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveWaterGoal} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Meta diária"
                type="number"
                min={500}
                max={8000}
                step={50}
                unit="ml"
                value={waterInput}
                onChange={(e) => setWaterInput(e.target.value)}
                required
              />

              <div className={styles.shortcutSection}>
                <div className={styles.shortcutHeaderRow}>
                  <span className={styles.shortcutTitle}>Atalhos rápidos</span>
                  <button
                    type="button"
                    className={styles.shortcutCustomizeBtn}
                    onClick={() => setWaterCustomizeOpen((prev) => !prev)}
                  >
                    {waterCustomizeOpen ? 'Fechar ajuste' : 'Personalizar'}
                  </button>
                </div>

                <div className={styles.shortcutCurrentGrid}>
                  <div className={styles.shortcutCurrentPill}>
                    <span>Botão 1</span>
                    <strong>+{formatWaterShortcutLabel(waterShortcutsDraft[0])}</strong>
                  </div>
                  <div className={styles.shortcutCurrentPill}>
                    <span>Botão 2</span>
                    <strong>+{formatWaterShortcutLabel(waterShortcutsDraft[1])}</strong>
                  </div>
                </div>

                {waterCustomizeOpen && (
                  <div className={styles.shortcutEditorBox}>
                    <div className={styles.shortcutPresetsRow}>
                      {WATER_SHORTCUT_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`${styles.shortcutPresetChip} ${
                            Number(waterCustomShortcutInput) === preset
                              ? styles.shortcutPresetChipActive
                              : ''
                          }`}
                          onClick={() => setWaterCustomShortcutInput(String(preset))}
                        >
                          {formatWaterShortcutLabel(preset)}
                        </button>
                      ))}
                    </div>

                    <Input
                      label="Novo valor do atalho"
                      type="number"
                      min={MIN_WATER_SHORTCUT_ML}
                      max={MAX_WATER_SHORTCUT_ML}
                      step={50}
                      unit="ml"
                      value={waterCustomShortcutInput}
                      onChange={(e) => setWaterCustomShortcutInput(e.target.value)}
                    />

                    <div className={styles.shortcutReplacePrompt}>
                      <span className={styles.shortcutReplaceLabel}>
                        Qual botão pré-definido você deseja substituir?
                      </span>
                      <div className={styles.shortcutReplaceGrid}>
                        <button
                          type="button"
                          className={styles.shortcutReplaceBtn}
                          onClick={() => handleReplaceWaterShortcut(0)}
                        >
                          Substituir Botão 1 ({formatWaterShortcutLabel(waterShortcutsDraft[0])})
                        </button>
                        <button
                          type="button"
                          className={styles.shortcutReplaceBtn}
                          onClick={() => handleReplaceWaterShortcut(1)}
                        >
                          Substituir Botão 2 ({formatWaterShortcutLabel(waterShortcutsDraft[1])})
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar meta'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'stepsGoal' && (
          <Modal
            title="Meta diária de Passos"
            titleId="settings-steps-goal-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveStepsGoal} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Meta diária"
                type="number"
                min={1000}
                max={50000}
                step={500}
                unit="passos"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                required
              />

              <div className={styles.shortcutSection}>
                <div className={styles.shortcutHeaderRow}>
                  <span className={styles.shortcutTitle}>Atalhos rápidos</span>
                  <button
                    type="button"
                    className={styles.shortcutCustomizeBtn}
                    onClick={() => setStepsCustomizeOpen((prev) => !prev)}
                  >
                    {stepsCustomizeOpen ? 'Fechar ajuste' : 'Personalizar'}
                  </button>
                </div>

                <div className={styles.shortcutCurrentGrid}>
                  <div className={styles.shortcutCurrentPill}>
                    <span>Botão 1</span>
                    <strong>+{formatStepsShortcutLabel(stepsShortcutsDraft[0])}</strong>
                  </div>
                  <div className={styles.shortcutCurrentPill}>
                    <span>Botão 2</span>
                    <strong>+{formatStepsShortcutLabel(stepsShortcutsDraft[1])}</strong>
                  </div>
                </div>

                {stepsCustomizeOpen && (
                  <div className={styles.shortcutEditorBox}>
                    <div className={styles.shortcutPresetsRow}>
                      {STEPS_SHORTCUT_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`${styles.shortcutPresetChip} ${
                            Number(stepsCustomShortcutInput) === preset
                              ? styles.shortcutPresetChipActive
                              : ''
                          }`}
                          onClick={() => setStepsCustomShortcutInput(String(preset))}
                        >
                          +{formatStepsShortcutLabel(preset)}
                        </button>
                      ))}
                    </div>

                    <Input
                      label="Novo valor do atalho"
                      type="number"
                      min={MIN_STEPS_SHORTCUT}
                      max={MAX_STEPS_SHORTCUT}
                      step={100}
                      unit="passos"
                      value={stepsCustomShortcutInput}
                      onChange={(e) => setStepsCustomShortcutInput(e.target.value)}
                    />

                    <div className={styles.shortcutReplacePrompt}>
                      <span className={styles.shortcutReplaceLabel}>
                        Qual botão pré-definido você deseja substituir?
                      </span>
                      <div className={styles.shortcutReplaceGrid}>
                        <button
                          type="button"
                          className={styles.shortcutReplaceBtn}
                          onClick={() => handleReplaceStepsShortcut(0)}
                        >
                          Substituir Botão 1 ({formatStepsShortcutLabel(stepsShortcutsDraft[0])})
                        </button>
                        <button
                          type="button"
                          className={styles.shortcutReplaceBtn}
                          onClick={() => handleReplaceStepsShortcut(1)}
                        >
                          Substituir Botão 2 ({formatStepsShortcutLabel(stepsShortcutsDraft[1])})
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar meta'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'themePreference' && (
          <Modal
            title="Tema do aplicativo"
            titleId="settings-theme-preference-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div
              className={styles.choiceGroup}
              role="radiogroup"
              aria-label="Selecionar tema do aplicativo"
            >
              {THEME_PREFERENCE_OPTIONS.map((opt) => {
                const selected = themePreference === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`${styles.choiceBtn} ${selected ? styles.choiceBtnActive : ''}`}
                    onClick={() => void handleSelectThemePreference(opt.value)}
                  >
                    <span className={styles.choiceText}>
                      <strong>{opt.label}</strong>
                      <span>{opt.hint}</span>
                    </span>
                    {selected && <Check size={16} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </Modal>
        )}

        {activeSheet === 'toastDuration' && (
          <Modal
            title="Tempo de Avisos Rápidos"
            titleId="settings-toast-duration-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div
              className={styles.choiceGroup}
              role="radiogroup"
              aria-label="Tempo de exibição dos avisos rápidos"
            >
              {TOAST_DURATION_OPTIONS.map((opt) => {
                const selected = toastDuration === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`${styles.choiceBtn} ${selected ? styles.choiceBtnActive : ''}`}
                    onClick={() => void handleSelectToastDuration(opt.value)}
                  >
                    <span className={styles.choiceText}>
                      <strong>{opt.label}</strong>
                      <span>{opt.hint}</span>
                    </span>
                    {selected && <Check size={16} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </Modal>
        )}

        {activeSheet === 'bottomNav' && (
          <Modal
            title="Personalizar barra de navegação"
            subtitle="Escolha de 1 a 4 abas fixadas antes de Perfil."
            titleId="settings-bottom-nav-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div className={styles.modalForm}>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <div className={styles.choiceGroup} role="group" aria-label="Abas da barra inferior">
                {BOTTOM_NAV_OPTION_LABELS.map((item) => {
                  const active = navDraft.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      className={`${styles.choiceBtn} ${active ? styles.choiceBtnActive : ''}`}
                      onClick={() => toggleBottomNavRoute(item.id)}
                    >
                      <span className={styles.choiceText}>
                        <strong>{item.label}</strong>
                        <span>{item.desc}</span>
                      </span>
                      {active && <Check size={16} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <div className={styles.modalActions}>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    setNavDraft([
                      ...(isSimplifiedActive
                        ? DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS
                        : DEFAULT_STANDARD_BOTTOM_NAV_ITEMS),
                    ])
                  }
                >
                  Padrão
                </Button>
                <Button type="button" onClick={() => void handleSaveBottomNav()}>
                  Salvar barra
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {activeSheet === 'backup' && (
          <AccountBackupModal
            title="Informações e Backup da conta"
            titleId="settings-backup-modal-title"
            onBackupRestored={refreshGoals}
            onClose={() => setActiveSheet(null)}
          />
        )}

        {pwaIosModalOpen && <PwaIosInstallModal onClose={closePwaIosModal} />}
      </div>
    </div>
  );
}
