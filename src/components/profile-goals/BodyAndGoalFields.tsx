import { Minus, Plus } from 'lucide-react';
import { METABOLIC_BOUNDS } from '@/domain/metabolic/calculator';
import type { GoalType } from '@/domain/types';
import styles from './ProfileGoals.module.css';

const GOAL_PILLS: ReadonlyArray<{ value: GoalType; title: string }> = [
  { value: 'cutting', title: 'Emagrecer' },
  { value: 'maintenance', title: 'Manter' },
  { value: 'bulking', title: 'Ganhar massa' },
];

export interface BodyAndGoalFieldsProps {
  goal: GoalType;
  onGoalChange: (value: GoalType) => void;
  targetWeightKg: string;
  onTargetWeightKgChange: (value: string) => void;
}

export function BodyAndGoalFields({
  goal,
  onGoalChange,
  targetWeightKg,
  onTargetWeightKgChange,
}: BodyAndGoalFieldsProps) {
  function stepTargetWeight(deltaKg: number) {
    const parsed = Number(targetWeightKg.replace(',', '.'));
    const base =
      targetWeightKg.trim() !== '' && Number.isFinite(parsed) ? Math.round(parsed) : 70;
    const next = Math.min(
      METABOLIC_BOUNDS.maxWeightKg,
      Math.max(METABOLIC_BOUNDS.minWeightKg, base + deltaKg),
    );
    onTargetWeightKgChange(String(next));
  }

  return (
    <section className={styles.blockCard} aria-labelledby="goal-data-heading">
      <div className={styles.fieldGroup}>
        <h2 id="goal-data-heading" className={styles.blockTitle}>
          Objetivo
        </h2>
        <div className={styles.goalGrid} role="radiogroup" aria-label="Objetivo principal">
          {GOAL_PILLS.map((option) => {
            const selected = goal === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`${styles.goalPillBtn} ${selected ? styles.choiceBtnActive : ''}`}
                onClick={() => onGoalChange(option.value)}
              >
                <span className={styles.choiceTitle}>{option.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="target-weight-input" className={styles.fieldLabel}>
          Peso desejado
        </label>
        <div className={styles.targetStepperWrap}>
          <div className={styles.manualCenteredStepper}>
            <button
              type="button"
              className={styles.manualBigCircleBtn}
              aria-label="Diminuir peso desejado"
              onClick={() => stepTargetWeight(-1)}
            >
              <Minus size={17} aria-hidden="true" />
            </button>

            <div className={styles.manualCenteredInputWrap}>
              <input
                id="target-weight-input"
                type="number"
                inputMode="numeric"
                min={METABOLIC_BOUNDS.minWeightKg}
                max={METABOLIC_BOUNDS.maxWeightKg}
                step={1}
                placeholder="70"
                className={styles.manualCenteredInput}
                value={targetWeightKg}
                onChange={(e) => onTargetWeightKgChange(e.target.value)}
              />
              <span className={styles.manualCenteredUnit}>kg</span>
            </div>

            <button
              type="button"
              className={styles.manualBigCircleBtn}
              aria-label="Aumentar peso desejado"
              onClick={() => stepTargetWeight(1)}
            >
              <Plus size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
