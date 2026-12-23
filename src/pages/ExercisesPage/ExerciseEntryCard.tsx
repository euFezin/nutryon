import { useId, useState } from 'react';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { ConfirmInline } from '@/components/ui';
import {
  formatExercisePickerDisplayName,
  getExerciseIntensityLabel,
  getMuscleGroupLabel,
} from '@/domain/exercises/exerciseCalculator';
import { collapseMuscleGroupsToSimplified } from '@/domain/exercises/muscleGroups';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import { resolveEntryMuscleGroups } from '@/domain/exercises/muscleRecovery';
import type { ExerciseEntry } from '@/domain/types';
import styles from './ExerciseEntryCard.module.css';

export interface ExerciseEntryCardProps {
  entry: ExerciseEntry;
  performanceBadge: string | null;
  onEdit: (entry: ExerciseEntry) => void;
  onDelete: (entry: ExerciseEntry) => void;
}

/**
 * Item de treino registrado exibido nos detalhes de Memórias sem jargões técnicos.
 */
export function ExerciseEntryCard({
  entry,
  performanceBadge,
  onEdit,
  onDelete,
}: ExerciseEntryCardProps) {
  const { isSimplifiedActive } = useUiPreferences();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsRegionId = useId();

  const rawGroups = resolveEntryMuscleGroups(entry);
  const resolvedGroups = isSimplifiedActive
    ? collapseMuscleGroupsToSimplified(rawGroups)
    : rawGroups;

  const displayName =
    entry.source === 'compendium_2024' ? formatExercisePickerDisplayName(entry.name) : entry.name;
  const hasDetails = resolvedGroups.length > 0 || Boolean(entry.notes);

  return (
    <div className={styles.entryRow}>
      <div className={styles.entryHeaderRow}>
        <strong className={styles.entryName}>{displayName}</strong>

        <div className={styles.entryActions}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={`Editar treino ${displayName}`}
            title="Editar"
            onClick={() => onEdit(entry)}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>

          <ConfirmInline
            triggerLabel={`Excluir treino ${displayName}`}
            triggerTitle="Excluir"
            triggerClassName={styles.iconBtn}
            triggerContent={<Trash2 size={15} aria-hidden="true" />}
            onConfirm={() => onDelete(entry)}
          />
        </div>
      </div>

      <div className={styles.entryMetrics}>
        <span className={styles.intensityPill}>{getExerciseIntensityLabel(entry.intensity)}</span>
        <span className={styles.metricItem}>{formatExerciseDuration(entry.durationMinutes)}</span>
        {entry.estimatedKcal !== null && (
          <span className={styles.entryKcal}>
            ~{entry.estimatedKcal.toLocaleString('pt-BR')} kcal
          </span>
        )}
        {entry.distanceKm !== null && (
          <span className={styles.metricItem}>
            {entry.distanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km
          </span>
        )}
        {performanceBadge && <span className={styles.metricItem}>{performanceBadge}</span>}
      </div>

      {hasDetails && (
        <div className={styles.detailsSection}>
          <button
            type="button"
            className={styles.detailsToggleBtn}
            aria-expanded={detailsOpen}
            aria-controls={detailsRegionId}
            onClick={() => setDetailsOpen((prev) => !prev)}
          >
            <span>{detailsOpen ? 'Ocultar detalhes' : 'Mostrar detalhes'}</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={detailsOpen ? styles.chevronOpen : ''}
            />
          </button>

          {detailsOpen && (
            <div id={detailsRegionId} className={styles.detailsBody}>
              {resolvedGroups.length > 0 && (
                <div className={styles.entryMuscleChips} aria-label="Grupos musculares">
                  {resolvedGroups.map((group) => (
                    <span key={group} className={styles.muscleChip}>
                      {getMuscleGroupLabel(group, isSimplifiedActive)}
                    </span>
                  ))}
                </div>
              )}

              {entry.notes && <p className={styles.entryNotes}>{entry.notes}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
