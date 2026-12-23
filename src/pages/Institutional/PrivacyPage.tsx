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
            O Nutryon v1 não envia seus dados pessoais, cálculos, refeições ou hábitos para
            servidores externos nem utiliza serviços de Inteligência Artificial. Todos os registros
            estruturados ficam salvos localmente em IndexedDB, enquanto preferências leves e o
            estado da sessão utilizam LocalStorage ou SessionStorage.
          </p>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>2. Proteção local de senhas e limitações</h2>
          <p className={styles.paragraph}>
            As senhas cadastradas localmente passam por derivação PBKDF2-HMAC-SHA256 com salt
            aleatório individual via Web Crypto API, evitando armazenamento em texto puro. Ainda
            assim, trata-se de autenticação local de prototipagem e não equivale à proteção de um
            servidor autenticado em produção.
          </p>
        </section>

        <section className={styles.midnightCard}>
          <h2 className={styles.sectionTitle}>3. Isolamento e exclusão de dados</h2>
          <p className={styles.paragraph}>
            Cada conta criada possui seus dados isolados por identificador interno de usuário. Você
            pode excluir sua conta e todos os seus dados locais a qualquer momento em Configurações.
          </p>
        </section>
      </article>
    </div>
  );
}
