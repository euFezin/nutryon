import type { CSSProperties } from 'react';
import { Button, Modal } from '@/components/ui';
import { VixAvatarBadge } from '@/components/Vix/VixAvatarBadge';
import { NUTRYCOIN_IMAGE_PATH, type ShopCatalogItem } from '@/domain/shop/streakShop';
import styles from './ShopPurchaseConfirmModal.module.css';

export interface ShopPurchaseConfirmModalProps {
  item: ShopCatalogItem;
  selectedVixAvatarId?: string;
  availableCoins: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ShopPurchaseConfirmModal({
  item,
  selectedVixAvatarId,
  availableCoins,
  busy,
  onConfirm,
  onClose,
}: ShopPurchaseConfirmModalProps) {
  const remainingCoins = Math.max(0, availableCoins - item.costCoins);

  return (
    <Modal
      title="Confirmar compra"
      subtitle="Revise os detalhes antes de usar suas NutryCoins."
      size="sm"
      mobileMode="dialog"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className={styles.body}>
        <div
          className={styles.previewCard}
          style={{ '--shop-glow-color': item.glowColor } as CSSProperties}
        >
          {item.kind === 'frame' ? (
            <VixAvatarBadge
              avatarId={selectedVixAvatarId}
              frameId={item.frameId}
              size="md"
              alt={item.title}
            />
          ) : (
            <img src={item.imagePath} alt={item.title} className={styles.previewImg} />
          )}
          <div className={styles.previewInfo}>
            <div className={styles.titleRow}>
              <strong className={styles.itemTitle}>{item.title}</strong>
              <span className={styles.tagPill}>{item.tag}</span>
            </div>
            {item.passiveBonusLabel && (
              <span className={styles.bonusBadge}>{item.passiveBonusLabel}</span>
            )}
          </div>
        </div>

        <p className={styles.promptText}>
          Deseja confirmar a compra de <strong>{item.title}</strong> por{' '}
          <strong>{item.costCoins.toLocaleString('pt-BR')} NutryCoins</strong>?
        </p>

        <div className={styles.balanceSummary}>
          <div className={styles.balanceRow}>
            <span className={styles.balanceLabel}>Saldo atual</span>
            <span className={styles.balanceValue}>
              <img src={NUTRYCOIN_IMAGE_PATH} alt="" width={14} height={14} aria-hidden="true" />
              {availableCoins.toLocaleString('pt-BR')}
            </span>
          </div>
          <div className={styles.balanceRow}>
            <span className={styles.balanceLabel}>Após a compra</span>
            <strong className={styles.balanceAfter}>
              <img src={NUTRYCOIN_IMAGE_PATH} alt="" width={14} height={14} aria-hidden="true" />
              {remainingCoins.toLocaleString('pt-BR')}
            </strong>
          </div>
        </div>

        <div className={styles.actions}>
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" disabled={busy} onClick={onConfirm}>
            {busy ? 'Comprando...' : 'Confirmar compra'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
