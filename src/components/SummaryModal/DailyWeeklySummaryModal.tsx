import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Moon,
  Target,
  Utensils,
  X,
} from 'lucide-react';
import { SummarySnapshotService, type SummarySnapshot } from '@/application/SummarySnapshotService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import type { DailyInsightIconKey } from '@/domain/summary/dailyWeeklySummary';
import type { ISODateString } from '@/domain/types';
import { useLocalDate } from '@/hooks/useLocalDate';
import { useModalBackHistory } from '@/hooks/useModalBackHistory';
import { triggerHaptic } from '@/shared/haptics';
import { registerBlockingOverlay } from '@/shared/modalPresence';
import styles from './DailyWeeklySummaryModal.module.css';

export interface DailyWeeklySummaryModalProps {
  referenceDate?: ISODateString;
  onClose: () => void;
}

function renderInsightIcon(icon: DailyInsightIconKey) {
  switch (icon) {
    case 'protein':
      return <Award size={18} className={styles.iconProtein} aria-hidden="true" />;
    case 'workout':
      return <Dumbbell size={18} className={styles.iconWorkout} aria-hidden="true" />;
    case 'calories':
      return <Flame size={18} className={styles.iconCalories} aria-hidden="true" />;
    case 'water':
      return <Droplets size={18} className={styles.iconWater} aria-hidden="true" />;
    case 'steps':
      return <Footprints size={18} className={styles.iconSteps} aria-hidden="true" />;
    case 'sleep':
      return <Moon size={18} className={styles.iconSleep} aria-hidden="true" />;
    case 'streak':
      return <Flame size={18} className={styles.iconStreak} aria-hidden="true" />;
    case 'meal':
      return <Utensils size={18} className={styles.iconMeal} aria-hidden="true" />;
    case 'focus':
    default:
      return <Target size={18} className={styles.iconFocus} aria-hidden="true" />;
  }
}

export function DailyWeeklySummaryModal({
  referenceDate,
  onClose,
}: DailyWeeklySummaryModalProps) {
  const { user } = useAuth();
  const repositories = useRepositories();
  const localToday = useLocalDate();
  const targetDate = referenceDate ?? localToday;

  const [step, setStep] = useState<1 | 2>(1);
  const [snapshot, setSnapshot] = useState<SummarySnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useModalBackHistory({
    active: true,
    onBack: () => {
      if (step === 2) {
        setStep(1);
        return;
      }
      onClose();
    },
  });

  useEffect(() => registerBlockingOverlay(), []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const service = new SummarySnapshotService({
      mealLogs: repositories.mealLogs,
      dailyHabits: repositories.dailyHabits,
      exerciseEntries: repositories.exerciseEntries,
      weightEntries: repositories.weightEntries,
      profilePlans: repositories.profilePlans,
      preferences: repositories.preferences,
    });

    async function load() {
      setLoading(true);
      try {
        const result = await service.loadSnapshot(user!.id, targetDate);
        if (active) {
          setSnapshot(result);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [repositories, targetDate, user]);

  function handleNextStep() {
    triggerHaptic('light');
    setStep(2);
  }

  function handleFinish() {
    triggerHaptic('light');
    onClose();
  }

  const items = snapshot ? (step === 1 ? snapshot.daily.wins : snapshot.daily.focusItems) : [];

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-fullscreen-title"
    >
      <div className={styles.ambientGlow} aria-hidden="true" />

      <div className={styles.sheet}>
        <header className={styles.topBar}>
          <div className={styles.progressTrack} role="group" aria-label="Progresso do resumo diário">
            <button
              type="button"
              className={`${styles.progressSegment} ${styles.progressSegmentActive}`}
              aria-label="Etapa 1: Onde você mandou bem"
              aria-current={step === 1 ? 'step' : undefined}
              onClick={() => setStep(1)}
            />
            <button
              type="button"
              className={`${styles.progressSegment} ${
                step === 2 ? styles.progressSegmentActive : ''
              }`}
              aria-label="Etapa 2: No que focar agora"
              aria-current={step === 2 ? 'step' : undefined}
              onClick={() => setStep(2)}
            />
          </div>

          <button
            type="button"
            className={styles.circleExitBtn}
            aria-label="Fechar resumo"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.centerContent}>
            <h2 id="summary-fullscreen-title" className={styles.stepTitle}>
              {step === 1 ? 'Onde você mandou bem' : 'No que focar agora'}
            </h2>

            {loading || !snapshot ? (
              <p className={styles.loadingText}>Carregando resumo...</p>
            ) : (
              <div className={styles.insightsCard}>
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`${styles.insightRow} ${idx > 0 ? styles.insightRowDivided : ''}`}
                  >
                    <span className={styles.insightIconCircle} aria-hidden="true">
                      {renderInsightIcon(item.icon)}
                    </span>
                    <p className={styles.insightText}>
                      <strong>{item.title}:</strong> {item.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <footer className={styles.footer}>
            {step === 1 ? (
              <div className={styles.stepOneFooter}>
                <button
                  type="button"
                  className={styles.nextCircleBtn}
                  aria-label="Avançar para No que focar agora"
                  onClick={handleNextStep}
                >
                  <ArrowRight size={28} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button type="button" className={styles.donePrimaryBtn} onClick={handleFinish}>
                Bora lá!
              </button>
            )}
          </footer>
        </div>
      </div>
    </div>
  );
}
