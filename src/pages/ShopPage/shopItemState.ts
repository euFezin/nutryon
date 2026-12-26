import type { ShopSummary } from '@/application/ShopService';
import {
  MAX_REINFORCED_SHIELDS,
  MAX_STREAK_SHIELDS,
  type SelectableStreakFlameTier,
} from '@/domain/types';
import type { ShopCatalogItem } from '@/domain/shop/streakShop';

export interface ShopItemUiState {
  isShield: boolean;
  currentStock: number;
  stockMax: number;
  isStockFull: boolean;
  isPurchased: boolean;
  isEquipped: boolean;
  canAfford: boolean;
  isMutedBuy: boolean;
  categoryLabel: string;
}

const CATEGORY_LABELS: Record<ShopCatalogItem['category'], string> = {
  shields: 'Escudo de Proteção',
  flames: 'Chama de Streak',
  vix: 'Skin do Mascote VIX',
  frames: 'Borda do Avatar',
};

export function resolveShopItemUiState(
  item: ShopCatalogItem,
  summary: ShopSummary | null,
  selectedStreakFlameTier: SelectableStreakFlameTier | null | undefined,
  selectedVixAvatarId: string,
  selectedAvatarFrameId?: string,
): ShopItemUiState {
  const standardCount = summary?.streakShieldCount ?? 0;
  const reinforcedCount = summary?.reinforcedShieldCount ?? 0;
  const availableCoins = summary?.availableCoins ?? 0;
  const purchasedItems = summary?.purchasedShopItems ?? [];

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
    (item.kind === 'vix' && item.vixAvatarId === selectedVixAvatarId) ||
    (item.kind === 'frame' && item.frameId === selectedAvatarFrameId);
  const canAfford = availableCoins >= item.costCoins;
  const isMutedBuy = !isPurchased && (isStockFull || !canAfford);

  return {
    isShield,
    currentStock,
    stockMax,
    isStockFull,
    isPurchased,
    isEquipped,
    canAfford,
    isMutedBuy,
    categoryLabel: CATEGORY_LABELS[item.category],
  };
}
