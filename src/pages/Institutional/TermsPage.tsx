import { Badge, Card } from '@/components/ui';
import styles from '@/pages/AboutPage/AboutPage.module.css';

export function TermsPage() {
  return (
    <div className="container">
      <article className={styles.wrapper}>
        <header className={styles.header}>
          <div>
            <Badge>Institucional</Badge>
          </div>
          <h1 className={styles.title}>Termos de Uso</h1>
          <p className={styles.lead}>
            Condições de utilização da primeira versão local do Nutryon.
          </p>
        </header>

        <Card>
          <h2 className={styles.sectionTitle}>1. Finalidade informativa</h2>
          <p className={styles.paragraph}>
            O Nutryon é uma ferramenta de organização pessoal voltada a cálculos metabólicos,
            acompanhamento de calorias com base na tabela TACO e registro de hábitos diários. As
            estimativas exibidas possuem caráter informativo e educacional e não substituem
            avaliação, diagnóstico ou prescrição por nutricionista ou médico.
          </p>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>2. Funcionamento local nesta versão</h2>
          <p className={styles.paragraph}>
            Nesta primeira versão, o Nutryon opera integralmente no navegador do usuário, sem
            servidor remoto nem banco de dados SQL. A limpeza dos dados do navegador ou a troca de
            dispositivo remove ou impede o acesso aos registros salvos localmente.
          </p>
        </Card>

        <Card>
          <h2 className={styles.sectionTitle}>3. Limitações de autenticação local</h2>
          <p className={styles.paragraph}>
            O sistema de cadastro e login local tem finalidade de organização e prototipagem no
            dispositivo, não oferecendo garantias de segurança equivalentes a uma autenticação em
            servidor de produção. Recomenda-se não reutilizar senhas de serviços críticos.
          </p>
        </Card>
      </article>
    </div>
  );
}
