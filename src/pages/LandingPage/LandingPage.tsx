import { Activity, Target, TrendingUp, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Badge, Card } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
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

export function LandingPage() {
  const { user } = useAuth();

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
    </div>
  );
}
