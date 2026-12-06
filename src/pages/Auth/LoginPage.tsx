import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Button, Card, Input } from '@/components/ui';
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
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.header}>
          <BrandLogo size="md" />
          <h1 className={styles.title}>Entrar no Nutryon</h1>
          <p className={styles.subtitle}>
            Acesse seus cálculos, metas nutricionais e registros diários salvos neste navegador.
          </p>
        </header>

        <Card>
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
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Senha"
              type="password"
              autoComplete="current-password"
              placeholder="Sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                className={styles.checkbox}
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

            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </Card>

        <p className={styles.footerNote}>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className={styles.inlineLink}>
            Criar conta
          </Link>
        </p>

        <p className={styles.prototypeNotice}>
          Armazenamento local (v1): suas credenciais e registros ficam apenas neste navegador como
          protótipo local — não equivale à autenticação em servidor de produção.{' '}
          <Link to="/privacidade" className={styles.inlineLink}>
            Saiba mais
          </Link>
        </p>
      </div>
    </div>
  );
}
