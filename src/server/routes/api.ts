import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DecrementResponse,
  IncrementResponse,
  InitResponse,
  BossStateResponse,
  DamageRequest,
  DamageResponse,
  LeaderboardCategory,
  LeaderboardTimeframe,
  LeaderboardResponse,
  PlayerStatsResponse,
  WorldStreakResponse,
  MagicThemeResponse,
  MagicWordsResponse,
  MagicCheckRequest,
  MagicCheckResponse,
  MagicWordData,
  ShareRequest,
  ShareResponse,
} from '../../shared/api';
import { DAILY_MAGIC_KEY } from '../core/magic-words';

type ErrorResponse = {
  status: 'error';
  message: string;
};

// ─── Constants ──────────────────────────────────────────────────────────────

const BOSS_HP_KEY = 'boss:current_hp';
const BOSS_MAX_HP_KEY = 'boss:max_hp';
const BOSS_FIB_INDEX_KEY = 'boss:fib_index';
const INITIAL_FIB_INDEX = 29;
const INITIAL_FIB_HP = 514_229; // F(29)
const WORLD_STREAK_PLAYER_THRESHOLD = 1;

const VALID_CATEGORIES: LeaderboardCategory[] = ['damage', 'kills', 'words', 'magic_words'];
const VALID_TIMEFRAMES: LeaderboardTimeframe[] = ['weekly', 'monthly', 'all_time'];

// ─── Utility Functions ──────────────────────────────────────────────────────

const fibonacci = (n: number): number => {
  let a = 0;
  let b = 1;
  for (let i = 0; i < n; i++) {
    const next = a + b;
    a = b;
    b = next;
  }
  return a;
};

const getDateKey = (date: Date): string => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getWeekId = (): string => {
  const now = new Date();
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const daysSinceStart = Math.floor(
    (now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000)
  );
  const weekNum = Math.floor(daysSinceStart / 7);
  return `${now.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
};

const getMonthId = (): string => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const getLeaderboardKey = (category: string, timeframe: string): string => {
  if (timeframe === 'all_time') {
    return `leaderboard:${category}:all_time`;
  }
  if (timeframe === 'weekly') {
    return `leaderboard:${category}:weekly:${getWeekId()}`;
  }
  if (timeframe === 'monthly') {
    return `leaderboard:${category}:monthly:${getMonthId()}`;
  }
  return `leaderboard:${category}:all_time`;
};

const initBossIfNeeded = async (): Promise<{
  currentHp: number;
  maxHp: number;
  fibIndex: number;
}> => {
  const rawHp = await redis.get(BOSS_HP_KEY);

  if (rawHp === null || rawHp === undefined) {
    await redis.set(BOSS_HP_KEY, String(INITIAL_FIB_HP));
    await redis.set(BOSS_MAX_HP_KEY, String(INITIAL_FIB_HP));
    await redis.set(BOSS_FIB_INDEX_KEY, String(INITIAL_FIB_INDEX));
    return {
      currentHp: INITIAL_FIB_HP,
      maxHp: INITIAL_FIB_HP,
      fibIndex: INITIAL_FIB_INDEX,
    };
  }

  const rawMaxHp = await redis.get(BOSS_MAX_HP_KEY);
  const rawFibIndex = await redis.get(BOSS_FIB_INDEX_KEY);

  return {
    currentHp: parseInt(rawHp, 10),
    maxHp: rawMaxHp ? parseInt(rawMaxHp, 10) : INITIAL_FIB_HP,
    fibIndex: rawFibIndex ? parseInt(rawFibIndex, 10) : INITIAL_FIB_INDEX,
  };
};

export const api = new Hono();

// ═══════════════════════════════════════════════════════════════════════════
// BOSS ENDPOINTS
// ═══════════════════════════════════════════════════════════════════════════

api.get('/boss/state', async (c) => {
  try {
    const boss = await initBossIfNeeded();

    return c.json<BossStateResponse>({
      currentHp: Math.max(0, boss.currentHp),
      maxHp: boss.maxHp,
      fibIndex: boss.fibIndex,
    });
  } catch (error) {
    console.error('Boss state fetch error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to fetch boss state' },
      500
    );
  }
});

api.post('/boss/damage', async (c) => {
  try {
    const body = await c.req.json<DamageRequest>();
    const { username, damageDealt, wordsFormed } = body;

    if (!username || typeof damageDealt !== 'number' || damageDealt <= 0) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Invalid damage request' },
        400
      );
    }

    const safeWords = typeof wordsFormed === 'number' && wordsFormed > 0 ? wordsFormed : 0;

    // Ensure boss is initialized
    await initBossIfNeeded();

    // Atomically decrement boss HP
    const newHp = await redis.incrBy(BOSS_HP_KEY, -damageDealt);

    // ── Update all 9 leaderboards ──

    const weekId = getWeekId();
    const monthId = getMonthId();

    // Damage leaderboards
    await redis.zIncrBy(`leaderboard:damage:all_time`, username, damageDealt);
    await redis.zIncrBy(`leaderboard:damage:weekly:${weekId}`, username, damageDealt);
    await redis.zIncrBy(`leaderboard:damage:monthly:${monthId}`, username, damageDealt);

    // Words leaderboards
    if (safeWords > 0) {
      await redis.zIncrBy(`leaderboard:words:all_time`, username, safeWords);
      await redis.zIncrBy(`leaderboard:words:weekly:${weekId}`, username, safeWords);
      await redis.zIncrBy(`leaderboard:words:monthly:${monthId}`, username, safeWords);
    }

    // ── World streak: track daily active players ──
    const todayKey = `players:${getDateKey(new Date())}`;
    await redis.zAdd(todayKey, { member: username, score: 0 });

    // ── Boss kill logic ──
    let bossKilled = false;
    if (newHp <= 0) {
      bossKilled = true;

      // Award kill to the player who dealt the final blow
      await redis.zIncrBy(`leaderboard:kills:all_time`, username, 1);
      await redis.zIncrBy(`leaderboard:kills:weekly:${weekId}`, username, 1);
      await redis.zIncrBy(`leaderboard:kills:monthly:${monthId}`, username, 1);

      // Increment fib index and respawn boss
      const rawFibIndex = await redis.get(BOSS_FIB_INDEX_KEY);
      const currentFibIndex = rawFibIndex ? parseInt(rawFibIndex, 10) : INITIAL_FIB_INDEX;
      const nextFibIndex = currentFibIndex + 1;
      const nextHp = fibonacci(nextFibIndex);

      await redis.set(BOSS_FIB_INDEX_KEY, String(nextFibIndex));
      await redis.set(BOSS_MAX_HP_KEY, String(nextHp));
      await redis.set(BOSS_HP_KEY, String(nextHp));
    }

    return c.json<DamageResponse>({
      currentHp: Math.max(0, newHp),
      damageApplied: damageDealt,
      bossKilled,
    });
  } catch (error) {
    console.error('Damage application error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to apply damage' },
      500
    );
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// LEADERBOARD ENDPOINT
// ═══════════════════════════════════════════════════════════════════════════

api.get('/leaderboard', async (c) => {
  try {
    const category = (c.req.query('category') ?? 'damage') as string;
    const timeframe = (c.req.query('timeframe') ?? 'all_time') as string;

    // Validate inputs
    if (!VALID_CATEGORIES.includes(category as LeaderboardCategory)) {
      return c.json<LeaderboardResponse>({ entries: [] });
    }
    if (!VALID_TIMEFRAMES.includes(timeframe as LeaderboardTimeframe)) {
      return c.json<LeaderboardResponse>({ entries: [] });
    }

    const key = getLeaderboardKey(category, timeframe);

    const results = await redis.zRange(key, 0, 9, {
      by: 'rank',
      reverse: true,
    });

    const entries = results.map((entry) => ({
      member: entry.member,
      score: entry.score,
    }));

    return c.json<LeaderboardResponse>({ entries });
  } catch (error) {
    console.error('Leaderboard fetch error:', error);
    return c.json<LeaderboardResponse>({ entries: [] });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// WORLD STREAK ENDPOINT
// ═══════════════════════════════════════════════════════════════════════════

api.get('/world/streak', async (c) => {
  try {
    let streak = 0;
    const today = new Date();

    // Check backwards from yesterday (today is still in progress)
    for (let i = 1; i <= 365; i++) {
      const checkDate = new Date(today);
      checkDate.setUTCDate(checkDate.getUTCDate() - i);
      const dayKey = `players:${getDateKey(checkDate)}`;

      const count = await redis.zCard(dayKey);
      if (count >= WORLD_STREAK_PLAYER_THRESHOLD) {
        streak++;
      } else {
        break;
      }
    }

    // Also check if today already qualifies
    const todayKey = `players:${getDateKey(today)}`;
    const todayCount = await redis.zCard(todayKey);
    if (todayCount >= WORLD_STREAK_PLAYER_THRESHOLD) {
      streak++;
    }

    return c.json<WorldStreakResponse>({ streak });
  } catch (error) {
    console.error('World streak fetch error:', error);
    return c.json<WorldStreakResponse>({ streak: 0 });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// PLAYER STATS ENDPOINT
// ═══════════════════════════════════════════════════════════════════════════

api.get('/player/stats', async (c) => {
  try {
    const username = c.req.query('username');
    if (!username) {
      return c.json<PlayerStatsResponse>({
        totalDamage: 0,
        totalKills: 0,
        totalWords: 0,
      });
    }

    const [damageScore, killsScore, wordsScore] = await Promise.all([
      redis.zScore(`leaderboard:damage:all_time`, username),
      redis.zScore(`leaderboard:kills:all_time`, username),
      redis.zScore(`leaderboard:words:all_time`, username),
    ]);

    return c.json<PlayerStatsResponse>({
      totalDamage: damageScore ?? 0,
      totalKills: killsScore ?? 0,
      totalWords: wordsScore ?? 0,
    });
  } catch (error) {
    console.error('Player stats fetch error:', error);
    return c.json<PlayerStatsResponse>({
      totalDamage: 0,
      totalKills: 0,
      totalWords: 0,
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// MAGIC WORDS ENDPOINTS
// ═══════════════════════════════════════════════════════════════════════════

api.get('/magic/theme', async (c) => {
  try {
    const raw = await redis.get(DAILY_MAGIC_KEY);
    if (!raw) {
      return c.json<MagicThemeResponse>({ theme: '' });
    }
    const data: MagicWordData = JSON.parse(raw);
    return c.json<MagicThemeResponse>({ theme: data.theme });
  } catch (error) {
    console.error('Magic theme fetch error:', error);
    return c.json<MagicThemeResponse>({ theme: '' });
  }
});

api.get('/magic/words', async (c) => {
  try {
    const raw = await redis.get(DAILY_MAGIC_KEY);
    if (!raw) {
      return c.json<MagicWordsResponse>({ theme: '', words: [] });
    }
    const data: MagicWordData = JSON.parse(raw);
    console.log(`\n✨ [PLAYTEST UPDATE] Today's Magic Words (${data.theme}): ${data.words.join(', ')}\n`);
    return c.json<MagicWordsResponse>({ theme: data.theme, words: data.words });
  } catch (error) {
    console.error('Magic words fetch error:', error);
    return c.json<MagicWordsResponse>({ theme: '', words: [] });
  }
});

api.post('/magic/check', async (c) => {
  try {
    const body = await c.req.json<MagicCheckRequest>();
    const { username, word } = body;

    if (!username || !word) {
      return c.json<MagicCheckResponse>({ isMagicWord: false, alreadyClaimed: false, multiplier: 1 });
    }

    const raw = await redis.get(DAILY_MAGIC_KEY);
    if (!raw) {
      return c.json<MagicCheckResponse>({ isMagicWord: false, alreadyClaimed: false, multiplier: 1 });
    }

    const data: MagicWordData = JSON.parse(raw);
    const upperWord = word.toUpperCase();
    const isMagicWord = data.words.some((w) => w.toUpperCase() === upperWord);

    if (!isMagicWord) {
      return c.json<MagicCheckResponse>({ isMagicWord: false, alreadyClaimed: false, multiplier: 1 });
    }

    // Check once-per-word lockout
    const todayKey = getDateKey(new Date());
    const claimedSetKey = `user:${username}:claimed_magic_words:${todayKey}`;
    
    // Check if the specific word is already claimed
    const alreadyUsed = await redis.zScore(claimedSetKey, upperWord);

    if (alreadyUsed !== undefined) {
      return c.json<MagicCheckResponse>({ isMagicWord: true, alreadyClaimed: true, multiplier: 1 });
    }

    // Claim the multiplier
    await redis.zAdd(claimedSetKey, { member: upperWord, score: 1 });
    // Set expiry to 48 hours so keys auto-cleanup
    await redis.expire(claimedSetKey, 172800);

    // Increment magic words leaderboards
    const weekId = getWeekId();
    const monthId = getMonthId();
    await redis.zIncrBy(`leaderboard:magic_words:all_time`, username, 1);
    await redis.zIncrBy(`leaderboard:magic_words:weekly:${weekId}`, username, 1);
    await redis.zIncrBy(`leaderboard:magic_words:monthly:${monthId}`, username, 1);

    return c.json<MagicCheckResponse>({ isMagicWord: true, alreadyClaimed: false, multiplier: 3 });
  } catch (error) {
    console.error('Magic check error:', error);
    return c.json<MagicCheckResponse>({ isMagicWord: false, alreadyClaimed: false, multiplier: 1 });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// SHARE TO THREAD ENDPOINT
// ═══════════════════════════════════════════════════════════════════════════

api.post('/share', async (c) => {
  try {
    const body = await c.req.json<ShareRequest>();
    const { username, damage, longestWord } = body;

    if (!username || typeof damage !== 'number') {
      return c.json<ShareResponse>({ success: false, message: 'Invalid share request' }, 400);
    }

    const { postId } = context;
    if (!postId) {
      return c.json<ShareResponse>({ success: false, message: 'No post context' }, 400);
    }

    // Get current boss HP for the share message
    const boss = await initBossIfNeeded();
    const currentHp = Math.max(0, boss.currentHp);

    const shareText = `⚔️ u/${username} just dealt ${damage.toLocaleString()} DMG to the Behemoth using the word '${longestWord || 'N/A'}'! Total Boss HP remaining: ${currentHp.toLocaleString()}.`;

    await reddit.submitComment({
      id: postId as `t3_${string}`,
      text: shareText,
    });

    return c.json<ShareResponse>({ success: true, message: 'Shared!' });
  } catch (error) {
    console.error('Share error:', error);
    return c.json<ShareResponse>({ success: false, message: 'Failed to share' }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// ORIGINAL COUNTER ENDPOINTS (preserved)
// ═══════════════════════════════════════════════════════════════════════════

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    let errorMessage = 'Unknown error during initialization';
    if (error instanceof Error) {
      errorMessage = `Initialization failed: ${error.message}`;
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage },
      400
    );
  }
});

api.post('/increment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({
    count,
    postId,
    type: 'increment',
  });
});

api.post('/decrement', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({
    count,
    postId,
    type: 'decrement',
  });
});
