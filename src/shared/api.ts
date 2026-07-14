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

// Blitzgram game types
export type BossStateResponse = {
  currentHp: number;
  maxHp: number;
};

export type DamageRequest = {
  username: string;
  damageDealt: number;
};

export type DamageResponse = {
  currentHp: number;
  damageApplied: number;
};

export type LeaderboardEntry = {
  member: string;
  score: number;
};

export type LeaderboardResponse = {
  entries: LeaderboardEntry[];
};
