import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, reddit, redis } from '@devvit/web/server';
import { createPost } from '../core/post';
import { DAILY_MAGIC_KEY, getThemeByIndex } from '../core/magic-words';
import type { MagicWordData } from '../../shared/api';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create post',
      },
      400
    );
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN: Set Daily Magic Words (shows form)
// ═══════════════════════════════════════════════════════════════════════════

menu.post('/set-magic-words', async (c) => {
  return c.json<UiResponse>({
    showForm: {
      name: 'magicWordsForm',
      action: '/internal/form/magicWordsForm',
      form: {
        title: 'Set Daily Magic Words',
        fields: [
          {
            type: 'string',
            name: 'theme',
            label: 'Theme',
            helpText: 'e.g. FIRE, OCEAN, BATTLE',
          },
          {
            type: 'paragraph',
            name: 'words',
            label: '10 Magic Words (comma-separated)',
            helpText: 'e.g. BURN, HEAT, FLAME, BLAZE, COAL, WARM, GLOW, SPARK, ASH, HOT',
          },
        ],
      },
    } as any,
  });
});


// ═══════════════════════════════════════════════════════════════════════════
// ADMIN: Force Test the Daily Hint Post
// ═══════════════════════════════════════════════════════════════════════════

menu.post('/test-hint', async (c) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json<UiResponse>({
        showToast: 'Subreddit name not found in context.',
      }, 400);
    }

    let data: MagicWordData;
    const raw = await redis.get(DAILY_MAGIC_KEY);
    if (!raw) {
      data = getThemeByIndex(0); // Fallback to first theme
    } else {
      data = JSON.parse(raw);
    }

    // Spawn a standard Reddit Text Post containing the hint
    const post = await reddit.submitPost({
      title: `🔥 Daily Blitzgram Hint: ${data.theme}! (TEST RUN)`,
      subredditName: subredditName,
      text: `The Behemoth is weak to **${data.theme}** today. Guess and find the 10 hidden Magic Words for a **3x damage multiplier**!`,
    });

    // Send a success toast back to your screen and navigate
    return c.json<UiResponse>({
      showToast: `Test Hint Post for ${data.theme} Spawned Successfully!`,
      navigateTo: `https://reddit.com/r/${subredditName}/comments/${post.id}`,
    } as any);
  } catch (error) {
    console.error(`Error spawning test post: ${error}`);
    return c.json<UiResponse>({
      showToast: 'Failed to spawn post. Check your terminal logs.',
    }, 400);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN: Force Reveal Magic Words
// ═══════════════════════════════════════════════════════════════════════════

menu.post('/reveal-words', async (c) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json<UiResponse>({
        showToast: 'Subreddit name not found in context.',
      }, 400);
    }

    let data: MagicWordData;
    const raw = await redis.get(DAILY_MAGIC_KEY);
    if (!raw) {
      data = getThemeByIndex(0);
    } else {
      data = JSON.parse(raw);
    }

    const wordsCol1 = data.words.slice(0, 5);
    const wordsCol2 = data.words.slice(5, 10);

    const revealBody = [
      `## Today's Theme: ${data.theme}`,
      '',
      '| Column 1 | Column 2 |',
      '|---|---|',
      ...wordsCol1.map((w, i) => `| ${w} | ${wordsCol2[i] ?? ''} |`),
      '',
      '---',
      "*These are today's Magic Words!*",
    ].join('\n');

    // Spawn a standard Reddit Text Post containing the reveal
    const post = await reddit.submitPost({
      title: `✨ Blitzgram Daily Reveal: ${data.theme}! (TEST RUN)`,
      subredditName: subredditName,
      text: revealBody,
    });

    // Send a success toast back to your screen and navigate
    return c.json<UiResponse>({
      showToast: `Reveal Post for ${data.theme} Spawned Successfully!`,
      navigateTo: `https://reddit.com/r/${subredditName}/comments/${post.id}`,
    } as any);
  } catch (error) {
    console.error(`Error spawning reveal post: ${error}`);
    return c.json<UiResponse>({
      showToast: 'Failed to spawn reveal post. Check your terminal logs.',
    }, 400);
  }
});