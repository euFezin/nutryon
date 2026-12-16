import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Badge, Button, Card, Input, notifyUiPreferencesUpdated } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import type { PhysicalProfile } from '@/domain/types';
import { MIN_PASSWORD_LENGTH } from '@/domain/validation/authValidators';
import type { ToastPreferenceMode } from '@/persistence/contracts';
import { BackupSection } from './BackupSection';
import styles from './SettingsPage.module.css';

const TOAST_MODE_OPTIONS: ReadonlyArray<{
  value: ToastPreferenceMode;
  label: string;
  hint: string;
}> = [
  {
    value: 'normal',
    label: 'Normal (2,2s)',
    hint: 'Confirmações breves e discretas em 1 linha.',
  },
  {
    value: 'short',
    label: 'Ultra-curto (1,5s)',
    hint: 'Desaparece mais rápido após ações rotineiras.',
  },
  {
    value: 'actions_only',
    label: 'Apenas com Desfazer',
    hint: 'Oculta confirmações simples; mantém alertas de erro e botões de Desfazer.',
  },
];

export function SettingsPage() {
  const { user, persistAcrossRestarts, updateAccount, changePassword, deleteAccount, logout } =
    useAuth();
  const { profilePlans, preferences } = useRepositories();
  const nutritionService = useMemo(
    () => new ProfileNutritionService(profilePlans),
    [profilePlans],
  );
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [savedProfile, setSavedProfile] = useState<PhysicalProfile | null>(null);

  const [toastMode, setToastMode] = useState<ToastPreferenceMode>('normal');
  const [uiPrefsNotice, setUiPrefsNotice] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [dangerOpen, setDangerOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  const refreshPhysicalProfile = useCallback(async () => {
    if (!user) return;
    const profile = await nutritionService.getProfile(user.id);
    setSavedProfile(profile);
  }, [nutritionService, user]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    async function loadSettingsData() {
      const [profile, prefs] = await Promise.all([
        nutritionService.getProfile(user!.id),
        preferences.getPreferences(),
      ]);
      if (!mounted) return;
      setSavedProfile(profile);
      const savedToastMode = prefs.uiPreferencesByUser?.[user!.id]?.toastMode;
      if (
        savedToastMode === 'normal' ||
        savedToastMode === 'short' ||
        savedToastMode === 'actions_only'
      ) {
        setToastMode(savedToastMode);
      } else {
        setToastMode('normal');
      }
    }
    void loadSettingsData();
    return () => {
      mounted = false;
    };
  }, [nutritionService, preferences, user]);

  async function handleSelectToastMode(nextMode: ToastPreferenceMode) {
    if (!user) return;
    setToastMode(nextMode);
    setUiPrefsNotice(null);
    const current = await preferences.getPreferences();
    await preferences.savePreferences({
      ...current,
      uiPreferencesByUser: {
        ...(current.uiPreferencesByUser ?? {}),
        [user.id]: { toastMode: nextMode },
      },
    });
    notifyUiPreferencesUpdated(nextMode);
    setUiPrefsNotice('Preferência de avisos atualizada.');
  }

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
        <InternalPageHeader title="Configurações" />

        <div className={styles.grid}>
          <Card className={styles.sectionCard}>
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

          <Card className={styles.sectionCard}>
            <div className={styles.cardHeaderRow}>
              <h2 className={styles.sectionTitle}>Sessão e perfil local</h2>
              <Badge variant={persistAcrossRestarts ? 'brand' : 'neutral'}>
                {persistAcrossRestarts ? 'Sessão persistente' : 'Sessão da aba'}
              </Badge>
            </div>
            <p className={styles.sectionDescription}>
              Seus dados ficam salvos apenas neste navegador e separados por conta. Se você limpar
              os dados do navegador ou acessar em outro dispositivo, eles não aparecerão lá.
            </p>

            <div className={styles.localDetails}>
              <div className={styles.detailBlock}>
                <span className={styles.detailLabel}>Modo de sessão ativo</span>
                <p className={styles.sessionInfo}>
                  {persistAcrossRestarts
                    ? 'Mantido conectado mesmo ao fechar e reabrir este navegador'
                    : 'Ativo apenas enquanto esta aba permanecer aberta'}
                </p>
              </div>

              <div className={styles.detailBlock}>
                <span className={styles.detailLabel}>Perfil físico salvo</span>
                {savedProfile ? (
                  <p className={styles.sessionInfo}>
                    <strong>
                      {savedProfile.weightKg} kg · {savedProfile.heightCm} cm ·{' '}
                      {savedProfile.ageYears} anos
                    </strong>
                  </p>
                ) : (
                  <p className={styles.sessionInfo}>
                    Nenhum perfil físico salvo ainda. Preencha em Perfil e Metas para ativar seu
                    plano.
                  </p>
                )}
              </div>
            </div>

            <div className={styles.sessionActions}>
              <Link
                to="/calculadora"
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
              >
                {savedProfile ? 'Editar em Perfil e Metas' : 'Configurar Perfil e Metas'}
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Sair da conta
              </Button>
            </div>
          </Card>

          <Card className={styles.sectionCard}>
            <h2 className={styles.sectionTitle}>Alterar senha</h2>
            <p className={styles.sectionDescription}>
              Atualize sua senha de acesso local. Ela é protegida com criptografia individual neste
              navegador.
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

          <Card className={styles.sectionCard}>
            <h2 className={styles.sectionTitle}>Preferências de interface</h2>
            <p className={styles.sectionDescription}>
              Escolha como os avisos rápidos (toasts) aparecem após registrar refeições, hábitos ou
              exercícios.
            </p>

            <div
              className={styles.toastModeGroup}
              role="radiogroup"
              aria-label="Modo dos avisos rápidos"
            >
              {TOAST_MODE_OPTIONS.map((option) => {
                const selected = toastMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`${styles.toastModeOption} ${
                      selected ? styles.toastModeOptionActive : ''
                    }`}
                    onClick={() => void handleSelectToastMode(option.value)}
                  >
                    <strong className={styles.toastModeLabel}>{option.label}</strong>
                    <span className={styles.toastModeHint}>{option.hint}</span>
                  </button>
                );
              })}
            </div>

            {uiPrefsNotice && (
              <p className={styles.inlineNotice} role="status">
                {uiPrefsNotice}
              </p>
            )}
          </Card>

          <BackupSection onBackupRestored={refreshPhysicalProfile} />
        </div>

        <Card className={`${styles.dangerCard} ${styles.dangerAccordion}`}>
          <button
            type="button"
            className={styles.dangerToggle}
            aria-expanded={dangerOpen}
            aria-controls="danger-delete-account-panel"
            onClick={() => setDangerOpen((open) => !open)}
          >
            <span className={styles.dangerToggleLead}>
              <AlertTriangle size={17} aria-hidden="true" className={styles.dangerIcon} />
              <span className={styles.dangerToggleText}>
                <strong>Zona de risco · Excluir conta local</strong>
                <span>Remove permanentemente todos os dados desta conta neste navegador.</span>
              </span>
            </span>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={`${styles.dangerChevron} ${dangerOpen ? styles.dangerChevronOpen : ''}`}
            />
          </button>

          {dangerOpen && (
            <div id="danger-delete-account-panel" className={styles.dangerPanel}>
              <p className={styles.sectionDescription}>
                Esta ação remove permanentemente sua conta, perfil, planos nutricionais, hábitos
                diários, exercícios e registros de refeições deste navegador. Outras contas salvas
                no mesmo navegador não serão afetadas.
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
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
