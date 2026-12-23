import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { DailyHabitService, HabitValidationError } from '@/application/DailyHabitService';
import { ExerciseService, ExerciseValidationError } from '@/application/ExerciseService';
import { HabitMetricsError, HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Button, Input, Modal, useToast } from '@/components/ui';
import {
  DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS,
  DEFAULT_STANDARD_BOTTOM_NAV_ITEMS,
  type BiologicalSex,
  type BottomNavRouteId,
  type NutritionPlan,
  type PhysicalProfile,
  type ThemePreference,
  type ToastDuration,
} from '@/domain/types';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import { BackupSection } from '@/pages/SettingsPage/BackupSection';
import styles from './EditProfilePage.module.css';

type ActiveSheet =
  | 'username'
  | 'credentials'
  | 'birthDate'
  | 'city'
  | 'sex'
  | 'backup'
  | 'exerciseGoal'
  | 'waterGoal'
  | 'stepsGoal'
  | 'themePreference'
  | 'toastDuration'
  | 'bottomNav'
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

function computeAgeFromIso(birthIso: string, todayIso: string): number | null {
  if (!isValidISODate(birthIso)) return null;
  const [by, bm, bd] = birthIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) {
    age -= 1;
  }
  return age >= 14 && age <= 100 ? age : null;
}

function formatBrDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function EditProfilePage() {
  const { user, persistAcrossRestarts, updateAccount, changePassword, deleteAccount } = useAuth();
  const {
    toastDuration,
    interfaceMode,
    themePreference,
    simplifiedHouseholdMeasuresEnabled,
    streakPopupEnabled,
    selectedVixAvatarId,
    birthDate,
    city,
    bottomNavItems,
    isMobileViewport,
    isSimplifiedActive,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const navigate = useNavigate();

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

  const today = toLocalISODate();
  const activeAvatar = getVixAvatarById(selectedVixAvatarId);

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [savedProfile, setSavedProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [waterGoalMl, setWaterGoalMl] = useState<number>(2000);
  const [stepsGoal, setStepsGoal] = useState<number>(8000);
  const [sleepGoalHours, setSleepGoalHours] = useState<number>(7);
  const [exerciseDaysGoal, setExerciseDaysGoal] = useState<number>(4);

  // Forms dentro dos modais
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [emailInput, setEmailInput] = useState(user?.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [birthInput, setBirthInput] = useState(birthDate ?? '');
  const [cityInput, setCityInput] = useState(city ?? '');
  const [waterInput, setWaterInput] = useState('2000');
  const [stepsInput, setStepsInput] = useState('8000');
  const [navDraft, setNavDraft] = useState<BottomNavRouteId[]>([]);

  const [sheetError, setSheetError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Zona de risco
  const [dangerOpen, setDangerOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refreshProfileAndGoals = useCallback(async () => {
    if (!user) return;
    const [profile, plan, waterInfo, refGoals, exGoal] = await Promise.all([
      nutritionService.getProfile(user.id),
      nutritionService.getActivePlan(user.id),
      habitService.getWaterSuggestion(user.id),
      habitMetricsService.getReferenceGoals(user.id),
      exerciseService.getWeeklyDaysGoal(user.id),
    ]);
    setSavedProfile(profile);
    setActivePlan(plan);
    setWaterGoalMl(waterInfo.ml);
    setWaterInput(String(waterInfo.ml));
    setStepsGoal(refGoals.steps.steps);
    setStepsInput(String(refGoals.steps.steps));
    setSleepGoalHours(refGoals.sleep.hours);
    setExerciseDaysGoal(exGoal.days);
  }, [exerciseService, habitMetricsService, habitService, nutritionService, user]);

  useEffect(() => {
    void refreshProfileAndGoals();
  }, [refreshProfileAndGoals]);

  useEffect(() => {
    if (user) {
      setNameInput(user.name);
      setEmailInput(user.email);
    }
  }, [user]);

  useEffect(() => {
    setBirthInput(birthDate ?? '');
    setCityInput(city ?? '');
  }, [birthDate, city]);

  const effectiveBottomNavItems: BottomNavRouteId[] = useMemo(() => {
    const custom = bottomNavItems?.filter((id) => id !== 'profile') ?? [];
    if (custom.length > 0) return custom;
    return [
      ...(isSimplifiedActive
        ? DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS
        : DEFAULT_STANDARD_BOTTOM_NAV_ITEMS),
    ];
  }, [bottomNavItems, isSimplifiedActive]);

  function openSheet(sheet: ActiveSheet) {
    setSheetError(null);
    if (sheet === 'username' && user) setNameInput(user.name);
    if (sheet === 'credentials' && user) {
      setEmailInput(user.email);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
    if (sheet === 'birthDate') setBirthInput(birthDate ?? '');
    if (sheet === 'city') setCityInput(city ?? '');
    if (sheet === 'waterGoal') setWaterInput(String(waterGoalMl));
    if (sheet === 'stepsGoal') setStepsInput(String(stepsGoal));
    if (sheet === 'bottomNav') setNavDraft([...effectiveBottomNavItems]);
    setActiveSheet(sheet);
  }

  async function handleSaveUsername(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      await updateAccount({ name: nameInput, email: user.email });
      setActiveSheet(null);
      showToast({ message: 'Nome de usuário atualizado.', tone: 'success' });
    } catch (err) {
      setSheetError(err instanceof AuthError ? err.message : 'Erro ao atualizar nome.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCredentials(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      if (emailInput.trim().toLowerCase() !== user.email.toLowerCase()) {
        await updateAccount({ name: user.name, email: emailInput });
      }
      if (currentPassword || newPassword || confirmPassword) {
        await changePassword({
          currentPassword,
          newPassword,
          confirmNewPassword: confirmPassword,
        });
      }
      setActiveSheet(null);
      showToast({ message: 'Dados de acesso atualizados.', tone: 'success' });
    } catch (err) {
      setSheetError(err instanceof AuthError ? err.message : 'Erro ao atualizar credenciais.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBirthDate(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    const trimmed = birthInput.trim();
    if (trimmed && (!isValidISODate(trimmed) || trimmed > today)) {
      setSheetError('Informe uma data de nascimento válida.');
      return;
    }

    setSaving(true);
    try {
      const nextBirth = trimmed || null;
      await updateUiPreferences({ birthDate: nextBirth });
      if (nextBirth && savedProfile) {
        const derivedAge = computeAgeFromIso(nextBirth, today);
        if (derivedAge !== null && derivedAge !== savedProfile.ageYears) {
          const updated = await nutritionService.calculateAndSaveProfile(user.id, {
            sex: savedProfile.sex,
            ageYears: derivedAge,
            weightKg: savedProfile.weightKg,
            heightCm: savedProfile.heightCm,
            activityLevel: savedProfile.activityLevel,
            goal: savedProfile.goal,
            targetWeightKg: savedProfile.targetWeightKg,
          });
          setSavedProfile(updated.profile);
        }
      }
      setActiveSheet(null);
      showToast({ message: 'Data de nascimento atualizada.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCity(event: FormEvent) {
    event.preventDefault();
    setSheetError(null);
    setSaving(true);
    try {
      const cleaned = cityInput.trim();
      await updateUiPreferences({ city: cleaned || null });
      setActiveSheet(null);
      showToast({ message: 'Cidade atualizada.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectSex(nextSex: BiologicalSex) {
    if (!user || !savedProfile) return;
    setSaving(true);
    try {
      const res = await nutritionService.calculateAndSaveProfile(user.id, {
        sex: nextSex,
        ageYears: savedProfile.ageYears,
        weightKg: savedProfile.weightKg,
        heightCm: savedProfile.heightCm,
        activityLevel: savedProfile.activityLevel,
        goal: savedProfile.goal,
        targetWeightKg: savedProfile.targetWeightKg,
      });
      setSavedProfile(res.profile);
      setActiveSheet(null);
      showToast({ message: 'Sexo biológico atualizado.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveWaterGoal(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      const updated = await habitService.setWaterSuggestion(user.id, Number(waterInput));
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

  async function handleDeleteAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteAccount({ currentPassword: deletePassword });
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err instanceof AuthError ? err.message : 'Erro ao excluir conta.');
      setDeleting(false);
    }
  }

  const toastDurationLabel =
    TOAST_DURATION_OPTIONS.find((o) => o.value === toastDuration)?.label ?? '2 segundos';
  const themePreferenceLabel =
    THEME_PREFERENCE_OPTIONS.find((o) => o.value === themePreference)?.label ?? 'Escuro';

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Editar Perfil" />

        <Link to="/meu-vix" className={styles.vixBanner}>
          <span className={styles.vixBannerThumb} aria-hidden="true">
            <img src={activeAvatar.imagePath} alt="" />
          </span>
          <span className={styles.vixBannerText}>
            <strong className={styles.vixBannerTitle}>Escolher avatar VIX</strong>
            <span className={styles.vixBannerDesc}>
              Altere sua imagem de perfil escolhendo um avatar VIX que te represente.
            </span>
          </span>
          <ChevronRight size={18} className={styles.rowChevron} aria-hidden="true" />
        </Link>

        {/* Seção: Minha conta */}
        <section className={styles.section} aria-labelledby="section-my-account">
          <h2 id="section-my-account" className={styles.sectionHeading}>
            Minha conta
          </h2>
          <div className={styles.listCard}>
            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('username')}
            >
              <span className={styles.rowLabel}>Mudar nome de usuário</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{user?.name}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('credentials')}
            >
              <span className={styles.rowLabel}>Alterar e-mail ou senha da conta</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{user?.email}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('birthDate')}
            >
              <span className={styles.rowLabel}>Data de Nascimento</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {birthDate ? formatBrDate(birthDate) : 'Não informada'}
                </span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button type="button" className={styles.listRow} onClick={() => openSheet('city')}>
              <span className={styles.rowLabel}>Cidade</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{city ?? 'Não informada'}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button type="button" className={styles.listRow} onClick={() => openSheet('sex')}>
              <span className={styles.rowLabel}>Sexo biológico</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {savedProfile
                    ? savedProfile.sex === 'male'
                      ? 'Masculino'
                      : 'Feminino'
                    : 'Não definido'}
                </span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button type="button" className={styles.listRow} onClick={() => openSheet('backup')}>
              <span className={styles.rowLabel}>Informações/Backup da conta</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>JSON local</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        {/* Seção: Minhas Preferências */}
        <section className={styles.section} aria-labelledby="section-my-prefs">
          <h2 id="section-my-prefs" className={styles.sectionHeading}>
            Minhas Preferências
          </h2>
          <div className={styles.listCard}>
            <Link to="/calculadora" className={styles.listRow}>
              <span className={styles.rowLabel}>Meta Nutricional</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {activePlan ? `${Math.round(activePlan.targetCalories)} kcal` : 'Configurar'}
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

            {isMobileViewport && (
              <>
                <button
                  type="button"
                  role="switch"
                  aria-checked={simplifiedHouseholdMeasuresEnabled}
                  className={styles.listRow}
                  onClick={() =>
                    void updateUiPreferences({
                      simplifiedHouseholdMeasuresEnabled: !simplifiedHouseholdMeasuresEnabled,
                    })
                  }
                >
                  <span className={styles.rowLabel}>Porções Caseiras (Modo Simplificado)</span>
                  <span
                    className={`${styles.switchTrack} ${
                      simplifiedHouseholdMeasuresEnabled ? styles.switchTrackOn : ''
                    }`}
                    aria-hidden="true"
                  >
                    <span className={styles.switchThumb} />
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
              </>
            )}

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
          </div>
        </section>

        {/* Seção: Outros */}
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
          </div>
        </section>

        {/* Modais de edição inline */}
        {activeSheet === 'username' && (
          <Modal
            title="Mudar nome de usuário"
            titleId="edit-username-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveUsername} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Nome de exibição"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'credentials' && (
          <Modal
            title="E-mail e senha da conta"
            titleId="edit-credentials-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveCredentials} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="E-mail da conta"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
              <Input
                label="Senha atual (para alterar senha)"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                label="Nova senha (opcional)"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Input
                label="Confirmar nova senha"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar alterações'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'birthDate' && (
          <Modal
            title="Data de Nascimento"
            titleId="edit-birthdate-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveBirthDate} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Data de nascimento"
                type="date"
                max={today}
                value={birthInput}
                onChange={(e) => setBirthInput(e.target.value)}
                hint="Sincroniza automaticamente a idade no seu perfil físico."
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'city' && (
          <Modal
            title="Cidade"
            titleId="edit-city-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveCity} noValidate>
              <Input
                label="Cidade"
                placeholder="Ex.: São Paulo, SP"
                maxLength={80}
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'sex' && (
          <Modal
            title="Sexo biológico"
            titleId="edit-sex-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div className={styles.modalForm}>
              {savedProfile ? (
                <div className={styles.choiceGroup} role="radiogroup" aria-label="Sexo biológico">
                  {(
                    [
                      { value: 'male', label: 'Masculino' },
                      { value: 'female', label: 'Feminino' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={savedProfile.sex === opt.value}
                      disabled={saving}
                      className={`${styles.choiceBtn} ${
                        savedProfile.sex === opt.value ? styles.choiceBtnActive : ''
                      }`}
                      onClick={() => void handleSelectSex(opt.value)}
                    >
                      <span>{opt.label}</span>
                      {savedProfile.sex === opt.value && <Check size={16} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <p className={styles.modalHint}>
                    Configure seu perfil metabólico completo na calculadora para definir sexo
                    biológico, altura e metas calóricas.
                  </p>
                  <div className={styles.modalActions}>
                    <Button
                      type="button"
                      onClick={() => {
                        setActiveSheet(null);
                        navigate('/calculadora');
                      }}
                    >
                      Ir para Perfil e Metas
                    </Button>
                  </div>
                </>
              )}
            </div>
          </Modal>
        )}

        {activeSheet === 'exerciseGoal' && (
          <Modal
            title="Meta semanal de Exercícios"
            titleId="edit-exercise-goal-title"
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
            titleId="edit-water-goal-title"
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
            titleId="edit-steps-goal-title"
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
            titleId="edit-theme-preference-title"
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
            titleId="edit-toast-duration-title"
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
            titleId="edit-bottom-nav-title"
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
          <Modal
            title="Informações e Backup da conta"
            titleId="edit-backup-title"
            closeLabel="Fechar"
            size="md"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div className={styles.modalForm}>
              <p className={styles.modalHint}>
                Sessão local:{' '}
                <strong>
                  {persistAcrossRestarts ? 'Persistente no navegador' : 'Temporária da aba'}
                </strong>
                . Seus dados ficam isolados neste dispositivo.
              </p>

              <BackupSection onBackupRestored={refreshProfileAndGoals} />

              <div className={styles.dangerBox}>
                <button
                  type="button"
                  className={styles.dangerToggle}
                  aria-expanded={dangerOpen}
                  aria-controls="danger-delete-account-panel"
                  onClick={() => setDangerOpen((prev) => !prev)}
                >
                  <span className={styles.dangerToggleLead}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>Zona de risco · Excluir conta local</span>
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`${styles.dangerChevron} ${
                      dangerOpen ? styles.dangerChevronOpen : ''
                    }`}
                  />
                </button>

                {dangerOpen && (
                  <form
                    id="danger-delete-account-panel"
                    className={styles.dangerPanel}
                    onSubmit={handleDeleteAccountSubmit}
                    noValidate
                  >
                    {deleteError && <div className={styles.alertError}>{deleteError}</div>}
                    <Input
                      label="Confirme sua senha atual para excluir"
                      type="password"
                      autoComplete="current-password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      required
                    />
                    <Button type="submit" variant="danger" disabled={deleting}>
                      {deleting ? 'Excluindo...' : 'Excluir minha conta'}
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
}
