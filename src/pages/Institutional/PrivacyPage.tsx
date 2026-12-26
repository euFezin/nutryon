import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import styles from '@/pages/AboutPage/AboutPage.module.css';

export function PrivacyPage() {
  return (
    <div className="container">
      <article className={styles.wrapper}>
        <InternalPageHeader
          title="Política de Privacidade"
          subtitle="Como o Nutryon v1 armazena e isola seus dados localmente no navegador."
          justifySubtitle
        />

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>1. Armazenamento exclusivo no navegador</h2>
          <p className={styles.paragraph}>
            O Nutryon não envia seus dados pessoais, cálculos, refeições ou hábitos para servidores
            externos. Todos os registros e preferências ficam salvos apenas no armazenamento local
            do navegador do seu dispositivo.
          </p>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>2. Proteção local de senhas e limitações</h2>
          <p className={styles.paragraph}>
            As senhas cadastradas localmente passam por criptografia derivada com salt aleatório
            individual, evitando armazenamento em texto puro. Ainda assim, trata-se de uma conta
            local no dispositivo e não substitui proteção em nuvem caso você limpe os dados do
            navegador.
          </p>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>3. Isolamento e exclusão de dados</h2>
          <p className={styles.paragraph}>
            Cada conta criada possui seus dados isolados por usuário. Você pode exportar seu backup
            ou excluir sua conta e todos os dados locais a qualquer momento em Configurações →
            Informações/Backup da conta.
          </p>
        </section>
      </article>
    </div>
  );
}
