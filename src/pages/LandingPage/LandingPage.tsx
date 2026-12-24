import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Dumbbell,
  SlidersHorizontal,
  Target,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { Badge, Card } from '@/components/ui';
import { buttonClassName } from '@/components/ui/buttonStyles';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './LandingPage.module.css';

const MOBILE_FEATURE_CARDS = [
  {
    id: 'simplified',
    icon: SlidersHorizontal,
    title: 'Tema Simplificado',
    description: 'Visual direto e sem distrações para registrar suas refeições em segundos.',
  },
  {
    id: 'catalog',
    icon: Utensils,
    title: 'Catálogo Extenso',
    description: 'Mais de 3.000 alimentos com porções e medidas caseiras prontas para o seu dia.',
  },
  {
    id: 'exercises',
    icon: Dumbbell,
    title: 'Exercícios Catalogados',
    description: 'Atividades com estimativas reais de gasto em kcal por intensidade e duração.',
  },
  {
    id: 'score',
    icon: Award,
    title: 'Score de Alimentos',
    description: 'Nota nutricional clara para comparar escolhas e montar refeições mais equilibradas.',
  },
] as const;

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
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const userInteractedRef = useRef(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (!isMobileLanding) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      if (userInteractedRef.current) return;
      const track = carouselRef.current;
      if (!track || typeof track.scrollTo !== 'function') return;
      setActiveSlide((prev) => {
        const next = (prev + 1) % MOBILE_FEATURE_CARDS.length;
        const cardEl = track.children[next] as HTMLElement | undefined;
        if (cardEl) {
          track.scrollTo({
            left: cardEl.offsetLeft - track.offsetLeft,
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 4200);

    return () => window.clearInterval(timer);
  }, [isMobileLanding]);

  function handleCarouselScroll() {
    const track = carouselRef.current;
    if (!track || track.children.length === 0) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((child, idx) => {
      const el = child as HTMLElement;
      const elCenter = el.offsetLeft - track.offsetLeft + el.clientWidth / 2;
      const distance = Math.abs(elCenter - center);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = idx;
      }
    });
    setActiveSlide(closestIndex);
  }

  function handleSelectSlide(index: number) {
    userInteractedRef.current = true;
    setActiveSlide(index);
    const track = carouselRef.current;
    if (!track || typeof track.scrollTo !== 'function') return;
    const cardEl = track.children[index] as HTMLElement | undefined;
    if (cardEl) {
      track.scrollTo({
        left: cardEl.offsetLeft - track.offsetLeft,
        behavior: 'smooth',
      });
    }
  }

  if (isLoading) {
    return null;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  if (isMobileLanding) {
    return (
      <div className={styles.mobileLanding}>
        <div className={styles.mobileLandingGlow} aria-hidden="true" />
        <div className={styles.mobileLandingInner}>
          <div className={styles.mobileHeroCenter}>
            <div className={styles.mobileBrandSpotlight}>
              <BrandLogo size="lg" />
            </div>

            <div className={styles.mobileCopy}>
              <h1 className={styles.mobileTitle}>
                Nutrição clara para a sua <span className={styles.mobileHighlight}>rotina real</span>
              </h1>
              <p className={styles.mobileSubtitle}>
                Metas diárias, refeições em medidas caseiras, hábitos e evolução em um só app.
              </p>
            </div>

            <div className={styles.carouselSection} aria-label="Destaques do aplicativo">
              <div
                ref={carouselRef}
                className={styles.featureCarouselTrack}
                onScroll={handleCarouselScroll}
                onTouchStart={() => {
                  userInteractedRef.current = true;
                }}
                onPointerDown={() => {
                  userInteractedRef.current = true;
                }}
              >
                {MOBILE_FEATURE_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <article key={card.id} className={styles.featureSlideCard}>
                      <div className={styles.featureCardHeader}>
                        <span className={styles.featureCardIcon} aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <h2 className={styles.featureCardTitle}>{card.title}</h2>
                      </div>
                      <p className={styles.featureCardDesc}>{card.description}</p>
                    </article>
                  );
                })}
              </div>

              <div className={styles.carouselDots} role="tablist" aria-label="Funcionalidades">
                {MOBILE_FEATURE_CARDS.map((card, index) => (
                  <button
                    key={card.id}
                    type="button"
                    role="tab"
                    aria-selected={activeSlide === index}
                    aria-label={card.title}
                    className={`${styles.carouselDot} ${
                      activeSlide === index ? styles.carouselDotActive : ''
                    }`}
                    onClick={() => handleSelectSlide(index)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className={styles.mobileActions}>
            <Link
              to="/onboarding"
              className={buttonClassName({
                size: 'lg',
                fullWidth: true,
                className: styles.mobilePrimaryCta,
              })}
            >
              Começar agora
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link
              to="/login"
              className={buttonClassName({
                variant: 'secondary',
                size: 'lg',
                fullWidth: true,
                className: styles.mobileSecondaryCta,
              })}
            >
              Já possuo uma conta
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
