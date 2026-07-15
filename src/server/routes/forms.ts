import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { redis } from '@devvit/web/server';
import { DAILY_MAGIC_KEY } from '../core/magic-words';
import type { MagicWordData } from '../../shared/api';

type MagicWordsFormValues = {
  theme?: string;
  words?: string;
};

export const forms = new Hono();

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN: Magic Words Form Submission
// ═══════════════════════════════════════════════════════════════════════════

forms.post('/magic-words-submit', async (c) => {
  try {
    const { theme, words } = await c.req.json<MagicWordsFormValues>();

    const trimmedTheme = typeof theme === 'string' ? theme.trim().toUpperCase() : '';
    const trimmedWords = typeof words === 'string' ? words.trim() : '';

    if (!trimmedTheme) {
      return c.json<UiResponse>(
        { showToast: 'Error: Theme is required.' },
        400
      );
    }

    // Parse comma-separated words
    const wordList = trimmedWords
      .split(',')
      .map((w) => w.trim().toUpperCase())
      .filter((w) => w.length > 0);

    if (wordList.length !== 10) {
      return c.json<UiResponse>(
        { showToast: `Error: Expected 10 words, got ${wordList.length}. Please provide exactly 10 comma-separated words.` },
        400
      );
    }

    const magicData: MagicWordData = {
      theme: trimmedTheme,
      words: wordList,
    };

    await redis.set(DAILY_MAGIC_KEY, JSON.stringify(magicData));

    return c.json<UiResponse>(
      { showToast: `Magic Words updated! Theme: ${trimmedTheme} | Words: ${wordList.join(', ')}` },
      200
    );
  } catch (error) {
    console.error('Magic words form error:', error);
    return c.json<UiResponse>(
      { showToast: 'Failed to update Magic Words' },
      400
    );
  }
});
