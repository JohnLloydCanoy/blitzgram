You are an expert full-stack engineer building a high-performance web game for the Reddit Devvit platform called **"Blitzgram"**. 

The game is a fast-paced MMO-style community raid where players have 15 seconds to spell words on a 4x4 grid to deal damage to a global boss called the "Banawe Behemoth" (500,000 HP). The entire state is synchronized globally via Devvit Redis. The project uses React for a highly responsive frontend, Hono for the API routing, and Devvit Redis for serverless data persistence. Today's date is July 14, 2026, and the project must be fully complete and production-ready for a hackathon deadline in 48 hours.

Implement the application structure completely using the following layout and strict guidelines.

---

### 📂 SYSTEM DIRECTORY ARCHITECTURE

Provide the complete code implementation for these 4 core files:
1. `src/shared/dictionary.ts` — The offline word verification set.
2. `server/routes/api.ts` — The Hono routing layer managing global boss HP and Redis Sorted Sets for the leaderboard.
3. `server/index.ts` — The main Devvit server configuration attaching the Hono app.
4. `src/client/App.tsx` — The complete React single-page game engine managing state, UI screens, grid layout, custom responsive styling, animations, and timer cycles.

---

### 🛠️ FILE SPECIFICATIONS & CODE IMPLEMENTATIONS

#### 1. WORD DICTIONARY (`src/shared/dictionary.ts`)
Create a lightweight array containing a minimum of 200 common 3-to-8 letter English words (including words like "cat", "trap", "rate", "east", "stare", "steam", "pears", "coast"). Export a compiled JavaScript `Set` for zero-latency, O(1) checks: `export const validWords = new Set(wordList);`.

#### 2. HONO API ROUTING (`server/routes/api.ts`)
Write a modular Hono app that handles the following state operations via `context.env.redis`. Ensure clean architecture by keeping route handlers simple and focusing on the core logic:
*   `GET /api/boss/state`: Returns current global boss HP (key: `boss:hp`, defaults to 500,000 if null) and maximum HP.
*   `POST /api/boss/damage`: Receives `username` and `damageDealt` from the body. Atomically decrements `boss:hp` using `redis.decrBy`. Simultaneously increments the user's total score in the global leaderboard using `redis.zIncrBy` (key: `leaderboard:damage`). Returns updated global boss HP.
*   `GET /api/leaderboard`: Fetches the top 10 players sorted by damage using `redis.zRangeWithScores` in descending order.

#### 3. DEVVIT SERVER CONFIGURATION (`server/index.ts`)
Configure the foundational Devvit setup. Attach the Hono API routing using standard middleware hooks. Ensure `Devvit.configure({ redis: true })` is active so the Redis plugin explicitly passes context down to the Hono instance.

#### 4. THE COMPLETE REACT ENGINE (`src/client/App.tsx`)
Build the unified frontend layout prioritizing maintainability, scalability, and best practices (e.g., separating state logic from rendering, clear component boundaries). It must transition smoothly across 4 distinct states: `'MENU'`, `'GAMEPLAY'`, `'GAME_OVER'`, and `'LEADERBOARD'`.

Implement these essential frontend engine features:
*   **The Main Menu:** The `'MENU'` state must have exactly two prominent buttons: "Enter World Domain" (starts the game) and "Leaderboard" (transitions to the standings screen). Do not include any other menu options.
*   **The 4x4 Board Spawner:** Write a letter generation system that assigns characters to a 4x4 matrix (16 tiles total). It must pull from a weighted distribution ensuring at least 5 vowels (A, E, I, O, U) are present so the 16-tile layout always has massive word potential. Use CSS Grid `grid-template-columns: repeat(4, 1fr)` for the layout.
*   **Tile Mechanics & State:** Use state hooks to track `selectedIndexes` (an ordered array mapping user path selections) and a `currentWord` preview text block string. Prevent players from double-clicking the exact same tile index in a single sequence. Provide a clear "Clear" or "Undo" button to drop selections.
*   **Validation & Damage Math:** When the player submits a word, check it instantly via `validWords.has(word)`. 
    *   *If valid:* Calculate damage exponentially based on text length (e.g., 3 letters = 50, 4 letters = 150, 5 letters = 400, 6 letters = 1000, 7+ letters = 2500). Trigger a temporary CSS glow animation on the UI.
    *   *If invalid:* Clear selected letters and apply a red CSS shake distortion animation.
*   **The 15-Second Blitz Cycle:** When the game starts, execute a 15-second visual count-down loop using a `setInterval` hook. When the countdown reads zero, lock all input grids immediately, push the total accumulated damage to the Hono server endpoint via a secure `fetch()` request, and transition immediately to `'GAME_OVER'`.
*   **Visual Layout & Adventure Time Styling Rules:** The UI styling must handle different screens responsively, scaling perfectly on both narrow vertical mobile screens and wide desktop displays without squishing. 
    *   **Theme:** Integrate a styling system heavily inspired by the "Adventure Time" cartoon series. 
    *   **Color Palette:** Use colors typical of the show, such as vibrant sky blues (e.g., #2EB5FF), golden yellows (e.g., #F3DE2C), bright grass greens (e.g., #7CB518), and striking accents.
    *   **Strict UI Rules:** You must strictly use flat, solid colors with thick, solid dark outlines (like `#000000` or `#101820`) on all elements (buttons, grids, text borders) to mimic 2D flat vector art.
    *   **Prohibitions:** Absolutely NO generic UI gradients, NO default soft drop shadows, NO generic badges, and NO standard Bootstrap-looking components.

---

### 🚀 GENERATION OUTPUT RULES
*   Do not write placeholders, hypothetical code comments, or skip sections with `// TODO`. 
*   Provide the full, complete production-ready source code for all four files so I can directly drop them into my project and run `npm run dev` instantly.
*   The code MUST follow clean architecture principles, emphasizing separation of concerns and reusability to ensure the project remains scalable and maintainable.