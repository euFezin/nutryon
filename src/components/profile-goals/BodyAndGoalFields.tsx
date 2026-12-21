import { Input } from '@/components/ui';
import { calculateAgeFromBirthDate } from '@/domain/metabolic/calculator';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type { BiologicalSex, GoalType } from '@/domain/types';
import styles from './ProfileGoals.module.css';

const GOAL_CARDS: ReadonlyArray<{ value: GoalType; title: string; desc: string }> = [
  { value: 'cutting', title: 'Emagrecer', desc: 'Reduzir gordura preservando massa magra' },
  { value: 'maintenance', title: 'Manter peso', desc: 'Equilíbrio estável para sua rotina' },
  { value: 'bulking', title: 'Ganhar massa', desc: 'Superávit leve para força e hipertrofia' },
];

export interface BodyAndGoalFieldsProps {
  birthDate: string;
  onBirthDateChange: (value: string) => void;
  ageYears: string;
  onAgeYearsChange: (value: string) => void;
  sex: BiologicalSex;
  onSexChange: (value: BiologicalSex) => void;
  weightKg: string;
  onWeightKgChange: (value: string) => void;
  heightCm: string;
  onHeightCmChange: (value: string) => void;
  goal: GoalType;
  onGoalChange: (value: GoalType) => void;
  targetWeightKg: string;
  onTargetWeightKgChange: (value: string) => void;
  flat?: boolean;
}

export function BodyAndGoalFields({
  birthDate,
  onBirthDateChange,
  ageYears,
  onAgeYearsChange,
  sex,
  onSexChange,
  weightKg,
  onWeightKgChange,
  heightCm,
  onHeightCmChange,
  goal,
  onGoalChange,
  targetWeightKg,
  onTargetWeightKgChange,
  flat = false,
}: BodyAndGoalFieldsProps) {
  const today = toLocalISODate();

  function handleBirthDateUpdate(nextBirthDate: string) {
    onBirthDateChange(nextBirthDate);
    const computed = calculateAgeFromBirthDate(nextBirthDate, today);
    if (computed !== null) {
      onAgeYearsChange(String(computed));
    }
  }

  const sections = (
    <>
      <section className={styles.blockCard} aria-labelledby="body-data-heading">
        <div className={styles.blockHeader}>
          <h2 id="body-data-heading" className={styles.blockTitle}>
            Seus dados
          </h2>
          <p className={styles.blockSubtitle}>
            Medidas básicas para personalizar suas metas diárias.
          </p>
        </div>

        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel} id="sex-group-label">
            Sexo biológico
          </span>
          <div className={styles.sexRow} role="radiogroup" aria-labelledby="sex-group-label">
            <button
              type="button"
              role="radio"
              aria-checked={sex === 'male'}
              className={`${styles.choiceBtn} ${sex === 'male' ? styles.choiceBtnActive : ''}`}
              onClick={() => onSexChange('male')}
            >
              <span className={styles.choiceTitle}>Masculino</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={sex === 'female'}
              className={`${styles.choiceBtn} ${sex === 'female' ? styles.choiceBtnActive : ''}`}
              onClick={() => onSexChange('female')}
            >
              <span className={styles.choiceTitle}>Feminino</span>
            </button>
          </div>
        </div>

        <div className={styles.gridTwo}>
          <Input
            label="Data de nascimento (opcional)"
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
            onChange={(e) => onAgeYearsChange(e.target.value)}
            required
          />
        </div>

        <div className={styles.gridTwo}>
          <Input
            label="Peso atual"
            type="number"
            min={30}
            max={300}
            step="0.1"
            unit="kg"
            placeholder="Ex.: 76"
            value={weightKg}
            onChange={(e) => onWeightKgChange(e.target.value)}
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
            onChange={(e) => onHeightCmChange(e.target.value)}
            required
          />
        </div>
      </section>

      <section className={styles.blockCard} aria-labelledby="goal-data-heading">
        <div className={styles.blockHeader}>
          <h2 id="goal-data-heading" className={styles.blockTitle}>
            Seu objetivo
          </h2>
          <p className={styles.blockSubtitle}>
            Escolha o foco principal do momento. Você pode mudar quando quiser.
          </p>
        </div>

        <div className={styles.goalGrid} role="radiogroup" aria-label="Objetivo principal">
          {GOAL_CARDS.map((option) => {
            const selected = goal === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`${styles.choiceBtn} ${selected ? styles.choiceBtnActive : ''}`}
                onClick={() => onGoalChange(option.value)}
              >
                <span className={styles.choiceTitle}>{option.title}</span>
                <span className={styles.choiceDesc}>{option.desc}</span>
              </button>
            );
          })}
        </div>

        <Input
          label="Peso desejado (opcional)"
          type="number"
          min={30}
          max={300}
          step="0.1"
          unit="kg"
          placeholder="Ex.: 72"
          value={targetWeightKg}
          onChange={(e) => onTargetWeightKgChange(e.target.value)}
        />
      </section>
    </>
  );

  if (flat) {
    return sections;
  }

  return <div className={styles.stack}>{sections}</div>;
}
