We are implementing a massive polish, retention, and automation update for "Blitzgram", a Reddit Devvit web game using React and Hono. 

Execute the following updates across the Hono backend (`server/routes/api.ts`), the Devvit server configuration (`server/index.ts`), and the React frontend (`src/client/App.tsx`). 

**CRITICAL RULE:** Maintain the strict "Adventure Time" 2D flat-vector art style for all UI elements (thick dark solid borders, vibrant flat colors, no gradients, no soft drop shadows, chunky fonts). Do not break the existing Global Boss (Fibonacci) or Leaderboard logic.

### 1. RESPONSIVE UI & VIEWPORT CONSTRAINTS (Frontend `App.tsx`)
The UI must strictly stay within the viewport bounds without requiring the user to scroll. 
*   **The 3px Rule:** Apply a strict, unyielding `3px` minimum margin at both the absolute top and absolute bottom of the main application container across ALL screen sizes.
*   **Dynamic Scaling:** Implement CSS flexbox layout with `overflow: hidden`. Use dynamic scaling techniques (e.g., CSS `clamp()`, `vh` units, or container queries) so that if inner elements (like the 4x4 grid or stat boxes) are too large for the screen, they automatically scale down to fit within the viewport while strictly preserving the 3px vertical margins. 

### 2. LIVE BOSS HP ON MAIN MENU (Frontend & Backend)
The community needs to see the Behemoth taking damage before they even start playing.
*   **Implementation:** Extract the Live Boss Health Bar component from the `'GAMEPLAY'` state and place it prominently on the `'MENU'` state as well.
*   **Live Polling:** Ensure the `'MENU'` state utilizes the same 2-second polling `setInterval` fetching from `GET /api/boss/state` so the bar updates in real-time globally.

### 3. AUTOMATED MYSTERY WORDS (Cron Jobs, Redis, & Reddit Posts)
Implement a mystery Daily Magic Word system. Players only know the Theme; the 10 words are hidden.
*   **Cron Job 1 - The Reset & Reveal (00:00 UTC):** Create a scheduled action (`Devvit.addTrigger({ type: 'cron', cron: '0 0 * * *' })`). 
    1. It must read the outgoing `daily_magic_data` from Redis.
    2. It must use `context.reddit.submitPost` to create a Devvit Custom Post (an app post) acting as a visual reveal card. The Custom Post UI must be a square container maintaining the Adventure Time aesthetic. Top center text: "Yesterday's Theme: [Theme]". Below that, display the 10 words in a clean 2-column layout (5 words per side).
    3. Generate the NEW Theme and 10 valid words, saving them to Redis as `daily_magic_data` and resetting the daily user lockouts.
*   **Cron Job 2 - The New Hint (00:01 UTC):** Create a second scheduled action (`cron: '1 0 * * *'`) that runs exactly 1 minute later. It automatically publishes a standard text post to the active subreddit. Title: "🔥 Daily Blitzgram Hint: [Theme]!", Body: "The Behemoth is weak to [Theme] today. Guess and find the 10 hidden Magic Words for a 3x damage multiplier!"
*   **The Lockout (`api.ts`):** Submitting a hidden Magic Word grants a 3x Damage Multiplier. Track usage in Redis (`magic_word_used:YYYY-MM-DD:username` in UTC). A player can only claim this multiplier ONCE per day.

### 4. THE RIGGED SPAWNER & UI (Frontend `App.tsx`)
*   **Frontend Rigged Spawner (Secret Injection):** Before filling the 16 tiles randomly, the 4x4 spawner MUST silently fetch the current `daily_magic_data` (the 10 hidden words). The spawner must randomly select ONE of those 10 words and secretly inject its letters into the 16-character pool. This guarantees at least one Magic Word is mathematically possible to guess per round.
*   **Menu Display (`'MENU'` State):** Add a stylized block displaying ONLY: "TODAY'S THEME: [Theme Name]". Do NOT display the bounty words to the player.
*   **Gameplay Display (`'GAMEPLAY'` State):** Underneath the Behemoth's health bar/text in the World Domain, add a small, stylized text element displaying: "Theme: [Theme Name]".
*   **In-Game Visuals:** When a player successfully guesses and submits one of the hidden Magic Words (and hasn't used their claim), trigger a vibrant, thick-outlined "CRITICAL STRIKE! 3x" floating text animation over the grid, painted in an Adventure Time golden-yellow (`#F3DE2C`).

### 5. ADMIN OVERRIDE TOOL (Devvit Forms & Menu Actions)
The developer needs a secure, admin-only way to manually override the automated daily words directly from the Reddit UI.
*   **The Devvit Form (`server/index.ts`):** Use `Devvit.createForm` to build a form titled "Set Daily Magic Words". It should have two fields:
    1.  A string input for the `Theme`.
    2.  A text area (or comma-separated string input) for the `10 Magic Words`.
*   **The Admin Menu Action:** Use `Devvit.addMenuItem` to bind this form to a post action (e.g., `location: 'post'`). 
    *   **Security:** Restrict this menu item so it is only visible to the subreddit moderators or the specific developer username.
*   **The Submission Logic:** When the form is submitted, parse the 10 words, format them into the correct JSON structure, and overwrite the `daily_magic_data` Redis key immediately. Send a toast notification (`context.ui.showToast`) to the admin confirming the overwrite was successful.

### 6. "SHARE TO THREAD" REDDIT NATIVE INTEGRATION
Leverage Reddit's social mechanics by allowing players to brag automatically.
*   **Frontend (`App.tsx`):** On the `'GAME_OVER'` screen, add a vibrant "Share to Thread" button.
*   **Webview Messaging:** When clicked, the React app must use `window.parent.postMessage` to send a payload to the Devvit backend containing: `"⚔️ u/[Username] just dealt [Damage] DMG to the Behemoth using the word '[LongestWord]'! Total Boss HP remaining: [CurrentHP]."`
*   **Devvit Backend (`server/index.ts`):** Configure the Devvit server `onMessage` handler to listen for this specific share event. Upon receiving it, use the Devvit Reddit API (`context.reddit.submitComment`) to automatically post the string as a comment on the active Devvit post. Send a success message back to the React frontend to change the button text to "Shared!".

### 7. EXECUTION RULES
*   Provide the fully updated `api.ts`, `server/index.ts`, and `App.tsx` files completely ready for production. 
*   Ensure the Redis state securely handles the once-per-day lock.
*   Ensure the webview-to-Devvit message bridge is securely and properly formatted.
*   Do not leave any `// TODO` placeholders. Provide the complete code.