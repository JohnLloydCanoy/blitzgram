# Blitzgram polish.MD — Implementation Plan

## Summary

The `polish.MD` spec requests 6 major features across frontend CSS, frontend React, backend API, scheduled jobs, forms, and Reddit integration. After thorough research of the Devvit Web SDK, here's the full plan.

---

## Open Questions

> [!IMPORTANT]
> **Section 3 (Cron Jobs) — Word Generation:** The spec says to "Generate the NEW Theme and 10 valid words" automatically at 00:00 UTC. Since this runs server-side with no AI/LLM access, I'll implement a **curated word pool** approach: a hardcoded list of ~20 themes each with 10 pre-validated words from the dictionary. The cron job cycles through them. The admin override (Section 5) lets you set custom words anytime. Is this acceptable?

> [!WARNING]
> **Section 6 (Share to Thread):** The spec references `window.parent.postMessage` and `onMessage` which are **old Devvit blocks API patterns**. Per `AGENTS.md` rules, this project uses **Devvit Web only** — no `@devvit/public-api`. The correct approach is a standard `POST /api/share` endpoint that the frontend calls via `fetch()`, which uses `reddit.submitComment()` server-side. The button text changes to "Shared!" on success.

---

## Proposed Changes

### Shared Types

#### [MODIFY] [api.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/shared/api.ts)
Add new types:
- `MagicWordData` — `{ theme: string; words: string[] }`
- `MagicWordResponse` — `{ theme: string; words: string[] }` (for internal/admin endpoints only words are returned; frontend only gets theme)
- `MagicThemeResponse` — `{ theme: string }` (public endpoint for frontend)
- `MagicWordCheckResponse` — `{ isMagicWord: boolean; alreadyClaimed: boolean; multiplier: number }`
- `ShareRequest` / `ShareResponse` types

---

### Backend: API Routes

#### [MODIFY] [api.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/api.ts)

**New endpoints:**

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/magic/theme` | GET | Returns today's theme only (no words) for public display |
| `/api/magic/words` | GET | Returns today's theme + words (internal use by spawner for secret injection) |
| `/api/magic/check` | POST | Checks if a word is a magic word + applies 3x multiplier. Body: `{ username, word }`. Handles once-per-day lockout via `magic_word_used:YYYY-MM-DD:username` |
| `/api/share` | POST | Submits a comment on the current post. Body: `{ username, damage, longestWord }`. Uses `reddit.submitComment()` |

**Magic word check logic:**
1. Fetch `daily_magic_data` from Redis
2. Check if the submitted word is in the magic words list
3. Check lockout key `magic_word_used:YYYY-MM-DD:username`
4. If valid + not locked: set lockout key, return `{ isMagicWord: true, alreadyClaimed: false, multiplier: 3 }`
5. If already claimed: return `{ isMagicWord: true, alreadyClaimed: true, multiplier: 1 }`

**Existing `/api/boss/damage` change:**
- Accept optional `magicMultiplier` field. If provided and > 1, multiply the `damageDealt` before applying.

---

### Backend: Scheduled Jobs (Cron)

#### [MODIFY] [triggers.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/triggers.ts)

Add two new cron job handlers:

**`/internal/cron/daily-reset` (00:00 UTC):**
1. Read current `daily_magic_data` from Redis
2. Create a custom post revealing yesterday's words (using `reddit.submitCustomPost()` with a `postData` payload containing the theme + words, rendered by the `default` entrypoint)
3. Pick next theme from the curated pool, save new `daily_magic_data` to Redis
4. Clear all `magic_word_used:*` lockout keys for the previous day

**`/internal/cron/daily-hint` (00:01 UTC):**
1. Read current `daily_magic_data` from Redis
2. Submit a text post via `reddit.submitPost()` with title and body containing the theme hint

#### [NEW] [magic-words.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/core/magic-words.ts)
Curated pool of ~20 themes with 10 valid words each, cross-validated against the dictionary. Helper function to cycle through themes.

---

### Backend: Admin Override

#### [MODIFY] [menu.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/menu.ts)

Add a new menu endpoint `/internal/menu/set-magic-words` that:
1. Returns a `UiResponse` with `showForm` containing Theme (string) and Words (paragraph/comma-separated) fields
2. Restricted to moderators via `forUserType: "moderator"` in devvit.json

#### [MODIFY] [forms.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/forms.ts)

Add form submission handler `/internal/form/magic-words-submit`:
1. Parse the 10 comma-separated words, uppercase them, validate against dictionary
2. Overwrite `daily_magic_data` Redis key
3. Return `showToast: "Magic Words updated successfully!"`

---

### Configuration

#### [MODIFY] [devvit.json](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/devvit.json)

```diff
+ "scheduler": {
+   "dailyReset": {
+     "cron": "0 0 * * *",
+     "endpoint": "/internal/cron/daily-reset"
+   },
+   "dailyHint": {
+     "cron": "1 0 * * *",
+     "endpoint": "/internal/cron/daily-hint"
+   }
+ },
  "menu": {
    "items": [
      ...existing items...,
+     {
+       "label": "Set Daily Magic Words",
+       "description": "Override today's magic words",
+       "location": "post",
+       "forUserType": "moderator",
+       "endpoint": "/internal/menu/set-magic-words"
+     }
    ]
  },
  "forms": {
    ...existing forms...,
+   "magicWordsForm": "/internal/form/magic-words-submit"
  }
```

---

### Frontend: CSS

#### [MODIFY] [index.css](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/client/index.css)

**Section 1 — Viewport Constraints:**
- `.game-container`: Change padding to `3px` top/bottom, `overflow: hidden`
- `.content-layer`: Add `overflow: hidden`, `min-height: 0` for flex shrinking
- `.tile-grid`: Use `clamp()` and `max-height: min(50vh, 340px)` to auto-scale down
- `.gameplay-screen`: Add `overflow: hidden`, `min-height: 0` on flex children
- All screen containers: `overflow: hidden` to prevent scrolling

**New styles:**
- `.magic-theme-block` — Chunky AT-styled block for "TODAY'S THEME: ..."
- `.magic-theme-gameplay` — Small theme text under health bar
- `.critical-strike-popup` — Golden-yellow floating "CRITICAL STRIKE! 3x" animation
- `.btn-share` — Vibrant share button for game over screen

---

### Frontend: React Components

#### [MODIFY] [game.tsx](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/client/game.tsx)

**Section 2 — Live Boss HP on Menu:**
- Add `<BossHealthBar />` to `MenuScreen` under subtitle (it already has 2s polling built in)

**Section 4 — Rigged Spawner:**
- Modify `generateBoard()` to become async `generateBoard(magicWords: string[])`:
  - Pick a random magic word from the 10
  - Inject its letters into the 16-tile pool
  - Fill remaining tiles with the existing weighted random logic
  - Guarantee vowel minimum is still met
- `GameplayScreen` fetches `/api/magic/words` on mount and passes to board generation

**Section 4 — Menu Theme Display:**
- `MenuScreen` fetches `/api/magic/theme` on mount
- Renders `"TODAY'S THEME: [Theme]"` in a chunky styled block

**Section 4 — Gameplay Theme Display:**
- Under `BossHealthBar`, render small `"Theme: [Theme]"` text

**Section 4 — Critical Strike Animation:**
- On word submit, call `POST /api/magic/check` to see if it's a magic word
- If `isMagicWord && !alreadyClaimed`: multiply damage by 3, show "CRITICAL STRIKE! 3x" popup
- Track via `magicClaimed` state to prevent re-checking

**Section 6 — Share to Thread:**
- `GameOverScreen` gets a new "Share to Thread" button
- On click: `POST /api/share` with `{ username, damage, longestWord }`
- Button text changes to "Shared!" on success, disabled to prevent double-posting

---

## Files Summary

| File | Action | What Changes |
|---|---|---|
| [api.ts (shared)](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/shared/api.ts) | MODIFY | Add magic word + share types |
| [api.ts (server)](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/api.ts) | MODIFY | Add `/magic/*` and `/share` endpoints |
| [triggers.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/triggers.ts) | MODIFY | Add cron job handlers |
| [menu.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/menu.ts) | MODIFY | Add admin magic words menu action |
| [forms.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/routes/forms.ts) | MODIFY | Add magic words form handler |
| [magic-words.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/core/magic-words.ts) | NEW | Curated theme pool + helpers |
| [index.ts](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/server/index.ts) | MODIFY | Register cron routes |
| [devvit.json](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/devvit.json) | MODIFY | Add scheduler, menu item, form |
| [game.tsx](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/client/game.tsx) | MODIFY | All frontend features |
| [index.css](file:///c:/Users/Nitro/Desktop/Projects/Games/blitzgram/src/client/index.css) | MODIFY | Viewport constraints + new component styles |

---

## Verification Plan

### Automated Tests
- `npm run type-check`
- `npm run lint`

### Manual Verification
- Verify menu shows live boss HP bar, theme block, and player stats without scrolling
- Verify gameplay screen shows health bar + theme text
- Verify rigged spawner injects magic word letters
- Verify critical strike popup appears on magic word submission
- Verify share button on game over screen works
- Verify admin form is accessible to moderators only
- Verify all UI maintains Adventure Time aesthetic (flat colors, thick borders, no gradients)
