import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  CloudOff,
  Copy,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Lock,
  ShieldCheck,
  UserPlus,
  Utensils,
} from 'lucide-react';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService } from '@/application/ExerciseService';
import { HabitMetricsService } from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { MedalBadgeArtwork } from '@/components/medals/MedalBadgeArtwork';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { VixAvatarBadge } from '@/components/Vix/VixAvatarBadge';
import { Button, Input, Modal, useToast } from '@/components/ui';
import {
  PREVIEW_FRIENDS_LIST,
  buildUserFriendCode,
  buildUserHandle,
} from '@/domain/friends/friendsPreviewData';
import type { FriendDailySnapshot, FriendPinnedMedal } from '@/domain/friends/friendsTypes';
import { evaluateUserMedals } from '@/domain/medals/medalsCatalog';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import type { FriendsDisplayMode, FriendsPrivacySettings } from '@/domain/types';
import { getAvatarFrameById } from '@/domain/vix/avatarFrameCatalog';
import { useSafeBack } from '@/hooks/useSafeBack';
import { triggerHaptic } from '@/shared/haptics';
import styles from './FriendsPage.module.css';

type FriendsTab = 'list' | 'privacy';

function clampPct(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function formatLiters(ml: number): string {
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(1).replace('.', ',')}L`;
  }
  return `${Math.round(ml)}ml`;
}

function formatCompactSteps(steps: number): string {
  if (steps >= 1000) {
    const k = steps / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace('.', ',')}k`;
  }
  return String(Math.round(steps));
}

function getMondayStartIso(todayIso: string): string {
  const [y, m, d] = todayIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toLocalISODate(dt);
}

interface GoalCellsProps {
  snapshot: FriendDailySnapshot;
}

function FriendGoalsGrid({ snapshot }: GoalCellsProps) {
  const { goals, displayMode } = snapshot;

  const calPct = clampPct(goals.calories.consumed, goals.calories.target);
  const waterPct = clampPct(goals.water.consumedMl, goals.water.targetMl);
  const exPct = clampPct(goals.exercises.weekDaysDone, goals.exercises.weekDaysGoal);
  const stepsPct = clampPct(goals.steps.current, goals.steps.target);

  const cells = [
    {
      key: 'calories',
      label: 'Calorias',
      icon: Utensils,
      visible: goals.calories.visible,
      pct: calPct,
      toneClass: styles.barCalories,
      primaryText:
        displayMode === 'percent'
          ? `${calPct}%`
          : goals.calories.consumed.toLocaleString('pt-BR'),
      secondaryText:
        displayMode === 'percent'
          ? 'da meta'
          : `/ ${goals.calories.target.toLocaleString('pt-BR')}`,
    },
    {
      key: 'water',
      label: 'Água',
      icon: Droplets,
      visible: goals.water.visible,
      pct: waterPct,
      toneClass: styles.barWater,
      primaryText: displayMode === 'percent' ? `${waterPct}%` : formatLiters(goals.water.consumedMl),
      secondaryText: displayMode === 'percent' ? 'da meta' : `/ ${formatLiters(goals.water.targetMl)}`,
    },
    {
      key: 'exercises',
      label: 'Treinos',
      icon: Dumbbell,
      visible: goals.exercises.visible,
      pct: exPct,
      toneClass: styles.barExercises,
      primaryText:
        displayMode === 'percent'
          ? `${exPct}%`
          : goals.exercises.minutesToday > 0
            ? `${goals.exercises.minutesToday}m`
            : `${goals.exercises.weekDaysDone}/${goals.exercises.weekDaysGoal}d`,
      secondaryText:
        displayMode === 'percent'
          ? 'na sem.'
          : goals.exercises.minutesToday > 0
            ? `${goals.exercises.weekDaysDone}/${goals.exercises.weekDaysGoal} sem`
            : 'na sem.',
    },
    {
      key: 'steps',
      label: 'Passos',
      icon: Footprints,
      visible: goals.steps.visible,
      pct: stepsPct,
      toneClass: styles.barSteps,
      primaryText: displayMode === 'percent' ? `${stepsPct}%` : formatCompactSteps(goals.steps.current),
      secondaryText: displayMode === 'percent' ? 'da meta' : `/ ${formatCompactSteps(goals.steps.target)}`,
    },
  ];

  return (
    <div className={styles.goalsGrid} aria-label={`Metas diárias de ${snapshot.displayName}`}>
      {cells.map((cell) => {
        const Icon = cell.icon;
        return (
          <div
            key={cell.key}
            className={`${styles.goalCell} ${!cell.visible ? styles.goalCellHidden : ''}`}
          >
            <div className={styles.goalCellHead}>
              <Icon size={12} aria-hidden="true" />
              <span>{cell.label}</span>
            </div>
            {cell.visible ? (
              <>
                <div className={styles.goalValueRow}>
                  <strong className={styles.goalPrimary}>{cell.primaryText}</strong>
                  <span className={styles.goalSecondary}>{cell.secondaryText}</span>
                </div>
                <div className={styles.goalTrack} aria-hidden="true">
                  <div
                    className={`${styles.goalFill} ${cell.pct >= 100 ? styles.barDone : cell.toneClass}`}
                    style={{ width: `${cell.pct}%` }}
                  />
                </div>
              </>
            ) : (
              <div className={styles.hiddenMetric}>
                <Lock size={11} aria-hidden="true" />
                <span>Oculto</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function FriendsPage() {
  const handleExit = useSafeBack('/perfil');
  const { user } = useAuth();
  const repositories = useRepositories();
  const uiPreferences = useUiPreferences();
  const {
    selectedVixAvatarId,
    selectedAvatarFrameId,
    selectedStreakFlameTier,
    pinnedMedalIds,
    friendsPrivacy,
    weeklyExerciseRoutine,
    weeklyFlexDays,
    weeklyFlexBonusKcal,
    updateUiPreferences,
  } = uiPreferences;
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<FriendsTab>('list');
  const [selectedFriend, setSelectedFriend] = useState<FriendDailySnapshot | null>(null);
  const [cheeredIds, setCheeredIds] = useState<Record<string, boolean>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const privacyRef = useRef<FriendsPrivacySettings>(friendsPrivacy);

  useEffect(() => {
    privacyRef.current = friendsPrivacy;
  }, [friendsPrivacy]);

  const [selfSnapshot, setSelfSnapshot] = useState<FriendDailySnapshot>(() => ({
    id: user?.id ?? 'self',
    displayName: user?.name ?? 'Você',
    handle: buildUserHandle(user?.name ?? 'atleta'),
    friendCode: buildUserFriendCode(user?.id ?? 'nutryon-local'),
    vixAvatarId: selectedVixAvatarId,
    avatarFrameId: selectedAvatarFrameId,
    streakDays: 0,
    flameTier: selectedStreakFlameTier,
    pinnedMedals: [],
    displayMode: friendsPrivacy.displayMode,
    updatedLabel: 'agora',
    goals: {
      calories: { visible: friendsPrivacy.showCalories, consumed: 0, target: 2000 },
      water: { visible: friendsPrivacy.showWater, consumedMl: 0, targetMl: 2000 },
      exercises: { visible: friendsPrivacy.showExercises, minutesToday: 0, weekDaysDone: 0, weekDaysGoal: 4 },
      steps: { visible: friendsPrivacy.showSteps, current: 0, target: 8000 },
    },
  }));

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    const today = toLocalISODate();
    const weekStart = getMondayStartIso(today);

    const trackerService = new CalorieTrackerService(
      repositories.mealLogs,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
      repositories.aiCatalog,
      repositories.tnibCatalog,
    );
    const habitService = new DailyHabitService(
      repositories.dailyHabits,
      repositories.profilePlans,
      repositories.preferences,
    );
    const habitMetricsService = new HabitMetricsService({
      dailyHabits: repositories.dailyHabits,
      mealLogs: repositories.mealLogs,
      weightEntries: repositories.weightEntries,
      profilePlans: repositories.profilePlans,
      preferences: repositories.preferences,
    });
    const exerciseService = new ExerciseService({
      exerciseEntries: repositories.exerciseEntries,
      customExercises: repositories.customExercises,
      weightEntries: repositories.weightEntries,
      profilePlans: repositories.profilePlans,
      preferences: repositories.preferences,
    });
    const nutritionService = new ProfileNutritionService(repositories.profilePlans);
    const streakService = new StreakService(
      repositories.mealLogs,
      repositories.dailyHabits,
      repositories.preferences,
    );

    async function loadSelfCard() {
      const [
        todayLog,
        todayHabit,
        waterInfo,
        refGoals,
        activePlan,
        profile,
        streak,
        allMealLogs,
        allHabits,
        allExercises,
        customFoods,
        savedMeals,
        weightEntries,
        exGoal,
      ] = await Promise.all([
        trackerService.getDailyLog(user!.id, today),
        habitService.getByDate(user!.id, today),
        habitService.getWaterSuggestion(user!.id),
        habitMetricsService.getReferenceGoals(user!.id),
        nutritionService.getActivePlan(user!.id),
        nutritionService.getProfile(user!.id),
        streakService.getSummary(user!.id, today),
        repositories.mealLogs.listByUser(user!.id),
        repositories.dailyHabits.listByUser(user!.id),
        exerciseService.listAllByUser(user!.id),
        repositories.customFoods.listByUser(user!.id),
        repositories.savedMeals.listByUser(user!.id),
        repositories.weightEntries.listByUser(user!.id),
        exerciseService.getWeeklyDaysGoal(user!.id),
      ]);

      if (!mounted) return;

      const consumed = calculateDailyTotals(todayLog.meals);
      const todayMinutes = allExercises
        .filter((e) => e.date === today)
        .reduce((acc, e) => acc + e.durationMinutes, 0);
      const weekDates = new Set(
        allExercises.filter((e) => e.date >= weekStart && e.date <= today).map((e) => e.date),
      );

      let pinnedMedals: FriendPinnedMedal[] = [];
      if (pinnedMedalIds.length > 0) {
        const medalsRes = evaluateUserMedals({
          mealLogs: allMealLogs,
          dailyHabits: allHabits,
          exerciseEntries: allExercises,
          customFoods,
          savedMeals,
          weightEntries,
          activePlan,
          userSex: profile?.sex,
          waterGoalMl: waterInfo.ml,
          sleepGoalHours: refGoals.sleep.hours,
          stepsGoal: refGoals.steps.steps,
          weeklyDaysGoal: exGoal.days,
          streakSummary: streak,
          weeklyExerciseRoutine,
          weeklyFlexDays,
          weeklyFlexBonusKcal,
          uiPreferences,
        });
        pinnedMedals = pinnedMedalIds
          .map((id) => medalsRes.medals.find((m) => m.id === id && m.unlocked))
          .filter((m): m is NonNullable<typeof m> => Boolean(m))
          .map((m) => ({
            medalId: m.id,
            title: m.title,
            emblemKey: m.emblemKey,
            tier: m.currentTier as Exclude<typeof m.currentTier, 'locked'>,
          }));
      }

      setSelfSnapshot({
        id: user!.id,
        displayName: user!.name,
        handle: buildUserHandle(user!.name),
        friendCode: buildUserFriendCode(user!.id),
        vixAvatarId: selectedVixAvatarId,
        avatarFrameId: selectedAvatarFrameId,
        streakDays: streak.currentStreak,
        flameTier: selectedStreakFlameTier,
        pinnedMedals,
        displayMode: friendsPrivacy.displayMode,
        updatedLabel: 'agora',
        goals: {
          calories: {
            visible: friendsPrivacy.showCalories,
            consumed: Math.round(consumed.kcal),
            target: Math.round(activePlan?.targetCalories ?? 2000),
          },
          water: {
            visible: friendsPrivacy.showWater,
            consumedMl: todayHabit?.waterMl ?? 0,
            targetMl: waterInfo.ml,
          },
          exercises: {
            visible: friendsPrivacy.showExercises,
            minutesToday: todayMinutes,
            weekDaysDone: weekDates.size,
            weekDaysGoal: exGoal.days,
          },
          steps: {
            visible: friendsPrivacy.showSteps,
            current: todayHabit?.steps ?? 0,
            target: refGoals.steps.steps,
          },
        },
      });
    }

    void loadSelfCard();
    return () => {
      mounted = false;
    };
  }, [
    friendsPrivacy,
    pinnedMedalIds,
    repositories,
    selectedAvatarFrameId,
    selectedStreakFlameTier,
    selectedVixAvatarId,
    uiPreferences,
    user,
    weeklyExerciseRoutine,
    weeklyFlexBonusKcal,
    weeklyFlexDays,
  ]);

  const liveSelfSnapshot = useMemo<FriendDailySnapshot>(
    () => ({
      ...selfSnapshot,
      vixAvatarId: selectedVixAvatarId,
      avatarFrameId: selectedAvatarFrameId,
      displayMode: friendsPrivacy.displayMode,
      goals: {
        calories: { ...selfSnapshot.goals.calories, visible: friendsPrivacy.showCalories },
        water: { ...selfSnapshot.goals.water, visible: friendsPrivacy.showWater },
        exercises: { ...selfSnapshot.goals.exercises, visible: friendsPrivacy.showExercises },
        steps: { ...selfSnapshot.goals.steps, visible: friendsPrivacy.showSteps },
      },
    }),
    [friendsPrivacy, selectedAvatarFrameId, selectedVixAvatarId, selfSnapshot],
  );

  async function updatePrivacy(patch: Partial<FriendsPrivacySettings>) {
    triggerHaptic('light');
    const nextPrivacy: FriendsPrivacySettings = {
      ...privacyRef.current,
      ...patch,
    };
    privacyRef.current = nextPrivacy;
    await updateUiPreferences({
      friendsPrivacy: nextPrivacy,
    });
  }

  function handleSendCheer(friend: FriendDailySnapshot) {
    if (cheeredIds[friend.id]) return;
    triggerHaptic('success');
    setCheeredIds((prev) => ({ ...prev, [friend.id]: true }));
    showToast({
      message: `Incentivo enviado para ${friend.displayName.split(' ')[0]}!`,
      tone: 'success',
    });
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(liveSelfSnapshot.friendCode);
    } catch {
      // fallback silencioso se clipboard não estiver disponível
    }
    setCopiedCode(true);
    triggerHaptic('success');
    showToast({ message: `Código ${liveSelfSnapshot.friendCode} copiado!`, tone: 'success' });
    window.setTimeout(() => setCopiedCode(false), 2200);
  }

  function handlePreviewInviteSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = inviteCodeInput.trim();
    if (!cleaned) return;
    triggerHaptic('light');
    setInviteCodeInput('');
    setAddModalOpen(false);
    showToast({
      message: `Convite para "${cleaned}" pronto para quando a sincronização online for ativada.`,
      tone: 'info',
    });
  }

  const selectedFriendFrame = selectedFriend
    ? getAvatarFrameById(selectedFriend.avatarFrameId)
    : null;

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Amigos"
          hideStatusPill
          onExit={handleExit}
          exitLabel="Fechar amigos"
        />

        <div className={styles.previewNotice} role="note">
          <CloudOff size={15} className={styles.previewNoticeIcon} aria-hidden="true" />
          <span>
            Prévia visual local — sincronização real entre contas chegará em breve.
          </span>
        </div>

        <div className={styles.controlsRow}>
          <div className={styles.segmentedTabs} role="tablist" aria-label="Abas de amigos">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'list'}
              className={`${styles.segTab} ${activeTab === 'list' ? styles.segTabActive : ''}`}
              onClick={() => setActiveTab('list')}
            >
              Amigos ({PREVIEW_FRIENDS_LIST.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'privacy'}
              className={`${styles.segTab} ${activeTab === 'privacy' ? styles.segTabActive : ''}`}
              onClick={() => setActiveTab('privacy')}
            >
              Privacidade
            </button>
          </div>

          <button
            type="button"
            className={styles.addFriendBtn}
            onClick={() => setAddModalOpen(true)}
          >
            <UserPlus size={15} aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </div>

        {activeTab === 'list' ? (
          <>
            <section className={styles.sectionBlock} aria-labelledby="self-card-heading">
              <div className={styles.sectionHeader}>
                <h2 id="self-card-heading" className={styles.sectionLabel}>
                  Seu cartão público
                </h2>
                <span className={styles.codePill}>{liveSelfSnapshot.friendCode}</span>
              </div>

              <article className={`${styles.friendCard} ${styles.selfCard}`}>
                <div className={styles.friendTop}>
                  <VixAvatarBadge
                    avatarId={liveSelfSnapshot.vixAvatarId}
                    frameId={liveSelfSnapshot.avatarFrameId}
                    size="md"
                    alt={liveSelfSnapshot.displayName}
                  />
                  <div className={styles.friendIdentity}>
                    <div className={styles.nameMedalsRow}>
                      <strong className={styles.friendName}>
                        {liveSelfSnapshot.displayName.split(' ')[0]} (Você)
                      </strong>
                      {liveSelfSnapshot.pinnedMedals.length > 0 && (
                        <span className={styles.miniMedalsRow} aria-label="Suas medalhas fixadas">
                          {liveSelfSnapshot.pinnedMedals.map((medal) => (
                            <MedalBadgeArtwork
                              key={medal.medalId}
                              emblemKey={medal.emblemKey}
                              tier={medal.tier}
                              size={19}
                            />
                          ))}
                        </span>
                      )}
                    </div>
                    <span className={styles.friendMeta}>
                      {liveSelfSnapshot.handle} ·{' '}
                      {friendsPrivacy.displayMode === 'percent' ? 'Modo %' : 'Valores exatos'}
                    </span>
                  </div>
                  <span className={styles.streakPill} title="Sua sequência atual">
                    <Flame size={13} aria-hidden="true" />
                    <strong>{liveSelfSnapshot.streakDays}</strong>
                  </span>
                </div>

                <FriendGoalsGrid snapshot={liveSelfSnapshot} />
              </article>
            </section>

            <section className={styles.sectionBlock} aria-labelledby="friends-list-heading">
              <div className={styles.sectionHeader}>
                <h2 id="friends-list-heading" className={styles.sectionLabel}>
                  Metas de hoje
                </h2>
                <span className={styles.sectionHint}>Toque para incentivar</span>
              </div>

              <div className={styles.friendsList}>
                {PREVIEW_FRIENDS_LIST.map((friend) => (
                  <button
                    key={friend.id}
                    type="button"
                    className={`${styles.friendCard} ${styles.friendCardInteractive}`}
                    onClick={() => setSelectedFriend(friend)}
                    aria-label={`Ver detalhes de ${friend.displayName}`}
                  >
                    <div className={styles.friendTop}>
                      <VixAvatarBadge
                        avatarId={friend.vixAvatarId}
                        frameId={friend.avatarFrameId}
                        size="md"
                        alt={friend.displayName}
                      />
                      <div className={styles.friendIdentity}>
                        <div className={styles.nameMedalsRow}>
                          <strong className={styles.friendName}>{friend.displayName}</strong>
                          {friend.pinnedMedals.length > 0 && (
                            <span
                              className={styles.miniMedalsRow}
                              aria-label={`Medalhas de ${friend.displayName}`}
                            >
                              {friend.pinnedMedals.slice(0, 3).map((medal) => (
                                <MedalBadgeArtwork
                                  key={medal.medalId}
                                  emblemKey={medal.emblemKey}
                                  tier={medal.tier}
                                  size={19}
                                />
                              ))}
                            </span>
                          )}
                        </div>
                        <span className={styles.friendMeta}>
                          {friend.handle} · {friend.updatedLabel}
                        </span>
                      </div>
                      <span className={styles.streakPill} title={`${friend.streakDays} dias de sequência`}>
                        <Flame size={13} aria-hidden="true" />
                        <strong>{friend.streakDays}</strong>
                      </span>
                    </div>

                    <FriendGoalsGrid snapshot={friend} />
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : (
          <section className={styles.privacySection} aria-label="Privacidade com amigos">
            <div className={styles.privacyCard}>
              <div className={styles.privacyHead}>
                <ShieldCheck size={18} className={styles.privacyIcon} aria-hidden="true" />
                <div>
                  <strong className={styles.privacyTitle}>Modo de exibição das metas</strong>
                  <p className={styles.privacyDesc}>
                    Escolha se seus amigos veem números exatos ou apenas o percentual do dia.
                  </p>
                </div>
              </div>

              <div className={styles.modeChoiceRow} role="radiogroup" aria-label="Formato das metas">
                {(
                  [
                    { id: 'values', label: 'Valores exatos', example: 'Ex.: 1.840 / 2.200 kcal' },
                    { id: 'percent', label: 'Apenas %', example: 'Ex.: 84% da meta' },
                  ] as ReadonlyArray<{ id: FriendsDisplayMode; label: string; example: string }>
                ).map((option) => {
                  const selected = friendsPrivacy.displayMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`${styles.modeChoiceBtn} ${selected ? styles.modeChoiceBtnActive : ''}`}
                      onClick={() => void updatePrivacy({ displayMode: option.id })}
                    >
                      <strong>{option.label}</strong>
                      <span>{option.example}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.privacyCard}>
              <strong className={styles.privacyTitle}>Metas visíveis para amigos</strong>
              <p className={styles.privacyDesc}>
                Seu cardápio detalhado, peso corporal e anotações nunca são compartilhados.
              </p>

              <div className={styles.toggleList}>
                {(
                  [
                    {
                      key: 'showCalories',
                      label: 'Calorias do dia',
                      checked: friendsPrivacy.showCalories,
                    },
                    {
                      key: 'showWater',
                      label: 'Água',
                      checked: friendsPrivacy.showWater,
                    },
                    {
                      key: 'showExercises',
                      label: 'Exercícios',
                      checked: friendsPrivacy.showExercises,
                    },
                    {
                      key: 'showSteps',
                      label: 'Passos',
                      checked: friendsPrivacy.showSteps,
                    },
                  ] as const
                ).map((row) => (
                  <label key={row.key} className={styles.toggleRow}>
                    <span className={styles.toggleLabel}>{row.label}</span>
                    <input
                      type="checkbox"
                      checked={row.checked}
                      className={styles.toggleInput}
                      onChange={(e) => void updatePrivacy({ [row.key]: e.target.checked })}
                    />
                  </label>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {selectedFriend && (
        <Modal
          title={selectedFriend.displayName}
          subtitle={`${selectedFriend.handle} · ${selectedFriend.updatedLabel}`}
          titleId="friend-detail-modal-title"
          closeLabel="Fechar detalhes do amigo"
          size="sm"
          mobileMode="sheet"
          onClose={() => setSelectedFriend(null)}
        >
          <div className={styles.detailBody}>
            <div className={styles.detailHero}>
              <VixAvatarBadge
                avatarId={selectedFriend.vixAvatarId}
                frameId={selectedFriend.avatarFrameId}
                size="lg"
                alt={selectedFriend.displayName}
              />
              <div className={styles.detailMeta}>
                <span className={styles.streakPill}>
                  <Flame size={14} aria-hidden="true" />
                  <strong>{selectedFriend.streakDays} dias seguidos</strong>
                </span>
                {selectedFriendFrame && selectedFriendFrame.id !== 'frame_none' && (
                  <span className={styles.frameLabel}>Borda: {selectedFriendFrame.name}</span>
                )}
              </div>
            </div>

            {selectedFriend.pinnedMedals.length > 0 && (
              <div className={styles.detailMedalsSection}>
                <span className={styles.detailSubHeading}>Medalhas em destaque</span>
                <div className={styles.detailMedalsRow}>
                  {selectedFriend.pinnedMedals.slice(0, 3).map((medal) => (
                    <div key={medal.medalId} className={styles.detailMedalChip}>
                      <MedalBadgeArtwork
                        emblemKey={medal.emblemKey}
                        tier={medal.tier}
                        size={30}
                      />
                      <span>{medal.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <FriendGoalsGrid snapshot={selectedFriend} />

            <Button
              type="button"
              variant={cheeredIds[selectedFriend.id] ? 'secondary' : 'primary'}
              fullWidth
              disabled={Boolean(cheeredIds[selectedFriend.id])}
              onClick={() => handleSendCheer(selectedFriend)}
            >
              {cheeredIds[selectedFriend.id] ? (
                <>
                  <Check size={16} aria-hidden="true" />
                  <span>Incentivo enviado hoje</span>
                </>
              ) : (
                <>
                  <Heart size={16} aria-hidden="true" />
                  <span>Mandar incentivo</span>
                </>
              )}
            </Button>
          </div>
        </Modal>
      )}

      {addModalOpen && (
        <Modal
          title="Adicionar amigo"
          subtitle="Compartilhe seu código VIX ou adicione um amigo pelo código dele."
          titleId="add-friend-modal-title"
          closeLabel="Fechar adicionar amigo"
          size="sm"
          mobileMode="sheet"
          onClose={() => setAddModalOpen(false)}
        >
          <div className={styles.addBody}>
            <div className={styles.myCodeBox}>
              <div>
                <span className={styles.myCodeLabel}>Seu código de amigo</span>
                <strong className={styles.myCodeValue}>{liveSelfSnapshot.friendCode}</strong>
                <span className={styles.myCodeHandle}>{liveSelfSnapshot.handle}</span>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyCode()}>
                {copiedCode ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
              </Button>
            </div>

            <form className={styles.inviteForm} onSubmit={handlePreviewInviteSubmit} noValidate>
              <Input
                label="Código ou @usuário do amigo"
                placeholder="Ex.: NTR-7K4M ou @lucasandrade"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
              />
              <Button type="submit" fullWidth disabled={!inviteCodeInput.trim()}>
                Enviar convite
              </Button>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
