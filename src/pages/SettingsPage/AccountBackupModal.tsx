import { useState, type FormEvent } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { useAuth } from '@/app/providers/useAuth';
import { Button, Input, Modal } from '@/components/ui';
import { BackupSection } from '@/pages/SettingsPage/BackupSection';
import styles from '@/pages/ProfilePage/EditProfilePage.module.css';

interface AccountBackupModalProps {
  title?: string;
  titleId?: string;
  onClose: () => void;
  onBackupRestored?: () => void;
}

export function AccountBackupModal({
  title = 'Informações e Backup da conta',
  titleId = 'account-backup-modal-title',
  onClose,
  onBackupRestored,
}: AccountBackupModalProps) {
  const { persistAcrossRestarts, deleteAccount } = useAuth();
  const navigate = useNavigate();

  const [dangerOpen, setDangerOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleDeleteAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteAccount({ currentPassword: deletePassword });
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err instanceof AuthError ? err.message : 'Erro ao excluir conta.');
      setDeleting(false);
    }
  }

  return (
    <Modal
      title={title}
      titleId={titleId}
      closeLabel="Fechar"
      size="md"
      mobileMode="sheet"
      onClose={onClose}
    >
      <div className={styles.modalForm}>
        <p className={styles.modalHint}>
          Sessão local:{' '}
          <strong>
            {persistAcrossRestarts ? 'Persistente no navegador' : 'Temporária da aba'}
          </strong>
          . Seus dados ficam isolados neste dispositivo.
        </p>

        <BackupSection onBackupRestored={onBackupRestored} />

        <div className={styles.dangerBox}>
          <button
            type="button"
            className={styles.dangerToggle}
            aria-expanded={dangerOpen}
            aria-controls="danger-delete-account-panel"
            onClick={() => setDangerOpen((prev) => !prev)}
          >
            <span className={styles.dangerToggleLead}>
              <AlertTriangle size={16} aria-hidden="true" />
              <span>Zona de risco · Excluir conta local</span>
            </span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`${styles.dangerChevron} ${
                dangerOpen ? styles.dangerChevronOpen : ''
              }`}
            />
          </button>

          {dangerOpen && (
            <form
              id="danger-delete-account-panel"
              className={styles.dangerPanel}
              onSubmit={handleDeleteAccountSubmit}
              noValidate
            >
              {deleteError && <div className={styles.alertError}>{deleteError}</div>}
              <Input
                label="Confirme sua senha atual para excluir"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                required
              />
              <Button type="submit" variant="danger" disabled={deleting}>
                {deleting ? 'Excluindo...' : 'Excluir minha conta'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
