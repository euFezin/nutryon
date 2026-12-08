import { Activity, Calculator, Database, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Badge, Card } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import styles from './LandingPage.module.css';

const CORE_PILLARS = [
  {
    icon: Calculator,
    title: 'Calculadora Metabólica',
    description:
      'Estimativas transparentes de TMB (Mifflin-St Jeor), TDEE e macronutrientes por objetivo — cutting, manutenção ou bulking.',
  },
  {
    icon: Utensils,
    title: 'Rastreador de Calorias',
    description:
      'Organize refeições por dia, informe quantidades em gramas e acompanhe o consumo acumulado frente às suas metas.',
  },
  {
    icon: Database,
    title: 'Tabelas TACO & TBCA/USP',
    description:
      'Bases locais fundamentadas na TACO (4ª edição) e na TBCA/USP, além de alimentos personalizados, sem valores fictícios.',
  },
  {
    icon: Activity,
    title: 'Hábitos Diários',
    description:
      'Registre consumo de água, horas de sono e contagem de passos por data, com persistência local por usuário.',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="container">
      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <BrandLogo size="lg" />
          <Badge>Nutrição e Hábitos · TACO &amp; TBCA/USP</Badge>
          <h1 className={styles.title}>
            Controle nutricional claro, <span className={styles.highlight}>sem complicação</span>
          </h1>
          <p className={styles.subtitle}>
            O Nutryon reúne cálculo metabólico transparente, rastreamento de calorias com as
            tabelas TACO e TBCA/USP e acompanhamento diário de água, sono e passos em uma interface
            limpa e focada.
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

      <section className={styles.pillars} aria-labelledby="pillars-heading">
        <div className={styles.sectionHeader}>
          <p className={styles.eyebrow}>Núcleo Funcional</p>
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
