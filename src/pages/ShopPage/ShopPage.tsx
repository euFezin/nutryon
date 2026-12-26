import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Award, Check, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ShopError, ShopService, type ShopSummary } from '@/application/ShopService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useToast } from '@/components/ui';
import { VixAvatarBadge } from '@/components/Vix/VixAvatarBadge';
import {
  NUTRYCOIN_IMAGE_PATH,
  SHOP_CATALOG,
  SHOP_TABS,
  type ShopCatalogItem,
  type ShopCategoryTab,
} from '@/domain/shop/streakShop';
import { useLocalDate } from '@/hooks/useLocalDate';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { notifyNutryCoinsEvaluated } from '@/hooks/useNutryCoins';
import { triggerHaptic } from '@/shared/haptics';
import { ShopPurchaseConfirmModal } from './ShopPurchaseConfirmModal';
import { resolveShopItemUiState } from './shopItemState';
import styles from './ShopPage.module.css';

export function ShopPage() {
  const { user } = useAuth();
  const repositories = useRepositories();
  const today = useLocalDate();
  const navigate = useNavigate();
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
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [confirmingItem, setConfirmingItem] = useState<ShopCatalogItem | null>(null);
  const [activeTab, setActiveTab] = useState<ShopCategoryTab>('all');
  const [error, setError] = useState<string | null>(null);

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

  async function executeEquip(item: ShopCatalogItem) {
    if (!user || busyItemId) return;
    setError(null);
    setBusyItemId(item.id);
    try {
      const res = await shopService.equipItem(user.id, item.id, today);
      await updateUiPreferences(res.preferencesPatch);
      setSummary(res.summary);
      notifyNutryCoinsEvaluated(res.summary.availableCoins);
      triggerHaptic('success');
      notifyStreakRefresh();
      showToast({ message: `${item.title} equipado!`, tone: 'success' });
    } catch (err) {
      if (err instanceof ShopError) {
        setError(err.message);
      } else {
        setError('Não foi possível concluir a operação agora.');
      }
    } finally {
      setBusyItemId(null);
    }
  }

  async function executePurchase(item: ShopCatalogItem) {
    if (!user || busyItemId) return;
    setError(null);
    setBusyItemId(item.id);
    try {
      const res = await shopService.purchaseItem(user.id, item.id, today);
      await updateUiPreferences(res.preferencesPatch);
      setSummary(res.summary);
      setConfirmingItem(null);
      notifyNutryCoinsEvaluated(res.summary.availableCoins);
      triggerHaptic('success');
      notifyStreakRefresh();
      showToast({
        message:
          item.kind === 'shield_standard' || item.kind === 'shield_reinforced'
            ? `${item.title} adicionado ao estoque!`
            : `${item.title} desbloqueado! Toque em Equipar quando quiser usar.`,
        tone: 'success',
      });
    } catch (err) {
      setConfirmingItem(null);
      if (err instanceof ShopError) {
        setError(err.message);
      } else {
        setError('Não foi possível concluir a operação agora.');
      }
    } finally {
      setBusyItemId(null);
    }
  }

  function handleCardAction(item: ShopCatalogItem) {
    if (!user || busyItemId) return;
    setError(null);

    const uiState = resolveShopItemUiState(
      item,
      summary,
      selectedStreakFlameTier,
      selectedVixAvatarId,
      selectedAvatarFrameId,
    );

    if (uiState.isPurchased && uiState.isEquipped) {
      return;
    }

    if (uiState.isPurchased) {
      void executeEquip(item);
      return;
    }

    setConfirmingItem(item);
  }

  const visibleItems =
    activeTab === 'all'
      ? SHOP_CATALOG
      : SHOP_CATALOG.filter((item) => item.category === activeTab);

  const availableCoins = summary?.availableCoins ?? 0;
  const standardCount = summary?.streakShieldCount ?? 0;
  const reinforcedCount = summary?.reinforcedShieldCount ?? 0;

  function handleExitShop() {
    let target = '/dashboard';
    try {
      const saved = window.sessionStorage.getItem('nutryon_last_non_shop_route');
      if (saved && !saved.startsWith('/loja')) {
        target = saved;
      }
    } catch {
      // fallback para /dashboard
    }
    navigate(target);
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <div className={styles.topHeaderBar}>
          <h1 className={styles.pageTitle}>Lojinha</h1>
          <button
            type="button"
            className={styles.circleExitBtn}
            aria-label="Fechar Lojinha"
            onClick={handleExitShop}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <section className={styles.walletStrip} aria-label="Carteira e escudos">
          <div className={styles.walletLeft}>
            <img
              src={NUTRYCOIN_IMAGE_PATH}
              alt="NutryCoin"
              width={26}
              height={26}
              className={styles.coinImg}
            />
            <div className={styles.coinTextWrap}>
              <strong className={styles.coinBalance}>
                {loading ? '...' : availableCoins.toLocaleString('pt-BR')}
              </strong>
              <span className={styles.coinUnit}>NutryCoins</span>
            </div>
          </div>

          <div className={styles.walletRight} aria-label="Estoque de escudos">
            <span className={styles.shieldStockPill} title="Escudo Padrão (protege 1 dia)">
              <img
                src="/assets/loja/escudo-padrao.png"
                alt=""
                width={16}
                height={16}
                aria-hidden="true"
                className={styles.miniShieldImg}
              />
              <span>Padrão:</span>
              <strong>{standardCount}</strong>
            </span>
            <span className={styles.shieldStockPill} title="Escudo Reforçado (protege até 3 dias)">
              <img
                src="/assets/loja/escudo-reforcado.png"
                alt=""
                width={16}
                height={16}
                aria-hidden="true"
                className={styles.miniShieldImg}
              />
              <span>Reforçado:</span>
              <strong>{reinforcedCount}</strong>
            </span>
          </div>
        </section>

        <div className={styles.tabStrip} role="tablist" aria-label="Categorias da lojinha">
          {SHOP_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`${styles.tabPill} ${active ? styles.tabPillActive : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(tab.id);
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        <section className={styles.showcaseGrid} aria-label="Vitrine da lojinha">
          {visibleItems.map((item) => {
            const {
              isShield,
              currentStock,
              stockMax,
              isStockFull,
              isPurchased,
              isEquipped,
              isMutedBuy,
            } = resolveShopItemUiState(
              item,
              summary,
              selectedStreakFlameTier,
              selectedVixAvatarId,
              selectedAvatarFrameId,
            );
            const isBusy = busyItemId === item.id;

            return (
              <article
                key={item.id}
                className={`${styles.showcaseCard} ${isEquipped ? styles.showcaseCardEquipped : ''}`}
              >
                <Link
                  to={`/loja/${item.id}`}
                  className={styles.cardDetailLink}
                  aria-label={`Ver detalhes de ${item.title}`}
                >
                  <div
                    className={styles.visualStage}
                    style={{ '--shop-glow-color': item.glowColor } as CSSProperties}
                  >
                    {item.kind === 'frame' ? (
                      <VixAvatarBadge
                        avatarId={selectedVixAvatarId}
                        frameId={item.frameId}
                        size="lg"
                        alt={item.title}
                      />
                    ) : (
                      <img
                        src={item.imagePath}
                        alt={item.title}
                        className={styles.itemArt}
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                    <span className={styles.itemTag}>{item.tag}</span>
                  </div>

                  <div className={styles.cardBody}>
                    <h2 className={styles.itemTitle}>{item.title}</h2>
                    <p className={styles.itemMeta}>
                      {isShield ? `Estoque: ${currentStock}/${stockMax}` : item.description}
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  disabled={loading || isBusy || isEquipped || isMutedBuy}
                  aria-label={
                    isEquipped
                      ? `${item.title} equipado`
                      : isPurchased
                        ? `Equipar ${item.title}`
                        : isStockFull
                          ? `${item.title} com estoque máximo`
                          : `Comprar ${item.title} por ${item.costCoins} NutryCoins`
                  }
                  className={`${styles.actionBtn} ${
                    isEquipped
                      ? styles.actionBtnEquipped
                      : isPurchased
                        ? styles.actionBtnEquip
                        : isMutedBuy
                          ? styles.actionBtnMuted
                          : styles.actionBtnBuy
                  }`}
                  onClick={() => handleCardAction(item)}
                >
                  {isBusy ? (
                    <span>Processando...</span>
                  ) : isEquipped ? (
                    <>
                      <Check size={15} aria-hidden="true" />
                      <span>Equipado</span>
                    </>
                  ) : isPurchased ? (
                    <span>Equipar</span>
                  ) : isStockFull ? (
                    <span>Estoque cheio</span>
                  ) : (
                    <>
                      <img
                        src={NUTRYCOIN_IMAGE_PATH}
                        alt=""
                        width={16}
                        height={16}
                        aria-hidden="true"
                        className={styles.btnCoinImg}
                      />
                      <span>{item.costCoins.toLocaleString('pt-BR')}</span>
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </section>

        <footer className={styles.earnFooter} aria-label="Como ganhar NutryCoins">
          <div className={styles.earnHeader}>
            <Award size={15} aria-hidden="true" />
            <span>Como ganhar</span>
          </div>
          <div className={styles.earnRules}>
            <span>+10 por refeição concluída</span>
            <span>+10 por jejum cumprido</span>
            <span>+5 por meta (sono, água, passos e exercícios)</span>
          </div>
        </footer>
      </div>

      {confirmingItem && (
        <ShopPurchaseConfirmModal
          item={confirmingItem}
          selectedVixAvatarId={selectedVixAvatarId}
          availableCoins={availableCoins}
          busy={busyItemId === confirmingItem.id}
          onConfirm={() => void executePurchase(confirmingItem)}
          onClose={() => setConfirmingItem(null)}
        />
      )}
    </div>
  );
}
