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
          <h2 className={styles.sectionTitle}>Origem e continuidade</h2>
          <p className={styles.paragraph}>
            O Nutryon nasce da experiência adquirida no projeto anterior Vitracka, preservando a
            familiaridade visual em tons escuros e verde esmeralda, mas reconstruindo completamente
            sua arquitetura e escopo como um produto novo.
          </p>
          <p className={styles.paragraph}>
            Em vez de dispersar recursos ou depender de Inteligência Artificial, esta primeira
            versão concentra-se em entregar fundamentos sólidos: cálculos metabólicos auditáveis,
            recomendações determinísticas por regras, rastreamento de calorias integrado à tabela
            oficial TACO e registro diário de água, sono e passos.
          </p>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>Arquitetura preparada para evoluir</h2>
          <p className={styles.paragraph}>
            Os dados desta versão inicial são armazenados localmente no navegador (IndexedDB e
            LocalStorage/SessionStorage) por meio de uma camada desacoplada de repositórios
            assíncronos. Essa separação permite substituir a persistência local por uma API e banco
            de dados SQL em versões futuras sem reescrever as regras de negócio nem a interface.
          </p>
        </Card>
      </article>
    </div>
  );
}
