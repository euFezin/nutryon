import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Award, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ShopError, ShopService, type ShopSummary } from '@/application/ShopService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useToast } from '@/components/ui';
import {
  NUTRYCOIN_IMAGE_PATH,
  SHOP_CATALOG,
  SHOP_TABS,
  type ShopCatalogItem,
  type ShopCategoryTab,
} from '@/domain/shop/streakShop';
import { MAX_REINFORCED_SHIELDS, MAX_STREAK_SHIELDS } from '@/domain/types';
import { useLocalDate } from '@/hooks/useLocalDate';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { triggerHaptic } from '@/shared/haptics';
import styles from './ShopPage.module.css';

export function ShopPage() {
  const { user } = useAuth();
  const repositories = useRepositories();
  const today = useLocalDate();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { selectedVixAvatarId, selectedStreakFlameTier, updateUiPreferences } = useUiPreferences();

  const shopService = useMemo(() => new ShopService(repositories), [repositories]);
  const [summary, setSummary] = useState<ShopSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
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

  async function handleCardAction(item: ShopCatalogItem) {
    if (!user || busyItemId) return;
    setError(null);

    const purchasedList = summary?.purchasedShopItems ?? [];
    const isUnlockable = item.kind === 'flame' || item.kind === 'vix';
    const isPurchased = isUnlockable && purchasedList.includes(item.id);
    const isEquipped =
      (item.kind === 'flame' && item.flameTier === selectedStreakFlameTier) ||
      (item.kind === 'vix' && item.vixAvatarId === selectedVixAvatarId);

    if (isPurchased && isEquipped) {
      return;
    }

    setBusyItemId(item.id);
    try {
      if (isPurchased) {
        const res = await shopService.equipItem(user.id, item.id, today);
        await updateUiPreferences(res.preferencesPatch);
        setSummary(res.summary);
        triggerHaptic('success');
        notifyStreakRefresh();
        showToast({ message: `${item.title} equipado!`, tone: 'success' });
      } else {
        const res = await shopService.purchaseItem(user.id, item.id, today);
        await updateUiPreferences(res.preferencesPatch);
        setSummary(res.summary);
        triggerHaptic('success');
        notifyStreakRefresh();
        showToast({
          message:
            item.kind === 'shield_standard' || item.kind === 'shield_reinforced'
              ? `${item.title} adicionado ao estoque!`
              : `${item.title} desbloqueado! Toque em Equipar quando quiser usar.`,
          tone: 'success',
        });
      }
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

  const visibleItems =
    activeTab === 'all'
      ? SHOP_CATALOG
      : SHOP_CATALOG.filter((item) => item.category === activeTab);

  const availableCoins = summary?.availableCoins ?? 0;
  const standardCount = summary?.streakShieldCount ?? 0;
  const reinforcedCount = summary?.reinforcedShieldCount ?? 0;
  const purchasedItems = summary?.purchasedShopItems ?? [];

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <div className={styles.topHeaderBar}>
          <h1 className={styles.pageTitle}>Lojinha</h1>
          <button
            type="button"
            className={styles.circleExitBtn}
            aria-label="Voltar"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={18} aria-hidden="true" />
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
            const isShield = item.kind === 'shield_standard' || item.kind === 'shield_reinforced';
            const currentStock =
              item.kind === 'shield_standard'
                ? standardCount
                : item.kind === 'shield_reinforced'
                  ? reinforcedCount
                  : 0;
            const stockMax =
              item.kind === 'shield_standard'
                ? MAX_STREAK_SHIELDS
                : item.kind === 'shield_reinforced'
                  ? MAX_REINFORCED_SHIELDS
                  : 0;
            const isStockFull = isShield && currentStock >= stockMax;
            const isPurchased = !isShield && purchasedItems.includes(item.id);
            const isEquipped =
              (item.kind === 'flame' && item.flameTier === selectedStreakFlameTier) ||
              (item.kind === 'vix' && item.vixAvatarId === selectedVixAvatarId);
            const canAfford = availableCoins >= item.costCoins;
            const isBusy = busyItemId === item.id;
            const isMutedBuy = !isPurchased && (isStockFull || !canAfford);

            return (
              <article
                key={item.id}
                className={`${styles.showcaseCard} ${isEquipped ? styles.showcaseCardEquipped : ''}`}
              >
                <div
                  className={styles.visualStage}
                  style={{
                    background: `radial-gradient(circle at 50% 48%, ${item.glowColor} 0%, rgba(11, 18, 32, 0.25) 72%)`,
                  }}
                >
                  <img
                    src={item.imagePath}
                    alt={item.title}
                    className={styles.itemArt}
                    loading="lazy"
                  />
                  <span className={styles.itemTag}>{item.tag}</span>
                </div>

                <div className={styles.cardBody}>
                  <h2 className={styles.itemTitle}>{item.title}</h2>
                  <p className={styles.itemMeta}>
                    {isShield ? `Estoque: ${currentStock}/${stockMax}` : item.description}
                  </p>
                </div>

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
                  onClick={() => void handleCardAction(item)}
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
            <span aria-hidden="true">·</span>
            <span>+5 por meta (sono, água, passos e exercícios)</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
