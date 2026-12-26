import { useState } from 'react';
import { Flame, Hand, Info, Ruler, X } from 'lucide-react';
import {
  resolvePortionGuide,
  UNIVERSAL_UTENSIL_REFERENCES,
  type GuideVisualCue,
} from '@/domain/food/portionGuide';
import type { HouseholdMeasureInput } from '@/domain/food/householdMeasures';
import styles from './PortionVisualGuide.module.css';

export interface PortionVisualGuideProps {
  food: HouseholdMeasureInput;
  onApplyAmount: (amount: number) => void;
  onClose: () => void;
}

function CueGlyph({ cue }: { cue: GuideVisualCue }) {
  switch (cue) {
    case 'palm':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 11V6a2 2 0 0 0-4 0v4" />
          <path d="M14 10V4a2 2 0 0 0-4 0v6" />
          <path d="M10 10V5a2 2 0 0 0-4 0v9" />
          <path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.7-2.7L3.4 15a2 2 0 0 1 3.1-2.5L6 13" />
        </svg>
      );
    case 'fist':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="6" width="16" height="12" rx="5" />
          <path d="M8 6v4M12 6v4M16 6v4M4 12h16" />
        </svg>
      );
    case 'cupped-hand':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 13c1.5 4.2 4.8 6.5 9 6.5s7.5-2.3 9-6.5" />
          <circle cx="9.5" cy="10" r="1.6" />
          <circle cx="14.5" cy="10" r="1.6" />
          <circle cx="12" cy="7.5" r="1.5" />
        </svg>
      );
    case 'thumb':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 19v-7.5a3.5 3.5 0 0 1 7 0V19" />
          <path d="M8 11.5h7" />
          <path d="M6 19h12" />
        </svg>
      );
    case 'spoon':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <ellipse cx="12" cy="7.5" rx="4" ry="5" />
          <path d="M12 12.5v8.5" />
        </svg>
      );
    case 'ladle':
    case 'skimmer':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 13a7 7 0 0 0 14 0H5Z" />
          <path d="M16 13 20 5" />
        </svg>
      );
    case 'glass':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 4h12l-1.4 15.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8L6 4Z" />
          <path d="M7 10h10" />
        </svg>
      );
    case 'can':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="7" y="4" width="10" height="16" rx="2.5" />
          <path d="M9 4 10 2h4l1 2M7 9h10M7 15h10" />
        </svg>
      );
    case 'scoop':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 11h10v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6Z" />
          <path d="M14 13h6" />
          <path d="M5.5 11c1-2.5 6-2.5 7 0" />
        </svg>
      );
    case 'slice':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3 20 19H4L12 3Z" />
          <path d="M6 15.5h12" />
        </svg>
      );
    case 'bowl':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12h18a9 9 0 0 1-18 0Z" />
          <path d="M8 20h8" />
        </svg>
      );
    case 'unit':
    default:
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2.2" />
        </svg>
      );
  }
}

export function PortionVisualGuide({
  food,
  onApplyAmount,
  onClose,
}: PortionVisualGuideProps) {
  const [activeTab, setActiveTab] = useState<'contextual' | 'utensils'>('contextual');
  const guide = resolvePortionGuide(food);

  return (
    <div id="household-visual-guide" className={styles.guideCard} role="region" aria-label="Guia de porções">
      <div className={styles.header}>
        <div className={styles.headerTitleGroup}>
          <span className={styles.eyebrow}>Guia visual</span>
          <strong className={styles.familyTitle}>{guide.familyTitle}</strong>
        </div>
        <button
          type="button"
          className={styles.closeBtn}
          aria-label="Fechar guia de porções"
          onClick={onClose}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.tabsRow} role="tablist" aria-label="Modo do guia de medição">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'contextual'}
          className={`${styles.tabBtn} ${activeTab === 'contextual' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('contextual')}
        >
          <Hand size={13} aria-hidden="true" />
          <span>Para este alimento</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'utensils'}
          className={`${styles.tabBtn} ${activeTab === 'utensils' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('utensils')}
        >
          <Ruler size={13} aria-hidden="true" />
          <span>Utensílios</span>
        </button>
      </div>

      {activeTab === 'contextual' ? (
        <div className={styles.contextualBody}>
          <div className={styles.refList}>
            {guide.references.map((ref) => (
              <div key={ref.id} className={styles.refRow}>
                <span className={styles.cueBadge} aria-hidden="true">
                  <CueGlyph cue={ref.cue} />
                </span>
                <div className={styles.refText}>
                  <div className={styles.refTitleLine}>
                    <strong>{ref.title}</strong>
                    <span className={styles.refAmt}>
                      ~{ref.amount} {ref.unit}
                    </span>
                  </div>
                  <p className={styles.refDetail}>{ref.detail}</p>
                </div>
                <button
                  type="button"
                  className={styles.applyBtn}
                  aria-label={`Aplicar ${ref.title} (${ref.amount} ${ref.unit})`}
                  onClick={() => {
                    onApplyAmount(ref.amount);
                    onClose();
                  }}
                >
                  Usar
                </button>
              </div>
            ))}
          </div>

          {guide.cookingConversion && (
            <div className={styles.conversionBox}>
              <div className={styles.conversionTop}>
                <Flame size={13} aria-hidden="true" />
                <strong>{guide.cookingConversion.title}:</strong>
                <span>{guide.cookingConversion.ratioText}</span>
              </div>
              <p className={styles.conversionTip}>{guide.cookingConversion.tip}</p>
            </div>
          )}

          <div className={styles.practicalTip}>
            <Info size={13} aria-hidden="true" />
            <span>{guide.practicalTip}</span>
          </div>
        </div>
      ) : (
        <div className={styles.utensilsTable}>
          <div className={styles.utensilsHead}>
            <span>Utensílio</span>
            <span>Sólidos</span>
            <span>Líquidos</span>
          </div>
          {UNIVERSAL_UTENSIL_REFERENCES.map((u) => (
            <div key={u.id} className={styles.utensilsRow}>
              <span className={styles.utensilName}>{u.name}</span>
              <span className={styles.utensilVal}>{u.solidEstimate}</span>
              <span className={styles.utensilVal}>{u.liquidEstimate}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
