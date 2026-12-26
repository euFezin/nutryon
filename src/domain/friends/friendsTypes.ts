import type { MedalEmblemKey, MedalTier } from '@/domain/medals/medalsCatalog';
import type { FriendsDisplayMode, SelectableStreakFlameTier } from '@/domain/types';

export interface FriendPinnedMedal {
  medalId: string;
  title: string;
  emblemKey: MedalEmblemKey;
  tier: Exclude<MedalTier, 'locked'>;
}

export interface FriendDailyGoalsSnapshot {
  calories: {
    visible: boolean;
    consumed: number;
    target: number;
  };
  water: {
    visible: boolean;
    consumedMl: number;
    targetMl: number;
  };
  exercises: {
    visible: boolean;
    minutesToday: number;
    weekDaysDone: number;
    weekDaysGoal: number;
  };
  steps: {
    visible: boolean;
    current: number;
    target: number;
  };
}

/**
 * Contrato de snapshot diário pronto para sincronização futura via Supabase.
 * Mantém apenas totais agregados do dia + identidade VIX (sem foto pessoal nem cardápio detalhado).
 */
export interface FriendDailySnapshot {
  id: string;
  displayName: string;
  handle: string;
  friendCode: string;
  vixAvatarId: string;
  avatarFrameId: string;
  streakDays: number;
  flameTier?: SelectableStreakFlameTier | null;
  pinnedMedals: FriendPinnedMedal[];
  displayMode: FriendsDisplayMode;
  updatedLabel: string;
  goals: FriendDailyGoalsSnapshot;
}

export interface FriendsRepository {
  listFriends(userId: string): Promise<FriendDailySnapshot[]>;
  sendCheer(userId: string, friendId: string): Promise<void>;
}
