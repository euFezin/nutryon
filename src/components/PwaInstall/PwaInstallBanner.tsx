import { Download, Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { PwaIosInstallModal } from './PwaIosInstallModal';
import styles from './PwaInstallBanner.module.css';

export function PwaInstallBanner() {
  const {
    shouldShowBanner,
    isIosSafari,
    iosModalOpen,
    closeIosModal,
    dismissBanner,
    triggerInstall,
  } = usePwaInstall();

  if (!shouldShowBanner && !iosModalOpen) {
    return null;
  }

  return (
    <>
      {shouldShowBanner && (
        <section className={styles.banner} aria-label="Instalar aplicativo Nutryon">
          <div className={styles.iconWrap} aria-hidden="true">
            {isIosSafari ? <Smartphone size={18} /> : <Download size={18} />}
          </div>

          <div className={styles.textBlock}>
            <strong className={styles.title}>Instalar Nutryon</strong>
            <span className={styles.subtitle}>
              {isIosSafari
                ? 'Adicione à Tela de Início para acesso rápido em tela cheia.'
                : 'Tenha o app na sua tela inicial com carregamento instantâneo.'}
            </span>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.installBtn}
              onClick={() => void triggerInstall()}
            >
              {isIosSafari ? 'Como instalar' : 'Instalar app'}
            </button>
            <button
              type="button"
              className={styles.dismissBtn}
              aria-label="Dispensar aviso de instalação"
              onClick={dismissBanner}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {iosModalOpen && <PwaIosInstallModal onClose={closeIosModal} />}
    </>
  );
}
