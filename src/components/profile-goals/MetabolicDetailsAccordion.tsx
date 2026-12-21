import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { MetabolicMetrics } from '@/domain/metabolic/calculator';
import styles from './ProfileGoals.module.css';

export interface MetabolicDetailsAccordionProps {
  metrics: MetabolicMetrics;
}

export function MetabolicDetailsAccordion({ metrics }: MetabolicDetailsAccordionProps) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <div className={styles.accordionCard}>
      <button
        type="button"
        className={styles.accordionToggle}
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>Ver detalhes do cálculo</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`${styles.accordionChevron} ${open ? styles.accordionChevronOpen : ''}`}
        />
      </button>

      {open && (
        <div id={contentId} className={styles.accordionBody}>
          <div className={styles.detailsGrid}>
            <div className={styles.detailBox}>
              <span className={styles.detailLabel}>Gasto em repouso (TMB)</span>
              <strong className={styles.detailValue}>{metrics.bmrKcal} kcal</strong>
            </div>
            <div className={styles.detailBox}>
              <span className={styles.detailLabel}>Gasto diário total (TDEE)</span>
              <strong className={styles.detailValue}>{metrics.tdeeKcal} kcal</strong>
            </div>
            <div className={styles.detailBox}>
              <span className={styles.detailLabel}>Fator de rotina</span>
              <strong className={styles.detailValue}>{metrics.activityFactor}×</strong>
            </div>
          </div>

          <p className={styles.detailNote}>
            Estimativa calculada com a equação de Mifflin-St Jeor (1990) ajustada para o seu nível
            de atividade, limites de segurança calórica e distribuição de macronutrientes (4 kcal/g
            para proteínas e carboidratos, 9 kcal/g para gorduras) com referência de hidratação de
            35 ml/kg. Valores informativos — não substituem acompanhamento profissional.
          </p>
        </div>
      )}
    </div>
  );
}
