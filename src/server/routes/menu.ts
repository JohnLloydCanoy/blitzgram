import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';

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
