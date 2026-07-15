import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context, redis, reddit } from '@devvit/web/server';
import { createPost } from '../core/post';
import type { MagicWordData } from '../../shared/api';
import {
  DAILY_MAGIC_KEY,
  MAGIC_THEME_INDEX_KEY,
  MAGIC_THEMES,
  getThemeByIndex,
} from '../core/magic-words';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const post = await createPost();
    const input = await c.req.json<OnAppInstallRequest>();

    // Initialize magic words on first install
    const existing = await redis.get(DAILY_MAGIC_KEY);
    if (!existing) {
      const firstTheme = getThemeByIndex(0);
      await redis.set(DAILY_MAGIC_KEY, JSON.stringify(firstTheme));
      await redis.set(MAGIC_THEME_INDEX_KEY, '0');
    }

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Post created in subreddit ${context.subredditName} with id ${post.id} (trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to create post',
      },
      400
    );
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// CRON JOB 1: Daily Reset & Reveal (00:00 UTC)
// ═══════════════════════════════════════════════════════════════════════════

triggers.post('/daily-reset', async (c) => {
  try {
    // 1. Read outgoing magic data (yesterday's words)
    const raw = await redis.get(DAILY_MAGIC_KEY);
    let yesterdayData: MagicWordData | null = null;

    if (raw) {
      yesterdayData = JSON.parse(raw) as MagicWordData;
    }

    // 2. Post the reveal card as a custom post
    if (yesterdayData && context.subredditName) {
      const wordsCol1 = yesterdayData.words.slice(0, 5);
      const wordsCol2 = yesterdayData.words.slice(5, 10);

      const revealBody = [
        `## Yesterday's Theme: ${yesterdayData.theme}`,
        '',
        '| Column 1 | Column 2 |',
        '|---|---|',
        ...wordsCol1.map((w, i) => `| ${w} | ${wordsCol2[i] ?? ''} |`),
        '',
        '---',
        '*These were yesterday\'s Magic Words! New ones are live now.*',
      ].join('\n');

      await reddit.submitPost({
        subredditName: context.subredditName,
        title: `✨ Blitzgram Daily Reveal: ${yesterdayData.theme}`,
        text: revealBody,
      });
    }

    // 3. Generate NEW theme — cycle index
    const rawIndex = await redis.get(MAGIC_THEME_INDEX_KEY);
    const currentIndex = rawIndex ? parseInt(rawIndex, 10) : 0;
    const nextIndex = (currentIndex + 1) % MAGIC_THEMES.length;
    const newTheme = getThemeByIndex(nextIndex);

    await redis.set(DAILY_MAGIC_KEY, JSON.stringify(newTheme));
    await redis.set(MAGIC_THEME_INDEX_KEY, String(nextIndex));

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Daily reset complete. New theme: ${newTheme.theme}`,
      },
      200
    );
  } catch (error) {
    console.error('Daily reset cron error:', error);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Daily reset failed',
      },
      400
    );
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// CRON JOB 2: Daily Hint Post (00:01 UTC)
// ═══════════════════════════════════════════════════════════════════════════

triggers.post('/daily-hint', async (c) => {
  try {
    const raw = await redis.get(DAILY_MAGIC_KEY);
    if (!raw || !context.subredditName) {
      return c.json<TriggerResponse>(
        { status: 'error', message: 'No magic data or subreddit context' },
        400
      );
    }

    const data: MagicWordData = JSON.parse(raw);

    await reddit.submitPost({
      subredditName: context.subredditName,
      title: `🔥 Daily Blitzgram Hint: ${data.theme}!`,
      text: `The Behemoth is weak to **${data.theme}** today. Guess and find the 10 hidden Magic Words for a **3x damage multiplier**!`,
    });

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Daily hint posted for theme: ${data.theme}`,
      },
      200
    );
  } catch (error) {
    console.error('Daily hint cron error:', error);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Daily hint failed',
      },
      400
    );
  }
});
