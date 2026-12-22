import { Copy, Pencil, Trash2 } from 'lucide-react';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { Badge, ConfirmInline } from '@/components/ui';
import {
  getExerciseIntensityLabel,
  getMuscleGroupLabel,
} from '@/domain/exercises/exerciseCalculator';
import { collapseMuscleGroupsToLegacy } from '@/domain/exercises/muscleGroups';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import { resolveEntryMuscleGroups } from '@/domain/exercises/muscleRecovery';
import type { ExerciseEntry } from '@/domain/types';
import styles from './ExerciseEntryCard.module.css';

export interface ExerciseEntryCardProps {
  entry: ExerciseEntry;
  performanceBadge: string | null;
  onEdit: (entry: ExerciseEntry) => void;
  onDuplicate: (entry: ExerciseEntry) => void;
  onDelete: (entry: ExerciseEntry) => void;
}

/**
 * Item compacto de treino registrado sem jargões técnicos (sem MET ou códigos).
 */
export function ExerciseEntryCard({
  entry,
  performanceBadge,
  onEdit,
  onDuplicate,
  onDelete,
}: ExerciseEntryCardProps) {
  const { isSimplifiedActive } = useUiPreferences();
  const rawGroups = resolveEntryMuscleGroups(entry);
  const resolvedGroups = isSimplifiedActive ? collapseMuscleGroupsToLegacy(rawGroups) : rawGroups;

  return (
    <div className={styles.entryRow}>
      <div className={styles.entryInfo}>
        <div className={styles.entryTop}>
          <strong className={styles.entryName}>{entry.name}</strong>
          <Badge variant="neutral">{getExerciseIntensityLabel(entry.intensity)}</Badge>
        </div>

        <div className={styles.entryMetrics}>
          <span>{formatExerciseDuration(entry.durationMinutes)}</span>
          {entry.estimatedKcal !== null && (
            <span className={styles.entryKcal}>
              ~{entry.estimatedKcal.toLocaleString('pt-BR')} kcal
            </span>
          )}
          {entry.distanceKm !== null && (
            <span>
              {entry.distanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km
            </span>
          )}
          {performanceBadge && <span>{performanceBadge}</span>}
        </div>

        {resolvedGroups.length > 0 && (
          <div className={styles.entryMuscleChips} aria-label="Grupos musculares">
            {resolvedGroups.map((group) => (
              <Badge key={group} variant="brand">
                {getMuscleGroupLabel(group)}
              </Badge>
            ))}
          </div>
        )}

        {entry.notes && <p className={styles.entryNotes}>{entry.notes}</p>}
      </div>

      <div className={styles.entryActions}>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label={`Editar treino ${entry.name}`}
          title="Editar"
          onClick={() => onEdit(entry)}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={styles.iconBtn}
          aria-label={`Repetir treino ${entry.name}`}
          title="Duplicar"
          onClick={() => onDuplicate(entry)}
        >
          <Copy size={15} aria-hidden="true" />
        </button>

        <ConfirmInline
          triggerLabel={`Excluir treino ${entry.name}`}
          triggerContent={<Trash2 size={15} aria-hidden="true" />}
          onConfirm={() => onDelete(entry)}
        />
      </div>
    </div>
  );
}
