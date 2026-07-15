// Original counter types (kept for compatibility)
export type InitResponse = {
  type: 'init';
  postId: string;
  count: number;
  username: string;
};

export type IncrementResponse = {
  type: 'increment';
  postId: string;
  count: number;
};

export type DecrementResponse = {
  type: 'decrement';
  postId: string;
  count: number;
};

// ─── Blitzgram Game Types ───────────────────────────────────────────────────

export type BossStateResponse = {
  currentHp: number;
  maxHp: number;
  fibIndex: number;
};

export type DamageRequest = {
  username: string;
  damageDealt: number;
  wordsFormed: number;
};

export type DamageResponse = {
  currentHp: number;
  damageApplied: number;
  bossKilled: boolean;
};

export type LeaderboardEntry = {
  member: string;
  score: number;
};

export type LeaderboardResponse = {
  entries: LeaderboardEntry[];
};

export type LeaderboardCategory = 'damage' | 'kills' | 'words';

export type LeaderboardTimeframe = 'weekly' | 'monthly' | 'all_time';

export type PlayerStatsResponse = {
  totalDamage: number;
  totalKills: number;
  totalWords: number;
};

export type WorldStreakResponse = {
  streak: number;
};
