import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthError } from '@/application/AuthService';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Button, Card, Input } from '@/components/ui';
import { MIN_PASSWORD_LENGTH } from '@/domain/validation/authValidators';
import styles from './AuthPages.module.css';

export function RegisterPage() {
  const { register, rememberSessionDefault } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [persistAcrossRestarts, setPersistAcrossRestarts] = useState(rememberSessionDefault);
  const [acceptTerms, setAcceptTerms] = useState(false);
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
      await register({
        name,
        email,
        password,
        confirmPassword,
        acceptTerms,
        persistAcrossRestarts,
      });
      navigate('/onboarding', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
      } else {
        setError('Não foi possível criar sua conta agora. Tente novamente.');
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
          <h1 className={styles.title}>Criar conta no Nutryon</h1>
          <p className={styles.subtitle}>
            Crie sua conta em segundos. Em seguida, você configura seu perfil e metas para começar a
            acompanhar refeições, hábitos e evolução.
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
              label="Nome"
              type="text"
              autoComplete="name"
              placeholder="Seu nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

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
              autoComplete="new-password"
              placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Input
              label="Confirmar senha"
              type="password"
              autoComplete="new-password"
              placeholder="Repita sua senha"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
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
                  Desmarque para encerrar a sessão automaticamente ao fechar o navegador.
                </span>
              </span>
            </label>

            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                className={styles.checkbox}
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
              />
              <span className={styles.checkboxLabel}>
                Li e aceito os{' '}
                <Link to="/termos" className={styles.inlineLink}>
                  Termos de Uso
                </Link>{' '}
                e a{' '}
                <Link to="/privacidade" className={styles.inlineLink}>
                  Política de Privacidade
                </Link>{' '}
                do Nutryon.
              </span>
            </label>

            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? 'Criando conta...' : 'Criar conta'}
            </Button>
          </form>
        </Card>

        <p className={styles.footerNote}>
          Já possui uma conta?{' '}
          <Link to="/login" className={styles.inlineLink}>
            Entrar
          </Link>
        </p>

        <p className={styles.prototypeNotice}>
          Armazenamento local: sua conta e seus registros ficam salvos apenas neste navegador e
          dispositivo, protegidos por senha e separados por conta.
        </p>
      </div>
    </div>
  );
}
