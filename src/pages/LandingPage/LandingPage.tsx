import { Activity, ArrowRight, BookOpen, Target, TrendingUp, Utensils } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Badge, Card } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import { VixInteractiveAvatar } from '@/components/Vix/VixInteractiveAvatar';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './LandingPage.module.css';

const HOW_IT_WORKS_STEPS = [
  {
    number: '1',
    title: 'Configure seu perfil e objetivo',
    description:
      'Informe suas medidas, rotina de atividade e se busca emagrecimento, manutenção ou ganho de massa.',
  },
  {
    number: '2',
    title: 'Ative sua meta diária',
    description:
      'Receba recomendações claras de calorias e macronutrientes para o seu corpo — ou ajuste manualmente.',
  },
  {
    number: '3',
    title: 'Registre o dia e acompanhe a evolução',
    description:
      'Lance refeições, água, sono, passos e pesagens para enxergar seu progresso ao longo das semanas.',
  },
] as const;

const CORE_PILLARS = [
  {
    icon: Target,
    title: 'Perfil e Metas Personalizadas',
    description:
      'Estimativas transparentes do seu gasto energético diário e metas de proteínas, carboidratos e gorduras para o seu objetivo.',
  },
  {
    icon: Utensils,
    title: 'Rastreador com Tabelas Oficiais',
    description:
      'Organize refeições por dia com quase 3.000 alimentos das tabelas brasileiras TACO e TBCA/USP, além de alimentos e modelos próprios.',
  },
  {
    icon: Activity,
    title: 'Hábitos Diários',
    description:
      'Registre consumo de água, horas de sono e contagem de passos por data de forma rápida e organizada.',
  },
  {
    icon: TrendingUp,
    title: 'Evolução de Peso e Relatórios',
    description:
      'Acompanhe sua tendência real de peso com média móvel de 7 dias e consulte médias semanais e mensais de consumo.',
  },
] as const;

const METHODOLOGY_PILLS = [
  {
    title: 'TACO 4ª ed. & TBCA/USP v7.2',
    detail: 'Tabelas oficiais brasileiras + referências genéricas de suplementos e itens próprios.',
  },
  {
    title: 'Compendium 2024 (MET)',
    detail: 'Gasto energético informativo em exercícios, sem alterar sua meta alimentar.',
  },
  {
    title: 'Mifflin-St Jeor & Atwater',
    detail: 'Cálculos transparentes de TMB, TDEE e macronutrientes com pisos de segurança.',
  },
  {
    title: 'Média móvel de 7 dias',
    detail: 'Tendência real de peso corporal e aderência consolidada em 7, 30 e 90 dias.',
  },
] as const;

export function LandingPage() {
  const { user, isLoading } = useAuth();
  const isMobileLanding = useMediaQuery('(max-width: 1023px)');

  if (isLoading) {
    return null;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  if (isMobileLanding) {
    const vixOriginal = getVixAvatarById('vix_original');
    return (
      <div className={styles.mobileLanding}>
        <div className={styles.mobileLandingGlow} aria-hidden="true" />
        <div className={styles.mobileLandingInner}>
          <BrandLogo size="lg" />

          <div className={styles.mobileVixStage}>
            <VixInteractiveAvatar avatar={vixOriginal} size="md" interactive={false} />
          </div>

          <div className={styles.mobileCopy}>
            <h1 className={styles.mobileTitle}>
              Nutrição clara para a sua <span className={styles.highlight}>rotina real</span>
            </h1>
            <p className={styles.mobileSubtitle}>
              Metas diárias, refeições em medidas caseiras, hábitos e evolução em um só app.
            </p>
          </div>

          <div className={styles.mobileActions}>
            <Link
              to="/onboarding"
              className={buttonClassName({ size: 'lg', fullWidth: true })}
            >
              Criar conta
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link
              to="/login"
              className={buttonClassName({ variant: 'secondary', size: 'lg', fullWidth: true })}
            >
              Entrar
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <BrandLogo size="lg" />
          <Badge>Nutrição, Hábitos e Evolução · TACO &amp; TBCA</Badge>
          <h1 className={styles.title}>
            Controle nutricional claro, <span className={styles.highlight}>sem complicação</span>
          </h1>
          <p className={styles.subtitle}>
            Defina metas reais para o seu objetivo, registre suas refeições com bases oficiais de
            alimentos brasileiros e acompanhe água, sono, passos e evolução de peso em um só lugar.
          </p>
          <div className={styles.actions}>
            {user ? (
              <Link to="/dashboard" className={buttonClassName({ size: 'lg' })}>
                Ir para o painel
              </Link>
            ) : (
              <>
                <Link to="/cadastro" className={buttonClassName({ size: 'lg' })}>
                  Criar conta gratuita
                </Link>
                <Link
                  to="/login"
                  className={buttonClassName({ variant: 'secondary', size: 'lg' })}
                >
                  Já tenho conta
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className={styles.howItWorks} aria-labelledby="how-it-works-heading">
        <div className={styles.sectionHeader}>
          <p className={styles.eyebrow}>Como funciona</p>
          <h2 id="how-it-works-heading" className={styles.sectionTitle}>
            Comece em 3 passos simples
          </h2>
        </div>

        <ol className={styles.stepsGrid}>
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li key={step.number} className={styles.stepCard}>
              <span className={styles.stepNumber} aria-hidden="true">
                {step.number}
              </span>
              <h3 className={styles.cardTitle}>{step.title}</h3>
              <p className={styles.cardText}>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.pillars} aria-labelledby="pillars-heading">
        <div className={styles.sectionHeader}>
          <p className={styles.eyebrow}>O que você encontra</p>
          <h2 id="pillars-heading" className={styles.sectionTitle}>
            Os quatro pilares do Nutryon
          </h2>
        </div>

        <div className={styles.grid}>
          {CORE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title} interactive>
                <span className={styles.cardIcon} aria-hidden="true">
                  <Icon size={20} />
                </span>
                <h3 className={styles.cardTitle}>{pillar.title}</h3>
                <p className={styles.cardText}>{pillar.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className={styles.methodology} aria-labelledby="landing-methodology-heading">
        <Card className={styles.methodologyCard}>
          <div className={styles.methodologyHeader}>
            <div className={styles.methodologyHeaderText}>
              <p className={styles.eyebrow}>
                <BookOpen size={13} aria-hidden="true" className={styles.eyebrowIcon} />
                Transparência científica
              </p>
              <h2 id="landing-methodology-heading" className={styles.methodologyTitle}>
                Base Científica e Metodologia
              </h2>
              <p className={styles.methodologySubtitle}>
                Sem fórmulas ocultas: conheça as referências brasileiras e internacionais por trás
                dos cálculos do Nutryon.
              </p>
            </div>
            <Link
              to="/sobre#metodologia"
              className={buttonClassName({ variant: 'secondary', size: 'sm' })}
            >
              Ler metodologia completa
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.methodologyGrid}>
            {METHODOLOGY_PILLS.map((item) => (
              <div key={item.title} className={styles.methodologyItem}>
                <strong className={styles.methodologyItemTitle}>{item.title}</strong>
                <span className={styles.methodologyItemDetail}>{item.detail}</span>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
