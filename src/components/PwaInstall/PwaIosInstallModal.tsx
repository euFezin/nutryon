import { PlusSquare, Share } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import styles from './PwaInstallBanner.module.css';

export interface PwaIosInstallModalProps {
  onClose: () => void;
}

export function PwaIosInstallModal({ onClose }: PwaIosInstallModalProps) {
  return (
    <Modal
      title="Instalar no iPhone / iPad"
      titleId="pwa-ios-install-title"
      closeLabel="Fechar instruções de instalação"
      size="sm"
      mobileMode="sheet"
      onClose={onClose}
    >
      <div className={styles.iosModalBody}>
        <p className={styles.iosLead}>
          Adicione o Nutryon à sua Tela de Início para abrir em tela cheia como aplicativo.
        </p>

        <ol className={styles.iosSteps}>
          <li className={styles.iosStep}>
            <span className={styles.iosStepIcon} aria-hidden="true">
              <Share size={18} />
            </span>
            <div className={styles.iosStepText}>
              <strong>1. Toque em Compartilhar</strong>
              <span>Use o botão de compartilhamento na barra inferior ou superior do Safari.</span>
            </div>
          </li>

          <li className={styles.iosStep}>
            <span className={styles.iosStepIcon} aria-hidden="true">
              <PlusSquare size={18} />
            </span>
            <div className={styles.iosStepText}>
              <strong>2. Adicionar à Tela de Início</strong>
              <span>Role as opções, toque em &ldquo;Adicionar à Tela de Início&rdquo; e confirme.</span>
            </div>
          </li>
        </ol>

        <div className={styles.iosActions}>
          <Button type="button" onClick={onClose}>
            Entendi
          </Button>
        </div>
      </div>
    </Modal>
  );
}
