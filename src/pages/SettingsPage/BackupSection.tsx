import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import {
  BackupError,
  BackupService,
  notifyDataRestored,
  type BackupImportResult,
} from '@/application/BackupService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Badge, Button, Card, Modal, useToast } from '@/components/ui';
import {
  NUTRYON_BACKUP_MAX_BYTES,
  type BackupPreviewSummary,
  type NutryonBackupPayload,
} from '@/domain/types';
import { notifySetupUpdated } from '@/hooks/useSetupStatus';
import styles from './SettingsPage.module.css';

export interface BackupSectionProps {
  onBackupRestored?: (result: BackupImportResult) => void | Promise<void>;
}

interface PendingRestoreState {
  fileName: string;
  payload: NutryonBackupPayload;
  preview: BackupPreviewSummary;
}

function formatExportedAt(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsText(file);
  });
}

export function BackupSection({ onBackupRestored }: BackupSectionProps) {
  const { user } = useAuth();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const backupService = useMemo(
    () =>
      new BackupService({
        profilePlans: repositories.profilePlans,
        mealLogs: repositories.mealLogs,
        dailyHabits: repositories.dailyHabits,
        weightEntries: repositories.weightEntries,
        customFoods: repositories.customFoods,
        savedMeals: repositories.savedMeals,
        exerciseEntries: repositories.exerciseEntries,
        customExercises: repositories.customExercises,
        preferences: repositories.preferences,
        userDataBackup: repositories.userDataBackup,
      }),
    [repositories],
  );

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<PendingRestoreState | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    setExporting(true);

    try {
      const payload = await backupService.exportUserBackup(user.id);
      const json = backupService.serializeBackup(payload);
      const filename = backupService.buildBackupFilename();

      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }

      const msg = `Backup exportado com sucesso (${filename}).`;
      setStatusMessage(msg);
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      setError(
        err instanceof BackupError ? err.message : 'Não foi possível exportar o backup local.',
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reseta o input para permitir selecionar o mesmo arquivo novamente se necessário
    event.target.value = '';
    if (!file || !user) return;

    setError(null);
    setStatusMessage(null);

    if (file.size > NUTRYON_BACKUP_MAX_BYTES) {
      setError('O arquivo selecionado excede o limite máximo de 15 MB.');
      return;
    }

    try {
      const rawText = await readFileAsText(file);
      const payload = backupService.validateRawBackup(rawText);
      const preview = backupService.buildPreview(payload, user.id);
      setPendingRestore({ fileName: file.name, payload, preview });
    } catch (err) {
      setError(
        err instanceof BackupError || err instanceof Error
          ? err.message
          : 'Não foi possível validar o arquivo de backup.',
      );
    }
  }

  async function handleConfirmImport() {
    if (!user || !pendingRestore) return;
    setError(null);
    setStatusMessage(null);
    setImporting(true);

    try {
      const result = await backupService.importUserBackup(user.id, pendingRestore.payload);
      notifySetupUpdated();
      notifyDataRestored();
      await onBackupRestored?.(result);

      const streakLabel = `${result.streak.currentStreak} ${
        result.streak.currentStreak === 1 ? 'dia' : 'dias'
      }`;
      const msg = `Backup restaurado com sucesso. Sequência atual: ${streakLabel}.`;
      setPendingRestore(null);
      setStatusMessage(msg);
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      setPendingRestore(null);
      setError(
        err instanceof BackupError || err instanceof Error
          ? err.message
          : 'Não foi possível restaurar o backup selecionado.',
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <Card className={`${styles.sectionCard} ${styles.fullWidthCard}`}>
        <div className={styles.cardHeaderRow}>
          <h2 className={styles.sectionTitle}>Backup local (JSON)</h2>
          <Badge variant="neutral">Somente nesta conta</Badge>
        </div>
        <p className={styles.sectionDescription}>
          Exporte todos os dados desta conta (perfil, metas nutricionais, histórico de refeições,
          hábitos diários, exercícios, registros de peso, alimentos personalizados, refeições salvas
          e preferências) para um arquivo <code>.json</code> ou restaure um backup anterior. Senhas
          e dados de sessão nunca são exportados.
        </p>

        {statusMessage && (
          <div className={styles.alertSuccess} role="status" style={{ marginBottom: 'var(--space-4)' }}>
            {statusMessage}
          </div>
        )}
        {error && (
          <div className={styles.alertError} role="alert" style={{ marginBottom: 'var(--space-4)' }}>
            {error}
          </div>
        )}

        <div className={styles.backupActions}>
          <Button
            type="button"
            variant="secondary"
            disabled={exporting || importing}
            onClick={() => void handleExport()}
          >
            <Download size={15} aria-hidden="true" />
            {exporting ? 'Exportando...' : 'Exportar backup (.json)'}
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className={styles.hiddenFileInput}
            aria-label="Selecionar arquivo de backup JSON"
            onChange={(event) => void handleFileSelected(event)}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={exporting || importing}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} aria-hidden="true" />
            Importar backup (.json)
          </Button>
        </div>
      </Card>

      {pendingRestore && (
        <Modal
          title="Confirmar restauração de backup"
          subtitle={`Arquivo: ${pendingRestore.fileName} · Exportado em ${formatExportedAt(
            pendingRestore.preview.exportedAt,
          )}`}
          titleId="confirm-backup-restore-title"
          closeLabel="Fechar confirmação de backup"
          size="md"
          mobileMode="sheet"
          onClose={() => {
            if (!importing) setPendingRestore(null);
          }}
        >
          <div className={styles.backupModalBody}>
            {pendingRestore.preview.isFromDifferentAccount && (
              <div className={styles.alertWarning} role="note">
                Este backup foi exportado de outra conta local. Ao confirmar, os registros serão
                vinculados com segurança à sua conta atual sem afetar outras contas deste navegador.
              </div>
            )}

            <div className={styles.backupSummaryGrid} aria-label="Resumo do conteúdo do backup">
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Perfil físico</span>
                <strong>{pendingRestore.preview.hasProfile ? 'Incluído' : 'Não incluído'}</strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Planos nutricionais</span>
                <strong>{pendingRestore.preview.plansCount}</strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Dias com refeições</span>
                <strong>
                  {pendingRestore.preview.mealLogDaysCount} ({pendingRestore.preview.mealItemsCount}{' '}
                  {pendingRestore.preview.mealItemsCount === 1 ? 'alimento' : 'alimentos'})
                </strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Dias de hábitos</span>
                <strong>{pendingRestore.preview.habitDaysCount}</strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Registros de peso</span>
                <strong>{pendingRestore.preview.weightEntriesCount}</strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Alimentos personalizados</span>
                <strong>{pendingRestore.preview.customFoodsCount}</strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Refeições salvas</span>
                <strong>{pendingRestore.preview.savedMealsCount}</strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Exercícios registrados</span>
                <strong>
                  {pendingRestore.preview.exerciseEntriesCount}
                  {pendingRestore.preview.customExercisesCount > 0
                    ? ` (${pendingRestore.preview.customExercisesCount} pers.)`
                    : ''}
                </strong>
              </div>
              <div className={styles.backupStat}>
                <span className={styles.detailLabel}>Favoritos</span>
                <strong>{pendingRestore.preview.favoritesCount}</strong>
              </div>
            </div>

            <div className={styles.alertDangerNote} role="alert">
              <strong>Atenção:</strong> ao confirmar, todos os dados locais da sua conta atual
              (perfil, metas, refeições, hábitos, peso, alimentos personalizados, refeições salvas e
              preferências) serão substituídos pelos dados deste arquivo.
            </div>

            <div className={styles.backupModalFooter}>
              <Button
                type="button"
                variant="secondary"
                disabled={importing}
                onClick={() => setPendingRestore(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={importing}
                onClick={() => void handleConfirmImport()}
              >
                {importing ? 'Restaurando...' : 'Confirmar e substituir dados'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
