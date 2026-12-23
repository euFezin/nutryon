import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import styles from '@/pages/AboutPage/AboutPage.module.css';

export function TermsPage() {
  return (
    <div className="container">
      <article className={styles.wrapper}>
        <InternalPageHeader
          title="Termos de Uso"
          subtitle="Condições de utilização da primeira versão local do Nutryon."
          justifySubtitle
        />

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>1. Finalidade informativa</h2>
          <p className={styles.paragraph}>
            O Nutryon é uma ferramenta de organização pessoal voltada a cálculos metabólicos,
            acompanhamento de calorias com base na tabela TACO e registro de hábitos diários. As
            estimativas exibidas possuem caráter informativo e educacional e não substituem
            avaliação, diagnóstico ou prescrição por nutricionista ou médico.
          </p>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>2. Funcionamento local nesta versão</h2>
          <p className={styles.paragraph}>
            Nesta primeira versão, o Nutryon opera integralmente no navegador do usuário, sem
            servidor remoto nem banco de dados SQL. A limpeza dos dados do navegador ou a troca de
            dispositivo remove ou impede o acesso aos registros salvos localmente.
          </p>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>3. Limitações de autenticação local</h2>
          <p className={styles.paragraph}>
            O sistema de cadastro e login local tem finalidade de organização e prototipagem no
            dispositivo, não oferecendo garantias de segurança equivalentes a uma autenticação em
            servidor de produção. Recomenda-se não reutilizar senhas de serviços críticos.
          </p>
        </section>
      </article>
    </div>
  );
}
