import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { useAuth } from '@/app/providers/useAuth';
import { Badge, Button, Card, Input } from '@/components/ui';
import { MIN_PASSWORD_LENGTH } from '@/domain/validation/authValidators';
import styles from './SettingsPage.module.css';

export function SettingsPage() {
  const { user, persistAcrossRestarts, updateAccount, changePassword, deleteAccount, logout } =
    useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileMessage(null);
    setProfileError(null);
    setSavingProfile(true);

    try {
      await updateAccount({ name, email });
      setProfileMessage('Dados da conta atualizados com sucesso.');
    } catch (err) {
      setProfileError(err instanceof AuthError ? err.message : 'Erro ao atualizar os dados.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordMessage(null);
    setPasswordError(null);
    setSavingPassword(true);

    try {
      await changePassword({ currentPassword, newPassword, confirmNewPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage('Senha alterada com sucesso.');
    } catch (err) {
      setPasswordError(err instanceof AuthError ? err.message : 'Erro ao alterar a senha.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleDeleteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError(null);
    setDeleting(true);

    try {
      await deleteAccount({ currentPassword: deletePassword });
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err instanceof AuthError ? err.message : 'Erro ao excluir a conta.');
      setDeleting(false);
    }
  }

  async function handleLogout() {
    navigate('/', { replace: true });
    await logout();
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Conta</Badge>
          </div>
          <h1 className={styles.title}>Configurações</h1>
          <p className={styles.subtitle}>
            Gerencie seus dados de acesso, senha e sessão local no Nutryon.
          </p>
        </header>

        <Card>
          <h2 className={styles.sectionTitle}>Dados da conta</h2>
          <p className={styles.sectionDescription}>
            Atualize seu nome de exibição ou endereço de e-mail usado para entrar.
          </p>

          <form className={styles.form} onSubmit={handleProfileSubmit} noValidate>
            {profileMessage && (
              <div className={styles.alertSuccess} role="status">
                {profileMessage}
              </div>
            )}
            {profileError && (
              <div className={styles.alertError} role="alert">
                {profileError}
              </div>
            )}

            <Input
              label="Nome"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Input
              label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className={styles.formActions}>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>Alterar senha</h2>
          <p className={styles.sectionDescription}>
            Gera um novo salt individual com PBKDF2-HMAC-SHA256 no armazenamento local do navegador.
          </p>

          <form className={styles.form} onSubmit={handlePasswordSubmit} noValidate>
            {passwordMessage && (
              <div className={styles.alertSuccess} role="status">
                {passwordMessage}
              </div>
            )}
            {passwordError && (
              <div className={styles.alertError} role="alert">
                {passwordError}
              </div>
            )}

            <Input
              label="Senha atual"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />

            <Input
              label="Nova senha"
              type="password"
              autoComplete="new-password"
              placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />

            <Input
              label="Confirmar nova senha"
              type="password"
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
            />

            <div className={styles.formActions}>
              <Button type="submit" disabled={savingPassword}>
                {savingPassword ? 'Atualizando...' : 'Atualizar senha'}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>Sessão atual</h2>
          <div className={styles.sessionRow}>
            <p className={styles.sessionInfo}>
              Modo ativo:{' '}
              <strong>
                {persistAcrossRestarts
                  ? 'Mantido entre reinicializações do navegador (localStorage)'
                  : 'Válido apenas nesta sessão do navegador (sessionStorage)'}
              </strong>
            </p>
            <Button variant="secondary" onClick={handleLogout}>
              Sair da conta
            </Button>
          </div>
        </Card>

        <Card className={styles.dangerCard}>
          <h2 className={styles.sectionTitle}>Excluir conta local</h2>
          <p className={styles.sectionDescription}>
            Esta ação remove permanentemente sua conta, perfil, planos nutricionais, hábitos diários
            e registros de refeições deste navegador. Outras contas salvas no mesmo navegador não
            serão afetadas.
          </p>

          <form className={styles.form} onSubmit={handleDeleteSubmit} noValidate>
            {deleteError && (
              <div className={styles.alertError} role="alert">
                {deleteError}
              </div>
            )}

            <Input
              label="Confirme sua senha atual para excluir"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              required
            />

            <div className={styles.formActions}>
              <Button type="submit" variant="danger" disabled={deleting}>
                {deleting ? 'Excluindo...' : 'Excluir minha conta'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
