import { useMemo, useState } from 'react';
import {
  Activity,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Check,
  Droplets,
  Flame,
  Footprints,
  Minus,
  Plus,
  Scale,
  TrendingUp,
  User,
  Zap,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { notifyOnboardingStatusUpdated } from '@/application/OnboardingStatusService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Button, Input } from '@/components/ui';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import {
  ACTIVITY_LABELS,
  calculateAgeFromBirthDate,
  calculateMetabolicMetrics,
  calculateSuggestedWaterMl,
  METABOLIC_BOUNDS,
  validateMetabolicInput,
} from '@/domain/metabolic/calculator';
import { generateNutritionScenarios } from '@/domain/metabolic/recommendations';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ActivityLevel, BiologicalSex, GoalType, InterfaceMode } from '@/domain/types';
import {
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  validateName,
  validateRegistrationInput,
} from '@/domain/validation/authValidators';
import { getVixAvatarById, VIX_CATALOG } from '@/domain/vix/vixCatalog';
import { notifySetupUpdated } from '@/hooks/useSetupStatus';
import styles from './OnboardingPage.module.css';

const TOTAL_STEPS = 7;

const COMMON_VIX_AVATARS = VIX_CATALOG.filter((item) => item.category === 'common');

const GOAL_CARDS: ReadonlyArray<{
  value: GoalType;
  title: string;
  desc: string;
  icon: typeof Flame;
}> = [
  {
    value: 'cutting',
    title: 'Emagrecer',
    desc: 'Reduzir medidas com equilíbrio e preservação de massa',
    icon: Flame,
  },
  {
    value: 'maintenance',
    title: 'Manter peso',
    desc: 'Sustentar sua composição atual com consistência',
    icon: Scale,
  },
  {
    value: 'bulking',
    title: 'Ganhar massa',
    desc: 'Energia extra controlada para evoluir nos treinos',
    icon: TrendingUp,
  },
];

const ROUTINE_CARDS: ReadonlyArray<{ key: ActivityLevel; icon: typeof Armchair }> = [
  { key: 'sedentary', icon: Armchair },
  { key: 'light', icon: Footprints },
  { key: 'moderate', icon: Activity },
  { key: 'active', icon: Flame },
  { key: 'very_active', icon: Zap },
];

const EXPERIENCE_DESCRIPTIONS: Record<InterfaceMode, string> = {
  standard:
    'Mostra o painel completo com arco de calorias, detalhamento de proteínas, carboidratos, gorduras e atalhos completos.',
  simplified:
    'Visual limpo e direto para o celular, com foco em um nutriente principal, botões amplos e porções caseiras.',
};

const STEP_HEADINGS: ReadonlyArray<{ title: string; subtitle?: string }> = [
  {
    title: 'Olá! Eu sou o VIX',
    subtitle: 'Vamos deixar tudo pronto em menos de 1 minuto.',
  },
  {
    title: 'Conte um pouco sobre você',
    subtitle: 'Usamos esses dados apenas para personalizar suas metas.',
  },
  {
    title: 'Qual é o seu objetivo?',
  },
  {
    title: 'Escolha o que mais representa sua rotina',
  },
  {
    title: 'Escolha seu VIX inicial',
    subtitle: 'Você poderá desbloquear novos estilos usando o app.',
  },
  {
    title: 'Sua sugestão diária',
    subtitle: 'Você pode ajustar esses valores quando quiser em Perfil e Metas.',
  },
  {
    title: 'Escolha como quer ver o app',
  },
];

export function OnboardingPage() {
  const { user, register, rememberSessionDefault, updateAccount } = useAuth();
  const { selectedVixAvatarId, birthDate: savedBirthDate, updateUiPreferences } = useUiPreferences();
  const repositories = useRepositories();
  const navigate = useNavigate();

  const profileService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const today = toLocalISODate();

  const [step, setStep] = useState(1);
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward');
  const [displayName, setDisplayName] = useState(user?.name ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [birthDate, setBirthDate] = useState(savedBirthDate ?? '');
  const [ageYears, setAgeYears] = useState('');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [goal, setGoal] = useState<GoalType>('maintenance');
  const [targetWeightKg, setTargetWeightKg] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [chosenAvatarId, setChosenAvatarId] = useState(
    COMMON_VIX_AVATARS.some((item) => item.id === selectedVixAvatarId)
      ? selectedVixAvatarId
      : COMMON_VIX_AVATARS[0].id,
  );
  const [experienceMode, setExperienceMode] = useState<InterfaceMode>('standard');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeVixAvatar = useMemo(() => getVixAvatarById(chosenAvatarId), [chosenAvatarId]);

  const parsedAge = Number(ageYears);
  const parsedWeight = Number(weightKg.replace(',', '.'));
  const parsedHeight = Number(heightCm.replace(',', '.'));
  const parsedTargetWeight =
    targetWeightKg.trim() !== '' ? Number(targetWeightKg.replace(',', '.')) : null;

  const previewResult = useMemo(() => {
    const validationErr = validateMetabolicInput({
      sex,
      ageYears: parsedAge,
      weightKg: parsedWeight,
      heightCm: parsedHeight,
      activityLevel,
    });
    if (validationErr) return null;

    const metrics = calculateMetabolicMetrics({
      sex,
      ageYears: parsedAge,
      weightKg: parsedWeight,
      heightCm: parsedHeight,
      activityLevel,
    });
    const scenarios = generateNutritionScenarios({
      sex,
      weightKg: parsedWeight,
      bmrKcal: metrics.bmrKcal,
      tdeeKcal: metrics.tdeeKcal,
      goal,
    });
    return { metrics, scenario: scenarios[0] };
  }, [activityLevel, goal, parsedAge, parsedHeight, parsedWeight, sex]);

  function handleBirthDateUpdate(nextBirthDate: string) {
    setBirthDate(nextBirthDate);
    const computed = calculateAgeFromBirthDate(nextBirthDate, today);
    if (computed !== null) {
      setAgeYears(String(computed));
    }
  }

  function suggestDefaultTargetWeight(selectedGoal: GoalType, currentKg: number): string {
    if (!Number.isFinite(currentKg) || currentKg < METABOLIC_BOUNDS.minWeightKg) return '';
    if (selectedGoal === 'cutting') {
      return String(Math.max(METABOLIC_BOUNDS.minWeightKg, Math.round((currentKg - 3) * 2) / 2));
    }
    if (selectedGoal === 'bulking') {
      return String(Math.min(METABOLIC_BOUNDS.maxWeightKg, Math.round((currentKg + 3) * 2) / 2));
    }
    return String(Math.round(currentKg * 2) / 2);
  }

  function stepTargetWeight(deltaKg: number) {
    const base =
      parsedTargetWeight !== null && Number.isFinite(parsedTargetWeight)
        ? parsedTargetWeight
        : Number.isFinite(parsedWeight) && parsedWeight >= METABOLIC_BOUNDS.minWeightKg
          ? parsedWeight
          : 70;
    const next = Math.min(
      METABOLIC_BOUNDS.maxWeightKg,
      Math.max(METABOLIC_BOUNDS.minWeightKg, Math.round((base + deltaKg) * 2) / 2),
    );
    setTargetWeightKg(String(next));
  }

  function buildSuggestionWhyText(): string {
    const routineLabel = ACTIVITY_LABELS[activityLevel].label.toLowerCase();
    const targetPhrase =
      parsedTargetWeight !== null && Number.isFinite(parsedTargetWeight)
        ? ` rumo aos ${parsedTargetWeight.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`
        : '';

    if (goal === 'cutting') {
      return `Definimos um déficit leve e sustentável considerando sua rotina ${routineLabel} e suas medidas, mantendo boas proteínas para preservar massa magra${targetPhrase}.`;
    }
    if (goal === 'bulking') {
      return `Definimos um leve superávit calórico alinhado à sua rotina ${routineLabel}, garantindo energia para treinar e proteínas adequadas para ganhar massa${targetPhrase}.`;
    }
    return `Definimos um equilíbrio diário alinhado à sua rotina ${routineLabel} e às suas medidas atuais para sustentar energia e manter seu peso${targetPhrase}.`;
  }

  async function handleNext() {
    setError(null);

    if (step === 1) {
      if (!user) {
        const regError = validateRegistrationInput({
          name: displayName,
          email,
          password,
          confirmPassword,
          acceptTerms,
        });
        if (regError) {
          setError(regError);
          return;
        }
        const existing = await repositories.users.findByEmail(normalizeEmail(email));
        if (existing) {
          setError('Este e-mail já está cadastrado neste navegador.');
          return;
        }
      } else {
        const nameError = validateName(displayName);
        if (nameError) {
          setError(nameError);
          return;
        }
      }
      setStepDirection('forward');
      setStep(2);
      return;
    }

    if (step === 2) {
      if (ageYears.trim() === '' || weightKg.trim() === '' || heightCm.trim() === '') {
        setError('Preencha sua idade, peso atual e altura para continuar.');
        return;
      }
      const errMsg = validateMetabolicInput({
        sex,
        ageYears: parsedAge,
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        activityLevel,
      });
      if (errMsg) {
        setError(errMsg);
        return;
      }
      if (targetWeightKg.trim() === '') {
        setTargetWeightKg(suggestDefaultTargetWeight(goal, parsedWeight));
      }
      setStepDirection('forward');
      setStep(3);
      return;
    }

    if (step === 3) {
      if (
        parsedTargetWeight !== null &&
        (!Number.isFinite(parsedTargetWeight) ||
          parsedTargetWeight < METABOLIC_BOUNDS.minWeightKg ||
          parsedTargetWeight > METABOLIC_BOUNDS.maxWeightKg)
      ) {
        setError(
          `O peso desejado deve estar entre ${METABOLIC_BOUNDS.minWeightKg} e ${METABOLIC_BOUNDS.maxWeightKg} kg.`,
        );
        return;
      }
      setStepDirection('forward');
      setStep(4);
      return;
    }

    if (step < TOTAL_STEPS) {
      setStepDirection('forward');
      setStep((prev) => prev + 1);
    }
  }

  async function ensureOnboardingUser() {
    if (user) {
      const trimmedName = displayName.trim();
      if (trimmedName && trimmedName !== user.name) {
        return updateAccount({ name: trimmedName, email: user.email });
      }
      return user;
    }

    return register({
      name: displayName,
      email,
      password,
      confirmPassword,
      acceptTerms,
      persistAcrossRestarts: rememberSessionDefault,
    });
  }

  async function handleSkip() {
    setError(null);
    setSaving(true);
    try {
      const targetUser = await ensureOnboardingUser();
      await updateUiPreferences({ onboardingCompleted: true }, targetUser.id);
      notifyOnboardingStatusUpdated();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
      } else {
        setError('Não foi possível concluir seu acesso agora. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleFinish() {
    setError(null);
    setSaving(true);

    try {
      const targetUser = await ensureOnboardingUser();

      if (previewResult) {
        const result = await profileService.calculateAndSaveProfile(targetUser.id, {
          sex,
          ageYears: parsedAge,
          weightKg: parsedWeight,
          heightCm: parsedHeight,
          activityLevel,
          goal,
          targetWeightKg: parsedTargetWeight,
        });
        await profileService.activateScenario(targetUser.id, result.metrics, result.scenarios[0]);
      }

      await updateUiPreferences(
        {
          selectedVixAvatarId: chosenAvatarId,
          ...(birthDate && isValidISODate(birthDate) ? { birthDate } : {}),
          interfaceMode: experienceMode,
          ...(experienceMode === 'simplified'
            ? { simplifiedHouseholdMeasuresEnabled: true }
            : {}),
          onboardingCompleted: true,
        },
        targetUser.id,
      );

      notifySetupUpdated();
      notifyOnboardingStatusUpdated();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
      } else {
        setError('Não foi possível salvar sua configuração inicial. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  }

  const currentHeading = STEP_HEADINGS[step - 1] ?? STEP_HEADINGS[0];
  const progressPct = Math.round((step / TOTAL_STEPS) * 100);

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topHeader}>
          <div className={styles.topBar}>
            <span className={styles.stepLabel}>
              Passo {step} de {TOTAL_STEPS}
            </span>
            {!user && step === 1 ? (
              <Link to="/login" className={styles.skipBtn}>
                Já tenho conta
              </Link>
            ) : (
              <button
                type="button"
                className={styles.skipBtn}
                disabled={saving}
                onClick={() => void handleSkip()}
              >
                Pular por enquanto
              </button>
            )}
          </div>

          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label="Progresso da configuração inicial"
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
            aria-valuenow={step}
          >
            <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
          </div>
        </header>

        <main className={styles.mainStage}>
          <div className={`${styles.headingBlock} ${step === 1 ? styles.headingWelcome : ''}`}>
            {step === 1 && (
              <div className={styles.vixPreviewWrap}>
                <VixInteractiveAvatar avatar={activeVixAvatar} size="sm" interactive={false} />
              </div>
            )}
            <h1 className={styles.title}>{currentHeading.title}</h1>
            {currentHeading.subtitle && (
              <p className={styles.subtitle}>{currentHeading.subtitle}</p>
            )}
          </div>

          {error && (
            <div className={styles.alertError} role="alert">
              {error}
            </div>
          )}

          <div
            key={step}
            className={`${styles.stageBody} ${
              stepDirection === 'forward' ? styles.stageSlideForward : styles.stageSlideBackward
            }`}
          >
            {step === 1 && (
              <div className={styles.stepOneFields}>
                <Input
                  label="Como você prefere ser chamado?"
                  type="text"
                  autoComplete="name"
                  placeholder="Seu nome"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />

                {!user && (
                  <>
                    <Input
                      label="E-mail"
                      type="email"
                      autoComplete="email"
                      placeholder="voce@exemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />

                    <div className={styles.fieldsGrid}>
                      <Input
                        label="Senha"
                        type="password"
                        autoComplete="new-password"
                        placeholder={`Mín. ${MIN_PASSWORD_LENGTH} caracteres`}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <Input
                        label="Confirmar senha"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Repita a senha"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>

                    <label className={styles.termsRow}>
                      <input
                        type="checkbox"
                        className={styles.termsCheckbox}
                        checked={acceptTerms}
                        onChange={(e) => setAcceptTerms(e.target.checked)}
                      />
                      <span className={styles.termsLabel}>
                        Li e aceito os{' '}
                        <Link to="/termos" className={styles.termsLink}>
                          Termos de Uso
                        </Link>{' '}
                        e a{' '}
                        <Link to="/privacidade" className={styles.termsLink}>
                          Política de Privacidade
                        </Link>
                        .
                      </span>
                    </label>
                  </>
                )}
              </div>
            )}

            {step === 2 && (
              <>
                <div className={styles.sexRow} role="radiogroup" aria-label="Sexo biológico">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={sex === 'male'}
                    className={`${styles.visualOptionCard} ${
                      sex === 'male' ? styles.visualOptionCardActive : ''
                    }`}
                    onClick={() => setSex('male')}
                  >
                    <span className={styles.optionIconWrap} aria-hidden="true">
                      <User size={18} />
                    </span>
                    <span className={styles.optionTitle}>Masculino</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={sex === 'female'}
                    className={`${styles.visualOptionCard} ${
                      sex === 'female' ? styles.visualOptionCardActive : ''
                    }`}
                    onClick={() => setSex('female')}
                  >
                    <span className={styles.optionIconWrap} aria-hidden="true">
                      <User size={18} />
                    </span>
                    <span className={styles.optionTitle}>Feminino</span>
                  </button>
                </div>

                <div className={styles.fieldsGrid}>
                  <Input
                    label="Data de nascimento"
                    type="date"
                    max={today}
                    value={birthDate}
                    onChange={(e) => handleBirthDateUpdate(e.target.value)}
                  />
                  <Input
                    label="Idade"
                    type="number"
                    min={14}
                    max={100}
                    step={1}
                    unit="anos"
                    placeholder="Ex.: 28"
                    value={ageYears}
                    onChange={(e) => setAgeYears(e.target.value)}
                    required
                  />
                  <Input
                    label="Peso atual"
                    type="number"
                    min={30}
                    max={300}
                    step="0.1"
                    unit="kg"
                    placeholder="Ex.: 76"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    required
                  />
                  <Input
                    label="Altura"
                    type="number"
                    min={100}
                    max={250}
                    step={1}
                    unit="cm"
                    placeholder="Ex.: 175"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className={styles.goalCardsStack} role="radiogroup" aria-label="Objetivo principal">
                  {GOAL_CARDS.map((option) => {
                    const Icon = option.icon;
                    const selected = goal === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`${styles.visualOptionCard} ${
                          selected ? styles.visualOptionCardActive : ''
                        }`}
                        onClick={() => {
                          setGoal(option.value);
                          setTargetWeightKg(suggestDefaultTargetWeight(option.value, parsedWeight));
                        }}
                      >
                        <span className={styles.optionIconWrap} aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <div className={styles.optionTextWrap}>
                          <span className={styles.optionTitle}>{option.title}</span>
                          <span className={styles.optionDesc}>{option.desc}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className={styles.targetWeightCard}>
                  <span className={styles.targetWeightLabel}>Seu foco · Peso desejado</span>
                  <div className={styles.targetStepperRow}>
                    <button
                      type="button"
                      className={styles.stepperCircleBtn}
                      aria-label="Diminuir peso desejado"
                      onClick={() => stepTargetWeight(-0.5)}
                    >
                      <Minus size={20} aria-hidden="true" />
                    </button>

                    <div className={styles.stepperInputWrap}>
                      <input
                        type="number"
                        aria-label="Peso desejado"
                        className={styles.stepperValueInput}
                        min={METABOLIC_BOUNDS.minWeightKg}
                        max={METABOLIC_BOUNDS.maxWeightKg}
                        step="0.5"
                        placeholder="—"
                        value={targetWeightKg}
                        onChange={(e) => setTargetWeightKg(e.target.value)}
                      />
                      <span className={styles.stepperUnit}>kg</span>
                    </div>

                    <button
                      type="button"
                      className={styles.stepperCircleBtn}
                      aria-label="Aumentar peso desejado"
                      onClick={() => stepTargetWeight(0.5)}
                    >
                      <Plus size={20} aria-hidden="true" />
                    </button>
                  </div>
                  <p className={styles.targetWeightHint}>
                    Todo o acompanhamento do app vai priorizar esse alvo.
                  </p>
                </div>
              </>
            )}

            {step === 4 && (
              <div className={styles.cardsStack} role="radiogroup" aria-label="Nível de atividade">
                {ROUTINE_CARDS.map((item) => {
                  const Icon = item.icon;
                  const info = ACTIVITY_LABELS[item.key];
                  const active = activityLevel === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.visualOptionCard} ${
                        active ? styles.visualOptionCardActive : ''
                      }`}
                      onClick={() => setActivityLevel(item.key)}
                    >
                      <span className={styles.optionIconWrap} aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <div className={styles.optionTextWrap}>
                        <span className={styles.optionTitle}>{info.label}</span>
                        <span className={styles.optionDesc}>{info.description}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 5 && (
              <div className={styles.vixGrid} role="radiogroup" aria-label="Escolher avatar VIX inicial">
                {COMMON_VIX_AVATARS.map((item) => {
                  const selected = item.id === chosenAvatarId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`${styles.vixOption} ${selected ? styles.vixOptionSelected : ''}`}
                      onClick={() => setChosenAvatarId(item.id)}
                    >
                      <img
                        src={item.imagePath}
                        alt={item.name}
                        className={styles.vixThumb}
                        draggable={false}
                      />
                      <span className={styles.vixName}>{item.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 6 && previewResult && (
              <section className={styles.suggestionExpandedCard} aria-label="Sugestão diária personalizada">
                <div className={styles.suggestionHero}>
                  <div>
                    <span className={styles.suggestionEyebrow}>Sugestão diária personalizada</span>
                    <div className={styles.suggestionCalRow}>
                      <strong className={styles.suggestionCalories}>
                        {previewResult.scenario.targetCalories.toLocaleString('pt-BR')}
                      </strong>
                      <span className={styles.suggestionUnit}>kcal / dia</span>
                    </div>
                  </div>
                </div>

                <div className={styles.suggestionMacroGrid}>
                  <div className={`${styles.suggestionMacroItem} ${styles.macroProtein}`}>
                    <div className={styles.suggestionMacroTop}>
                      <span className={styles.suggestionMacroLabel}>Proteínas</span>
                      <span className={styles.suggestionMacroPct}>
                        {previewResult.scenario.proteinPct}%
                      </span>
                    </div>
                    <strong className={styles.suggestionMacroVal}>
                      {previewResult.scenario.proteinG} g
                    </strong>
                    <div className={styles.suggestionMacroBarTrack} aria-hidden="true">
                      <div
                        className={`${styles.suggestionMacroBarFill} ${styles.macroBarProtein}`}
                        style={{ width: `${previewResult.scenario.proteinPct}%` }}
                      />
                    </div>
                  </div>

                  <div className={`${styles.suggestionMacroItem} ${styles.macroCarbs}`}>
                    <div className={styles.suggestionMacroTop}>
                      <span className={styles.suggestionMacroLabel}>Carboidratos</span>
                      <span className={styles.suggestionMacroPct}>
                        {previewResult.scenario.carbsPct}%
                      </span>
                    </div>
                    <strong className={styles.suggestionMacroVal}>
                      {previewResult.scenario.carbsG} g
                    </strong>
                    <div className={styles.suggestionMacroBarTrack} aria-hidden="true">
                      <div
                        className={`${styles.suggestionMacroBarFill} ${styles.macroBarCarbs}`}
                        style={{ width: `${previewResult.scenario.carbsPct}%` }}
                      />
                    </div>
                  </div>

                  <div className={`${styles.suggestionMacroItem} ${styles.macroFat}`}>
                    <div className={styles.suggestionMacroTop}>
                      <span className={styles.suggestionMacroLabel}>Gorduras</span>
                      <span className={styles.suggestionMacroPct}>
                        {previewResult.scenario.fatPct}%
                      </span>
                    </div>
                    <strong className={styles.suggestionMacroVal}>
                      {previewResult.scenario.fatG} g
                    </strong>
                    <div className={styles.suggestionMacroBarTrack} aria-hidden="true">
                      <div
                        className={`${styles.suggestionMacroBarFill} ${styles.macroBarFat}`}
                        style={{ width: `${previewResult.scenario.fatPct}%` }}
                      />
                    </div>
                  </div>

                  <div className={`${styles.suggestionMacroItem} ${styles.macroWater}`}>
                    <div className={styles.suggestionMacroTop}>
                      <span className={styles.suggestionMacroLabel}>Hidratação</span>
                      <Droplets size={14} aria-hidden="true" color="#38bdf8" />
                    </div>
                    <strong className={styles.suggestionMacroVal}>
                      {calculateSuggestedWaterMl(parsedWeight).toLocaleString('pt-BR')} ml
                    </strong>
                    <div className={styles.suggestionMacroBarTrack} aria-hidden="true">
                      <div
                        className={`${styles.suggestionMacroBarFill} ${styles.macroBarWater}`}
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.suggestionWhyBox}>
                  <strong className={styles.suggestionWhyTitle}>Por que essa escolha?</strong>
                  <p className={styles.suggestionWhyText}>{buildSuggestionWhyText()}</p>
                </div>
              </section>
            )}

            {step === 7 && (
              <>
                <div
                  className={styles.experienceGrid}
                  role="radiogroup"
                  aria-label="Escolher experiência de interface"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={experienceMode === 'standard'}
                    className={`${styles.experienceCard} ${
                      experienceMode === 'standard' ? styles.experienceCardActive : ''
                    }`}
                    onClick={() => setExperienceMode('standard')}
                  >
                    <div className={styles.mockupFrame} aria-hidden="true">
                      <div className={styles.mockupHeader}>
                        <span className={styles.mockupDotLine} />
                        <span className={styles.mockupPill} />
                      </div>
                      <div className={styles.mockupArcBox}>
                        <div className={styles.mockupArc} />
                        <div className={styles.mockupBars3}>
                          <span className={styles.mockupBarProtein} />
                          <span className={styles.mockupBarCarbs} />
                          <span className={styles.mockupBarFat} />
                        </div>
                      </div>
                      <div className={styles.mockupRows}>
                        <span className={styles.mockupMiniRow} />
                        <span className={styles.mockupMiniRow} />
                      </div>
                    </div>
                    <span className={styles.experienceTitle}>Padrão</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={experienceMode === 'simplified'}
                    className={`${styles.experienceCard} ${
                      experienceMode === 'simplified' ? styles.experienceCardActive : ''
                    }`}
                    onClick={() => setExperienceMode('simplified')}
                  >
                    <div className={styles.mockupFrame} aria-hidden="true">
                      <div className={styles.mockupHeader}>
                        <span className={styles.mockupDotLine} />
                        <span className={styles.mockupPill} />
                      </div>
                      <div className={styles.mockupBigCard}>
                        <span className={styles.mockupBigNumber} />
                        <span className={styles.mockupSingleBar} />
                      </div>
                      <div className={styles.mockupBigActions}>
                        <span className={styles.mockupActionBtn} />
                        <span className={styles.mockupActionBtn} />
                      </div>
                    </div>
                    <span className={styles.experienceTitle}>Simplificado</span>
                  </button>
                </div>

                <div className={styles.experienceDescBox} role="note">
                  {EXPERIENCE_DESCRIPTIONS[experienceMode]}
                </div>
              </>
            )}
          </div>
        </main>

        <footer className={styles.footerActions}>
          {step > 1 && (
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => {
                setError(null);
                setStepDirection('backward');
                setStep((prev) => Math.max(1, prev - 1));
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Voltar
            </Button>
          )}

          {step < TOTAL_STEPS ? (
            <Button type="button" className={styles.footerPrimary} onClick={() => void handleNext()}>
              Continuar
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              className={styles.footerPrimary}
              disabled={saving}
              onClick={() => void handleFinish()}
            >
              <Check size={16} aria-hidden="true" />
              {saving ? 'Salvando...' : 'Ir para o Painel'}
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}
