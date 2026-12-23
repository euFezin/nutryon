import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import styles from './AboutPage.module.css';

const METHODOLOGY_ITEMS = [
  {
    title: 'Bases Nutricionais (Alimentos e Suplementos)',
    description:
      'O catálogo integra a Tabela Brasileira de Composição de Alimentos (TACO 4ª edição — NEPA/UNICAMP) e a Tabela Brasileira de Composição de Alimentos da USP (TBCA/USP v7.2 — FCF/USP & FoRC), preservando códigos e nutrientes originais. Para suplementos esportivos, o Nutryon oferece referências genéricas baseadas na média de 4 rótulos comerciais por categoria (sempre sinalizadas como estimativa), além do cadastro de alimentos personalizados direto pelo rótulo.',
  },
  {
    title: 'Gasto Energético em Exercícios',
    description:
      'As atividades físicas utilizam códigos e valores MET do 2024 Adult Compendium of Physical Activities, aplicando a equação padrão kcal = MET × peso corporal (kg) × (duração em minutos / 60). O gasto estimado é exibido de forma estritamente informativa e nunca altera automaticamente sua meta calórica alimentar.',
  },
  {
    title: 'Cálculos Metabólicos e Distribuição de Macros',
    description:
      'A Taxa Metabólica Basal (TMB) é estimada pela equação de Mifflin-St Jeor (1990), multiplicada por fatores de atividade para o gasto energético diário (TDEE). Os macronutrientes utilizam os coeficientes de Atwater (4 kcal/g para proteínas e carboidratos; 9 kcal/g para gorduras), respeitando pisos mínimos de segurança calórica e permitindo personalização manual.',
  },
  {
    title: 'Tendência Corporal e Consistência',
    description:
      'A evolução de peso combina pesagens individuais com média móvel simples de 7 dias para suavizar oscilações naturais de retenção hídrica. As métricas de hábitos e relatórios nutricionais consolidam médias e aderência em janelas móveis de 7, 30 e 90 dias, sempre sobre a data local do usuário.',
  },
] as const;

export function AboutPage() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#metodologia') {
      const target = document.getElementById('metodologia');
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash]);

  return (
    <div className="container">
      <article className={styles.wrapper}>
        <InternalPageHeader
          title="Sobre o Nutryon"
          subtitle="Uma aplicação independente voltada à nutrição, alimentação consciente e acompanhamento diário de hábitos de saúde e atividade física."
          justifySubtitle
        />

        <blockquote className={styles.quote}>
          &ldquo;Nutryon is the successor to the original Vitracka project, rebuilt with a renewed
          architecture and a more focused purpose.&rdquo;
        </blockquote>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>Origem e propósito</h2>
          <p className={styles.paragraph}>
            O Nutryon nasce da experiência adquirida no projeto anterior Vitracka, preservando a
            identidade visual em tons escuros e verde esmeralda, mas reconstruindo completamente sua
            proposta com foco em clareza e facilidade de uso.
          </p>
          <p className={styles.paragraph}>
            Em vez de dispersar recursos ou depender de estimativas opacas, o aplicativo concentra-se
            em entregar fundamentos confiáveis: metas transparentes por objetivo, rastreamento de
            calorias integrado às tabelas oficiais brasileiras TACO e TBCA/USP, registro diário de
            água, sono, passos e exercícios, além de acompanhamento de peso e relatórios
            nutricionais.
          </p>
        </section>

        <section id="metodologia" className={styles.methodologyAnchor} aria-labelledby="methodology-heading">
          <div className={styles.midnightCard}>
            <h2 id="methodology-heading" className={styles.sectionTitle}>
              Metodologia e Fontes Científicas
            </h2>
            <p className={styles.paragraph}>
              Todos os cálculos e tabelas do Nutryon são transparentes e têm caráter informativo de
              apoio à rotina — não substituem acompanhamento médico ou nutricional individualizado.
            </p>
            <div className={styles.methodologyGrid}>
              {METHODOLOGY_ITEMS.map((item) => (
                <div key={item.title} className={styles.methodologyItem}>
                  <h3 className={styles.methodologyTitle}>{item.title}</h3>
                  <p className={styles.methodologyText}>{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>Privacidade e evolução contínua</h2>
          <p className={styles.paragraph}>
            Nesta versão, todos os seus dados ficam salvos apenas no navegador do dispositivo em que
            você utiliza o Nutryon, separados por conta, com exportação e restauração em backup JSON
            local. O aplicativo foi estruturado para evoluir futuramente com sincronização em nuvem
            sem perder a transparência nos cálculos nem a simplicidade da interface.
          </p>
        </section>
      </article>
    </div>
  );
}
