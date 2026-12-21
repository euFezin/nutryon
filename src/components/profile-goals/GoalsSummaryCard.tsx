import { Droplets } from 'lucide-react';
import styles from './ProfileGoals.module.css';

export interface GoalsSummaryCardProps {
  eyebrow: string;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  subtitle?: string | null;
}

export function GoalsSummaryCard({
  eyebrow,
  targetCalories,
  proteinG,
  carbsG,
  fatG,
  waterMl,
  subtitle,
}: GoalsSummaryCardProps) {
  return (
    <section className={styles.summaryCard} aria-label={eyebrow}>
      <div className={styles.summaryTop}>
        <div>
          <span className={styles.summaryEyebrow}>{eyebrow}</span>
          <div className={styles.summaryMainRow}>
            <strong className={styles.summaryCalories}>
              {targetCalories.toLocaleString('pt-BR')}
            </strong>
            <span className={styles.summaryUnit}>kcal / dia</span>
          </div>
          {subtitle && <p className={styles.blockSubtitle}>{subtitle}</p>}
        </div>

        <span className={styles.summaryWaterBadge}>
          <Droplets size={14} aria-hidden="true" />
          Água: {waterMl.toLocaleString('pt-BR')} ml/dia
        </span>
      </div>

      <div className={styles.macroGrid}>
        <div className={`${styles.macroItem} ${styles.macroProtein}`}>
          <span className={styles.macroLabel}>Proteínas</span>
          <strong className={styles.macroValue}>{proteinG} g</strong>
        </div>
        <div className={`${styles.macroItem} ${styles.macroCarbs}`}>
          <span className={styles.macroLabel}>Carboidratos</span>
          <strong className={styles.macroValue}>{carbsG} g</strong>
        </div>
        <div className={`${styles.macroItem} ${styles.macroFat}`}>
          <span className={styles.macroLabel}>Gorduras</span>
          <strong className={styles.macroValue}>{fatG} g</strong>
        </div>
      </div>
    </section>
  );
}
