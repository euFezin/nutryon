import styles from './MacroRing.module.css';

export interface MacroRingProps {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesLabel?: string;
}

export function MacroRing({
  calories,
  proteinG,
  carbsG,
  fatG,
  caloriesLabel = 'kcal / dia',
}: MacroRingProps) {
  const proteinKcal = proteinG * 4;
  const carbsKcal = carbsG * 4;
  const fatKcal = fatG * 9;
  const totalKcal = proteinKcal + carbsKcal + fatKcal;

  const proteinPct = totalKcal > 0 ? Math.round((proteinKcal / totalKcal) * 100) : 0;
  const carbsPct = totalKcal > 0 ? Math.round((carbsKcal / totalKcal) * 100) : 0;
  const fatPct = totalKcal > 0 ? Math.max(0, 100 - proteinPct - carbsPct) : 0;

  const pEnd = proteinPct;
  const cEnd = proteinPct + carbsPct;

  const ringStyle =
    totalKcal > 0
      ? {
          background: `conic-gradient(var(--color-macro-protein) 0% ${pEnd}%, var(--color-macro-carbs) ${pEnd}% ${cEnd}%, var(--color-macro-fat) ${cEnd}% 100%)`,
        }
      : { background: 'var(--color-border-default)' };

  return (
    <div className={styles.container}>
      <div
        className={styles.ring}
        style={ringStyle}
        role="img"
        aria-label={`Distribuição de macronutrientes: ${proteinPct}% proteína, ${carbsPct}% carboidratos, ${fatPct}% gorduras`}
      >
        <div className={styles.hole}>
          <span className={styles.kcalValue}>{Math.round(calories)}</span>
          <span className={styles.kcalLabel}>{caloriesLabel}</span>
        </div>
      </div>

      <div className={styles.legend}>
        <div className={styles.legendItem}>
          <span className={`${styles.dot} ${styles.dotProtein}`} aria-hidden="true" />
          <div>
            <strong className={styles.macroValue}>
              {proteinG}g ({proteinPct}%)
            </strong>
            <span className={styles.macroName}>Proteínas</span>
          </div>
        </div>

        <div className={styles.legendItem}>
          <span className={`${styles.dot} ${styles.dotCarbs}`} aria-hidden="true" />
          <div>
            <strong className={styles.macroValue}>
              {carbsG}g ({carbsPct}%)
            </strong>
            <span className={styles.macroName}>Carboidratos</span>
          </div>
        </div>

        <div className={styles.legendItem}>
          <span className={`${styles.dot} ${styles.dotFat}`} aria-hidden="true" />
          <div>
            <strong className={styles.macroValue}>
              {fatG}g ({fatPct}%)
            </strong>
            <span className={styles.macroName}>Gorduras</span>
          </div>
        </div>
      </div>
    </div>
  );
}
