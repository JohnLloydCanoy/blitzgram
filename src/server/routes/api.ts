import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DecrementResponse,
  IncrementResponse,
  InitResponse,
  BossStateResponse,
  DamageRequest,
  DamageResponse,
  LeaderboardResponse,
} from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

const BOSS_HP_KEY = 'boss:hp';
const BOSS_MAX_HP = 500_000;
const LEADERBOARD_KEY = 'leaderboard:damage';

export const api = new Hono();

// ─── Blitzgram Boss Endpoints ───────────────────────────────────────────────

api.get('/boss/state', async (c) => {
  try {
    const rawHp = await redis.get(BOSS_HP_KEY);
    const currentHp = rawHp ? parseInt(rawHp, 10) : BOSS_MAX_HP;

    return c.json<BossStateResponse>({
      currentHp: Math.max(0, currentHp),
      maxHp: BOSS_MAX_HP,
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
    const { username, damageDealt } = body;

    if (!username || typeof damageDealt !== 'number' || damageDealt <= 0) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Invalid damage request' },
        400
      );
    }

    // Initialize boss HP if not set
    const existingHp = await redis.get(BOSS_HP_KEY);
    if (existingHp === null || existingHp === undefined) {
      await redis.set(BOSS_HP_KEY, String(BOSS_MAX_HP));
    }

    // Atomically decrement boss HP
    const clampedDamage = Math.min(damageDealt, BOSS_MAX_HP);
    const newHp = await redis.incrBy(BOSS_HP_KEY, -clampedDamage);

    // Update leaderboard: increment user's total score
    await redis.zIncrBy(LEADERBOARD_KEY, username, clampedDamage);

    return c.json<DamageResponse>({
      currentHp: Math.max(0, newHp),
      damageApplied: clampedDamage,
    });
  } catch (error) {
    console.error('Damage application error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to apply damage' },
      500
    );
  }
});

api.get('/leaderboard', async (c) => {
  try {
    const results = await redis.zRange(LEADERBOARD_KEY, 0, 9, {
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

// ─── Original Counter Endpoints (preserved) ─────────────────────────────────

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
