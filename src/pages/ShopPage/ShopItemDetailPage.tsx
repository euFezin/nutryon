import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ArrowLeft, Check, Shield, Sparkles } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShopError, ShopService, type ShopSummary } from '@/application/ShopService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useToast } from '@/components/ui';
import { VixAvatarBadge } from '@/components/Vix/VixAvatarBadge';
import {
  NUTRYCOIN_IMAGE_PATH,
  SHOP_CATALOG,
  type ShopCatalogItem,
} from '@/domain/shop/streakShop';
import { useLocalDate } from '@/hooks/useLocalDate';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { notifyNutryCoinsEvaluated } from '@/hooks/useNutryCoins';
import { triggerHaptic } from '@/shared/haptics';
import { ShopPurchaseConfirmModal } from './ShopPurchaseConfirmModal';
import { resolveShopItemUiState } from './shopItemState';
import styles from './ShopItemDetailPage.module.css';

export function ShopItemDetailPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const repositories = useRepositories();
  const today = useLocalDate();
  const { showToast } = useToast();
  const {
    selectedVixAvatarId,
    selectedAvatarFrameId,
    selectedStreakFlameTier,
    updateUiPreferences,
  } = useUiPreferences();

  const shopService = useMemo(() => new ShopService(repositories), [repositories]);
  const [summary, setSummary] = useState<ShopSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const item = useMemo(
    () => SHOP_CATALOG.find((entry) => entry.id === itemId) ?? null,
    [itemId],
  );

  const loadShop = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const next = await shopService.getSummary(user.id, today);
      setSummary(next);
    } finally {
      setLoading(false);
    }
  }, [shopService, today, user]);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  async function handleEquip(targetItem: ShopCatalogItem) {
    if (!user || busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await shopService.equipItem(user.id, targetItem.id, today);
      await updateUiPreferences(res.preferencesPatch);
      setSummary(res.summary);
      notifyNutryCoinsEvaluated(res.summary.availableCoins);
      notifyStreakRefresh();
      triggerHaptic('success');
      showToast({ message: `${targetItem.title} equipado!`, tone: 'success' });
    } catch (err) {
      setError(err instanceof ShopError ? err.message : 'Não foi possível equipar agora.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmPurchase(targetItem: ShopCatalogItem) {
    if (!user || busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await shopService.purchaseItem(user.id, targetItem.id, today);
      await updateUiPreferences(res.preferencesPatch);
      setSummary(res.summary);
      setConfirmOpen(false);
      notifyNutryCoinsEvaluated(res.summary.availableCoins);
      notifyStreakRefresh();
      triggerHaptic('success');
      showToast({
        message:
          targetItem.kind === 'shield_standard' || targetItem.kind === 'shield_reinforced'
            ? `${targetItem.title} adicionado ao estoque!`
            : `${targetItem.title} desbloqueado! Toque em Equipar quando quiser usar.`,
        tone: 'success',
      });
    } catch (err) {
      setConfirmOpen(false);
      setError(err instanceof ShopError ? err.message : 'Não foi possível concluir a compra.');
    } finally {
      setBusy(false);
    }
  }

  if (!item) {
    return (
      <div className="container">
        <div className={styles.wrapper}>
          <div className={styles.topHeaderBar}>
            <button
              type="button"
              className={styles.circleBackBtn}
              aria-label="Voltar para a Lojinha"
              onClick={() => navigate('/loja', { replace: true })}
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <h1 className={styles.notFoundTitle}>Item não encontrado</h1>
          </div>
          <p className={styles.notFoundText}>
            Este item não está disponível no catálogo da Lojinha.
          </p>
          <Link to="/loja" className={styles.backLinkBtn}>
            Voltar para a Lojinha
          </Link>
        </div>
      </div>
    );
  }

  const availableCoins = summary?.availableCoins ?? 0;
  const uiState = resolveShopItemUiState(
    item,
    summary,
    selectedStreakFlameTier,
    selectedVixAvatarId,
    selectedAvatarFrameId,
  );

  const passiveInfoText = (() => {
    if (item.kind === 'flame') {
      if (item.flameTier === 'flame_cosmic') {
        return 'Enquanto equipada, suas refeições concluídas rendem o dobro (2x) de NutryCoins.';
      }
      if (item.flameTier === 'flame_obsidian') {
        return 'Enquanto equipada, suas metas diárias de água, sono, passos e exercícios rendem 2x NutryCoins.';
      }
      if (item.flameTier === 'flame_silver') {
        return 'Enquanto equipada, suas metas diárias de água, sono, passos e exercícios rendem 1,5x NutryCoins.';
      }
      return 'Chama cosmética para personalizar sua sequência diária (sem multiplicador adicional).';
    }
    if (uiState.isShield) {
      return `Proteção automática aplicada quando há dias sem registro (estoque ${uiState.currentStock}/${uiState.stockMax}).`;
    }
    if (item.kind === 'frame') {
      return 'Borda visual que envolve seu VIX no Perfil, Meu VIX e no seu cartão de Amigos.';
    }
    return 'Skin visual para personalizar seu mascote VIX no Painel, Perfil e Meu VIX.';
  })();

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.topHeaderBar}>
          <button
            type="button"
            className={styles.circleBackBtn}
            aria-label="Voltar para a Lojinha"
            onClick={() => navigate('/loja', { replace: true })}
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>

          <div className={styles.coinPill} aria-label="Saldo em NutryCoins">
            <img src={NUTRYCOIN_IMAGE_PATH} alt="" width={18} height={18} aria-hidden="true" />
            <strong>{loading ? '...' : availableCoins.toLocaleString('pt-BR')}</strong>
          </div>
        </header>

        <section
          className={styles.heroStage}
          style={{ '--shop-glow-color': item.glowColor } as CSSProperties}
          aria-label={`Visualização de ${item.title}`}
        >
          <span className={styles.categoryBadge}>{uiState.categoryLabel}</span>
          {item.kind === 'frame' ? (
            <VixAvatarBadge
              avatarId={selectedVixAvatarId}
              frameId={item.frameId}
              size="xl"
              alt={item.title}
            />
          ) : (
            <img src={item.imagePath} alt={item.title} className={styles.heroArt} />
          )}
          <span className={styles.rarityPill}>{item.tag}</span>
        </section>

        <section className={styles.detailsSection}>
          <div className={styles.titleBlock}>
            <h1 className={styles.itemTitle}>{item.title}</h1>
          </div>

          <p className={styles.description}>{item.description}</p>

          <div className={styles.effectCard}>
            <div className={styles.effectHeader}>
              {uiState.isShield ? (
                <Shield size={16} aria-hidden="true" />
              ) : (
                <Sparkles size={16} aria-hidden="true" />
              )}
              <span>{item.kind === 'flame' ? 'Bônus passivo' : 'Efeito do item'}</span>
            </div>
            <p className={styles.effectText}>{passiveInfoText}</p>
          </div>

          {error && (
            <div className={styles.alertError} role="alert">
              {error}
            </div>
          )}
        </section>

        <footer className={styles.footerAction}>
          <div className={styles.footerInner}>
            <button
              type="button"
              disabled={loading || busy || uiState.isEquipped || uiState.isMutedBuy}
              aria-label={
                uiState.isEquipped
                  ? `${item.title} equipado`
                  : uiState.isPurchased
                    ? `Equipar ${item.title}`
                    : uiState.isStockFull
                      ? `${item.title} com estoque máximo`
                      : `Comprar ${item.title} por ${item.costCoins} NutryCoins`
              }
              className={`${styles.primaryActionBtn} ${
                uiState.isEquipped
                  ? styles.actionBtnEquipped
                  : uiState.isPurchased
                    ? styles.actionBtnEquip
                    : uiState.isMutedBuy
                      ? styles.actionBtnMuted
                      : styles.actionBtnBuy
              }`}
              onClick={() => {
                if (uiState.isPurchased) {
                  void handleEquip(item);
                } else {
                  setConfirmOpen(true);
                }
              }}
            >
              {busy ? (
                <span>Processando...</span>
              ) : uiState.isEquipped ? (
                <>
                  <Check size={18} aria-hidden="true" />
                  <span>Equipado</span>
                </>
              ) : uiState.isPurchased ? (
                <span>Equipar</span>
              ) : uiState.isStockFull ? (
                <span>Estoque cheio ({uiState.currentStock}/{uiState.stockMax})</span>
              ) : !uiState.canAfford ? (
                <span>
                  Saldo insuficiente ({item.costCoins.toLocaleString('pt-BR')} NutryCoins)
                </span>
              ) : (
                <>
                  <img src={NUTRYCOIN_IMAGE_PATH} alt="" width={18} height={18} aria-hidden="true" />
                  <span>Comprar por {item.costCoins.toLocaleString('pt-BR')} NutryCoins</span>
                </>
              )}
            </button>
          </div>
        </footer>
      </div>

      {confirmOpen && (
        <ShopPurchaseConfirmModal
          item={item}
          selectedVixAvatarId={selectedVixAvatarId}
          availableCoins={availableCoins}
          busy={busy}
          onConfirm={() => void handleConfirmPurchase(item)}
          onClose={() => setConfirmOpen(false)}
        />
      )}
    </div>
  );
}
