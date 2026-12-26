import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Button, Input } from '@/components/ui';
import styles from './AuthPages.module.css';

interface RedirectState {
  from?: string;
}

export function LoginPage() {
  const { login, rememberSessionDefault } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as RedirectState | null)?.from ?? '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [persistAcrossRestarts, setPersistAcrossRestarts] = useState(rememberSessionDefault);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPersistAcrossRestarts(rememberSessionDefault);
  }, [rememberSessionDefault]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login({ email, password, persistAcrossRestarts });
      navigate(fromPath, { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
      } else {
        setError('Não foi possível entrar agora. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.loginPage}>
      <div className={styles.loginShell}>
        <header className={styles.loginTopBar}>
          <Link to="/" className={styles.circleBackBtn} aria-label="Voltar para o início">
            <ArrowLeft size={18} aria-hidden="true" />
          </Link>
          <Link to="/onboarding" className={styles.topTextLink}>
            Criar conta
          </Link>
        </header>

        <section className={styles.loginCenterStage} aria-label="Formulário de login">
          <div className={styles.header}>
            <BrandLogo size="lg" />
            <h1 className={styles.title}>Entrar no Nutryon</h1>
            <p className={styles.subtitle}>
              Acesse seus cálculos, metas nutricionais e registros diários salvos neste navegador.
            </p>
          </div>

          <div className={styles.midnightCard}>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              {error && (
                <div className={styles.alertError} role="alert">
                  {error}
                </div>
              )}

              <Input
                label="E-mail"
                type="email"
                autoComplete="email"
                placeholder="voce@exemplo.com"
                className={styles.midnightInput}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Input
                label="Senha"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Sua senha"
                className={styles.midnightInput}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                endAdornment={
                  <button
                    type="button"
                    className={styles.passwordToggleBtn}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? (
                      <EyeOff size={17} aria-hidden="true" />
                    ) : (
                      <Eye size={17} aria-hidden="true" />
                    )}
                  </button>
                }
                required
              />

              <label className={styles.checkboxRowMidnight}>
                <input
                  type="checkbox"
                  className={styles.checkboxCustom}
                  checked={persistAcrossRestarts}
                  onChange={(e) => setPersistAcrossRestarts(e.target.checked)}
                />
                <span className={styles.checkboxLabel}>
                  Manter conectado neste navegador
                  <span className={styles.checkboxHint}>
                    Quando marcado, o login permanece ativo mesmo após fechar e reabrir o navegador.
                  </span>
                </span>
              </label>

              <Button type="submit" fullWidth className={styles.pillPrimaryBtn} disabled={submitting}>
                {submitting ? 'Entrando...' : 'Entrar'}
              </Button>
            </form>
          </div>

          <p className={styles.footerNote}>
            Ainda não tem conta?{' '}
            <Link to="/onboarding" className={styles.inlineLink}>
              Criar conta
            </Link>
          </p>

          <p className={styles.prototypeNotice}>
            Armazenamento local: sua conta e seus registros ficam salvos apenas neste navegador e
            dispositivo.{' '}
            <Link to="/privacidade" className={styles.inlineLink}>
              Saiba mais
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
