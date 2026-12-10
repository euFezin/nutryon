import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, buttonClassName, Card, ProgressBar } from '@/components/ui';
import type { NutritionPlan, PhysicalProfile } from '@/domain/types';
import styles from './OnboardingGuide.module.css';

export interface OnboardingGuideProps {
  profile: PhysicalProfile | null;
  activePlan: NutritionPlan | null;
}

export function OnboardingGuide({ profile, activePlan }: OnboardingGuideProps) {
  const hasProfile = profile !== null;
  const hasActivePlan = activePlan !== null;

  if (hasProfile && hasActivePlan) {
    return null;
  }

  const completedSteps = (hasProfile ? 1 : 0) + (hasActivePlan ? 1 : 0);

  return (
    <section aria-labelledby="onboarding-guide-title">
      <Card className={styles.guideCard}>
        <div className={styles.topRow}>
          <div className={styles.headingGroup}>
            <div className={styles.badgesRow}>
              <Badge variant="brand">Primeiros passos</Badge>
              <Badge variant="neutral">{completedSteps} de 2 concluídas</Badge>
            </div>
            <h2 id="onboarding-guide-title" className={styles.title}>
              {hasProfile
                ? 'Seu perfil está salvo — falta só ativar seu plano'
                : 'Configure seu perfil para começar no Nutryon'}
            </h2>
            <p className={styles.subtitle}>
              {hasProfile
                ? 'Você já preencheu seus dados físicos e objetivo. Escolha uma recomendação para liberar suas metas diárias de calorias e macronutrientes.'
                : 'Em menos de 1 minuto você informa seus dados, define seu objetivo e ativa sua meta diária. Depois disso, todo o acompanhamento se ajusta automaticamente.'}
            </p>
          </div>

          <div className={styles.progressBox}>
            <div className={styles.progressHeader}>
              <span>Configuração inicial</span>
              <strong>{Math.round((completedSteps / 2) * 100)}%</strong>
            </div>
            <ProgressBar
              value={completedSteps}
              max={2}
              tone="brand"
              label="Progresso da configuração inicial"
            />
          </div>
        </div>

        <ol className={styles.stepsGrid}>
          <li
            className={`${styles.stepCard} ${
              hasProfile ? styles.stepDone : styles.stepCurrent
            }`}
          >
            <div className={styles.stepTop}>
              <span className={styles.stepNumber} aria-hidden="true">
                {hasProfile ? <CheckCircle2 size={18} /> : '1'}
              </span>
              <div className={styles.stepTitleGroup}>
                <h3 className={styles.stepTitle}>Informar perfil físico e objetivo</h3>
                {hasProfile && <Badge variant="brand">Concluída</Badge>}
              </div>
            </div>

            {hasProfile ? (
              <>
                <p className={styles.stepText}>
                  Dados salvos: <strong>{profile.weightKg} kg</strong> ·{' '}
                  <strong>{profile.heightCm} cm</strong> ·{' '}
                  <strong>{profile.ageYears} anos</strong>.
                </p>
                <div className={styles.stepActions}>
                  <Link
                    to="/calculadora"
                    className={buttonClassName({ variant: 'ghost', size: 'sm' })}
                  >
                    Revisar dados
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className={styles.stepText}>
                  Informe sexo biológico, idade, peso, altura, rotina de atividade e objetivo para
                  estimar suas necessidades diárias.
                </p>
                <div className={styles.stepActions}>
                  <Link to="/calculadora" className={buttonClassName({ size: 'sm' })}>
                    Configurar perfil e objetivo
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </li>

          <li
            className={`${styles.stepCard} ${
              hasProfile ? styles.stepCurrent : styles.stepUpcoming
            }`}
          >
            <div className={styles.stepTop}>
              <span className={styles.stepNumber} aria-hidden="true">
                2
              </span>
              <div className={styles.stepTitleGroup}>
                <h3 className={styles.stepTitle}>Calcular e ativar plano nutricional</h3>
                {hasProfile && <Badge variant="warning">Pendente</Badge>}
              </div>
            </div>

            {hasProfile ? (
              <>
                <p className={styles.stepText}>
                  Suas recomendações já estão prontas com base no seu perfil. Escolha a opção ideal
                  e clique em ativar.
                </p>
                <div className={styles.stepActions}>
                  <Link
                    to="/calculadora#recomendacoes"
                    className={buttonClassName({ size: 'sm' })}
                  >
                    Escolher e ativar plano
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className={styles.stepText}>
                  Assim que calcular seu perfil, você poderá escolher entre recomendações
                  automáticas ou personalizar seus macronutrientes.
                </p>
                <span className={styles.stepLockedHint}>Disponível após concluir a etapa 1</span>
              </>
            )}
          </li>
        </ol>

        <div className={styles.footerHint}>
          <Sparkles size={15} className={styles.footerIcon} aria-hidden="true" />
          <span>
            <strong>Próximo passo sugerido após ativar:</strong> registrar sua primeira refeição no
            Rastreador (opcional — você pode começar quando quiser).
          </span>
        </div>
      </Card>
    </section>
  );
}
