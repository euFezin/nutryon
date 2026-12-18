import { Copy, Pencil, Trash2 } from 'lucide-react';
import { Badge, ConfirmInline } from '@/components/ui';
import { getExerciseCategoryLabel, getMuscleGroupLabel } from '@/domain/exercises/exerciseCalculator';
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
 * Item de atividade registrada em estética midnight, com ações Editar · Duplicar · Excluir.
 */
export function ExerciseEntryCard({
  entry,
  performanceBadge,
  onEdit,
  onDuplicate,
  onDelete,
}: ExerciseEntryCardProps) {
  const resolvedGroups = resolveEntryMuscleGroups(entry);

  return (
    <div className={styles.entryRow}>
      <div className={styles.entryInfo}>
        <div className={styles.entryTitleRow}>
          <strong className={styles.entryName}>{entry.name}</strong>
          <div className={styles.entryTitleMeta}>
            <Badge variant="neutral">{getExerciseCategoryLabel(entry.category)}</Badge>
            {entry.source === 'custom' && <Badge variant="neutral">Personalizado</Badge>}
          </div>
        </div>

        <div className={styles.entryMetrics}>
          <span>{formatExerciseDuration(entry.durationMinutes)}</span>
          {entry.distanceKm !== null && (
            <span>
              {entry.distanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km
            </span>
          )}
          {performanceBadge && <span>{performanceBadge}</span>}
          <span className={entry.estimatedKcal !== null ? styles.entryKcalHighlight : undefined}>
            {entry.estimatedKcal !== null
              ? `~${entry.estimatedKcal.toLocaleString('pt-BR')} kcal (informativo)`
              : 'Sem estimativa calórica'}
          </span>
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
          className={styles.actionBtn}
          aria-label={`Editar exercício ${entry.name}`}
          onClick={() => onEdit(entry)}
        >
          <Pencil size={15} aria-hidden="true" />
          <span className={styles.actionLabel}>Editar</span>
        </button>

        <button
          type="button"
          className={styles.actionBtn}
          aria-label={`Duplicar exercício ${entry.name}`}
          onClick={() => onDuplicate(entry)}
        >
          <Copy size={15} aria-hidden="true" />
          <span className={styles.actionLabel}>Duplicar</span>
        </button>

        <ConfirmInline
          triggerLabel={`Excluir exercício ${entry.name}`}
          triggerContent={<Trash2 size={15} aria-hidden="true" />}
          onConfirm={() => onDelete(entry)}
        />
      </div>
    </div>
  );
}
