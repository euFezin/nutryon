import { Badge, Card } from '@/components/ui';
import styles from './AboutPage.module.css';

export function AboutPage() {
  return (
    <div className="container">
      <article className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Institucional</Badge>
          </div>
          <h1 className={styles.title}>Sobre o Nutryon</h1>
          <p className={styles.lead}>
            Uma aplicação independente voltada à nutrição, alimentação consciente e acompanhamento
            diário de hábitos de saúde e atividade física.
          </p>
        </header>

        <blockquote className={styles.quote}>
          &ldquo;Nutryon is the successor to the original Vitracka project, rebuilt with a renewed
          architecture and a more focused purpose.&rdquo;
        </blockquote>

        <Card>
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
            água, sono e passos, além de acompanhamento de peso e relatórios nutricionais.
          </p>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>Privacidade e evolução contínua</h2>
          <p className={styles.paragraph}>
            Nesta versão, todos os seus dados ficam salvos apenas no navegador do dispositivo em que
            você utiliza o Nutryon, separados por conta. O aplicativo foi estruturado para evoluir
            futuramente com sincronização em nuvem sem perder a transparência nos cálculos nem a
            simplicidade da interface.
          </p>
        </Card>
      </article>
    </div>
  );
}
