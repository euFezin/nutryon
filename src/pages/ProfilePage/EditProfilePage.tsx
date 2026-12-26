import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { VixAvatarBadge } from '@/components/Vix/VixAvatarBadge';
import { Button, Input, Modal, useToast } from '@/components/ui';
import { METABOLIC_BOUNDS } from '@/domain/metabolic/calculator';
import type { BiologicalSex, PhysicalProfile } from '@/domain/types';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import { useSafeBack } from '@/hooks/useSafeBack';
import styles from './EditProfilePage.module.css';

type AccountSheet = 'username' | 'credentials' | 'birthDate' | 'city' | 'sex' | 'height' | null;

function computeAgeFromIso(birthIso: string, todayIso: string): number | null {
  if (!isValidISODate(birthIso)) return null;
  const [by, bm, bd] = birthIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) {
    age -= 1;
  }
  return age >= METABOLIC_BOUNDS.minAgeYears && age <= METABOLIC_BOUNDS.maxAgeYears ? age : null;
}

function formatBrDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function EditProfilePage() {
  const handleExit = useSafeBack('/perfil');
  const { user, updateAccount, changePassword } = useAuth();
  const { selectedVixAvatarId, selectedAvatarFrameId, birthDate, city, updateUiPreferences } =
    useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();

  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const today = toLocalISODate();

  const [activeSheet, setActiveSheet] = useState<AccountSheet>(null);
  const [savedProfile, setSavedProfile] = useState<PhysicalProfile | null>(null);
  const [latestRecordedWeightKg, setLatestRecordedWeightKg] = useState<number | null>(null);

  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [emailInput, setEmailInput] = useState(user?.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [birthInput, setBirthInput] = useState(birthDate ?? '');
  const [cityInput, setCityInput] = useState(city ?? '');
  const [heightInput, setHeightInput] = useState('');

  const [sheetError, setSheetError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const [profile, weightEntries] = await Promise.all([
      nutritionService.getProfile(user.id),
      repositories.weightEntries.listByUser(user.id),
    ]);
    setSavedProfile(profile);
    if (profile) {
      setHeightInput(String(profile.heightCm));
    }
    const latestWeight = weightEntries.length > 0 ? weightEntries[0].weightKg : null;
    setLatestRecordedWeightKg(latestWeight);
  }, [nutritionService, repositories.weightEntries, user]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    if (user) {
      setNameInput(user.name);
      setEmailInput(user.email);
    }
  }, [user]);

  useEffect(() => {
    setBirthInput(birthDate ?? '');
    setCityInput(city ?? '');
  }, [birthDate, city]);

  function openSheet(sheet: AccountSheet) {
    setSheetError(null);
    if (sheet === 'username' && user) setNameInput(user.name);
    if (sheet === 'credentials' && user) {
      setEmailInput(user.email);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
    if (sheet === 'birthDate') setBirthInput(birthDate ?? '');
    if (sheet === 'city') setCityInput(city ?? '');
    if (sheet === 'height') {
      setHeightInput(savedProfile ? String(savedProfile.heightCm) : '170');
    }
    setActiveSheet(sheet);
  }

  function resolveBaselineBodyValues() {
    const birthAge = birthDate ? computeAgeFromIso(birthDate, today) : null;
    return {
      sex: savedProfile?.sex ?? ('male' as BiologicalSex),
      ageYears: savedProfile?.ageYears ?? birthAge ?? 25,
      weightKg: savedProfile?.weightKg ?? latestRecordedWeightKg ?? 70,
      heightCm: savedProfile?.heightCm ?? 170,
      activityLevel: savedProfile?.activityLevel ?? 'moderate',
      goal: savedProfile?.goal ?? 'maintenance',
      targetWeightKg: savedProfile?.targetWeightKg ?? null,
    };
  }

  async function handleSaveUsername(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      await updateAccount({ name: nameInput, email: user.email });
      setActiveSheet(null);
      showToast({ message: 'Nome de usuário atualizado.', tone: 'success' });
    } catch (err) {
      setSheetError(err instanceof AuthError ? err.message : 'Erro ao atualizar nome.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCredentials(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    setSaving(true);
    try {
      if (emailInput.trim().toLowerCase() !== user.email.toLowerCase()) {
        await updateAccount({ name: user.name, email: emailInput });
      }
      if (currentPassword || newPassword || confirmPassword) {
        await changePassword({
          currentPassword,
          newPassword,
          confirmNewPassword: confirmPassword,
        });
      }
      setActiveSheet(null);
      showToast({ message: 'Dados de acesso atualizados.', tone: 'success' });
    } catch (err) {
      setSheetError(err instanceof AuthError ? err.message : 'Erro ao atualizar credenciais.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBirthDate(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    const trimmed = birthInput.trim();
    if (trimmed && (!isValidISODate(trimmed) || trimmed > today)) {
      setSheetError('Informe uma data de nascimento válida.');
      return;
    }

    setSaving(true);
    try {
      const nextBirth = trimmed || null;
      await updateUiPreferences({ birthDate: nextBirth });
      if (nextBirth && savedProfile) {
        const derivedAge = computeAgeFromIso(nextBirth, today);
        if (derivedAge !== null && derivedAge !== savedProfile.ageYears) {
          const updated = await nutritionService.calculateAndSaveProfile(user.id, {
            sex: savedProfile.sex,
            ageYears: derivedAge,
            weightKg: savedProfile.weightKg,
            heightCm: savedProfile.heightCm,
            activityLevel: savedProfile.activityLevel,
            goal: savedProfile.goal,
            targetWeightKg: savedProfile.targetWeightKg,
          });
          setSavedProfile(updated.profile);
        }
      }
      setActiveSheet(null);
      showToast({ message: 'Data de nascimento atualizada.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCity(event: FormEvent) {
    event.preventDefault();
    setSheetError(null);
    setSaving(true);
    try {
      const cleaned = cityInput.trim();
      await updateUiPreferences({ city: cleaned || null });
      setActiveSheet(null);
      showToast({ message: 'Cidade atualizada.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectSex(nextSex: BiologicalSex) {
    if (!user) return;
    setSaving(true);
    try {
      const base = resolveBaselineBodyValues();
      const res = await nutritionService.calculateAndSaveProfile(user.id, {
        ...base,
        sex: nextSex,
      });
      setSavedProfile(res.profile);
      setActiveSheet(null);
      showToast({ message: 'Sexo biológico atualizado.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveHeight(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSheetError(null);
    const parsedHeight = Number(heightInput.replace(',', '.'));
    if (
      !Number.isFinite(parsedHeight) ||
      parsedHeight < METABOLIC_BOUNDS.minHeightCm ||
      parsedHeight > METABOLIC_BOUNDS.maxHeightCm
    ) {
      setSheetError(
        `A altura deve estar entre ${METABOLIC_BOUNDS.minHeightCm} e ${METABOLIC_BOUNDS.maxHeightCm} cm.`,
      );
      return;
    }

    setSaving(true);
    try {
      const base = resolveBaselineBodyValues();
      const res = await nutritionService.calculateAndSaveProfile(user.id, {
        ...base,
        heightCm: parsedHeight,
      });
      setSavedProfile(res.profile);
      setActiveSheet(null);
      showToast({ message: `Altura atualizada para ${res.profile.heightCm} cm.`, tone: 'success' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Editar Perfil"
          hideStatusPill
          onExit={handleExit}
          exitLabel="Fechar editar perfil"
        />

        <Link to="/meu-vix" className={styles.vixBanner}>
          <span className={styles.vixBannerThumb} aria-hidden="true">
            <VixAvatarBadge
              avatarId={selectedVixAvatarId}
              frameId={selectedAvatarFrameId}
              size="sm"
            />
          </span>
          <span className={styles.vixBannerText}>
            <strong className={styles.vixBannerTitle}>Escolher avatar e borda VIX</strong>
            <span className={styles.vixBannerDesc}>
              Personalize o seu VIX e a borda exibida no perfil e para seus amigos.
            </span>
          </span>
          <ChevronRight size={18} className={styles.rowChevron} aria-hidden="true" />
        </Link>

        <section className={styles.section} aria-labelledby="section-my-account">
          <h2 id="section-my-account" className={styles.sectionHeading}>
            Minha conta
          </h2>
          <div className={styles.listCard}>
            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('username')}
            >
              <span className={styles.rowLabel}>Mudar nome de usuário</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{user?.name}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('credentials')}
            >
              <span className={styles.rowLabel}>Alterar e-mail ou senha da conta</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{user?.email}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              className={styles.listRow}
              onClick={() => openSheet('birthDate')}
            >
              <span className={styles.rowLabel}>Data de Nascimento</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {birthDate ? formatBrDate(birthDate) : 'Não informada'}
                </span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button type="button" className={styles.listRow} onClick={() => openSheet('city')}>
              <span className={styles.rowLabel}>Cidade</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>{city ?? 'Não informada'}</span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button type="button" className={styles.listRow} onClick={() => openSheet('sex')}>
              <span className={styles.rowLabel}>Sexo biológico</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {savedProfile
                    ? savedProfile.sex === 'male'
                      ? 'Masculino'
                      : 'Feminino'
                    : 'Não definido'}
                </span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>

            <button type="button" className={styles.listRow} onClick={() => openSheet('height')}>
              <span className={styles.rowLabel}>Altura</span>
              <span className={styles.rowRight}>
                <span className={styles.rowValue}>
                  {savedProfile ? `${savedProfile.heightCm} cm` : 'Não informada'}
                </span>
                <ChevronRight size={16} className={styles.rowChevron} aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        {activeSheet === 'username' && (
          <Modal
            title="Mudar nome de usuário"
            titleId="edit-username-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveUsername} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Nome de exibição"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'credentials' && (
          <Modal
            title="E-mail e senha da conta"
            titleId="edit-credentials-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveCredentials} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="E-mail da conta"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
              <Input
                label="Senha atual (para alterar senha)"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                label="Nova senha (opcional)"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Input
                label="Confirmar nova senha"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar alterações'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'birthDate' && (
          <Modal
            title="Data de Nascimento"
            titleId="edit-birthdate-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveBirthDate} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Data de nascimento"
                type="date"
                max={today}
                value={birthInput}
                onChange={(e) => setBirthInput(e.target.value)}
                hint="Sincroniza automaticamente a idade no seu perfil físico."
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'city' && (
          <Modal
            title="Cidade"
            titleId="edit-city-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveCity} noValidate>
              <Input
                label="Cidade"
                placeholder="Ex.: São Paulo, SP"
                maxLength={80}
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {activeSheet === 'sex' && (
          <Modal
            title="Sexo biológico"
            titleId="edit-sex-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <div className={styles.modalForm}>
              <div className={styles.choiceGroup} role="radiogroup" aria-label="Sexo biológico">
                {(
                  [
                    { value: 'male', label: 'Masculino' },
                    { value: 'female', label: 'Feminino' },
                  ] as const
                ).map((opt) => {
                  const isSelected = savedProfile?.sex === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={saving}
                      className={`${styles.choiceBtn} ${
                        isSelected ? styles.choiceBtnActive : ''
                      }`}
                      onClick={() => void handleSelectSex(opt.value)}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check size={16} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </Modal>
        )}

        {activeSheet === 'height' && (
          <Modal
            title="Altura"
            titleId="edit-height-title"
            closeLabel="Fechar"
            size="sm"
            mobileMode="sheet"
            onClose={() => setActiveSheet(null)}
          >
            <form className={styles.modalForm} onSubmit={handleSaveHeight} noValidate>
              {sheetError && <div className={styles.alertError}>{sheetError}</div>}
              <Input
                label="Altura (cm)"
                type="number"
                min={METABOLIC_BOUNDS.minHeightCm}
                max={METABOLIC_BOUNDS.maxHeightCm}
                step={1}
                unit="cm"
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                required
              />
              <div className={styles.modalActions}>
                <Button type="button" variant="ghost" onClick={() => setActiveSheet(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    </div>
  );
}
