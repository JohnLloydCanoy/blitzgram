We need to drastically upgrade the backend architecture and frontend UI for the Reddit Devvit game "Blitzgram". Ensure all features strictly adhere to the "Adventure Time" design aesthetic: flat vibrant colors, thick dark solid borders, absolutely no gradients, no default shadows, and chunky fonts.

Execute these comprehensive additions across the Hono backend (`server/routes/api.ts`) and React frontend (`src/client/App.tsx`).

### 1. BACKEND ARCHITECTURE & REDIS LOGIC (`server/routes/api.ts`)

**A. Global Boss & Fibonacci HP Logic**
The boss is a single, global entity shared across the entire server. 
*   **Fibonacci Scaling:** The starting boss HP must be exactly 514,229, which corresponds to the 29th Fibonacci number (F29). 
*   **Redis State:** Track `boss:current_hp`, `boss:max_hp`, and `boss:fib_index` (starts at 29).
*   **The Kill Logic:** When a POST request to `/api/boss/damage` reduces `boss:current_hp` to 0 or below:
    1.  The user who dealt the final blow receives +1 to their "Best Kills" stat.
    2.  The `boss:fib_index` increments by 1.
    3.  Calculate the next Fibonacci number dynamically to set the new `boss:max_hp` and fully heal `boss:current_hp` for the next global boss iteration.

**B. Advanced Time-Based Leaderboards**
The Leaderboard must now track 3 Categories across 3 Timeframes (9 total leaderboards).
*   **Categories:** `damage`, `kills`, `words`.
*   **Timeframes:** `weekly`, `monthly`, `all_time`.
*   **Redis Key Strategy:** Update the `POST /api/boss/damage` route to accept `username`, `damageDealt`, and `wordsFormed`. Save scores using time-bucketed Redis Sorted Set keys (e.g., `leaderboard:damage:all_time`, `leaderboard:words:weekly:{week_id}`). 
*   **GET /api/leaderboard Route:** Must accept query parameters (`?category=...&timeframe=...`) to dynamically fetch the correct Top 10 list using `redis.zRangeWithScores`.

**C. World Streak Tracker**
*   **POST update:** In `/api/boss/damage`, add the player's username to a Redis Set representing today's date (e.g., `sAdd('players:YYYY-MM-DD', username)`). 
*   **GET /api/world/streak:** Evaluate the Redis sets for the last few days. If the set size (`sCard`) reached >= 50 unique players for consecutive days, calculate and return the current streak number.

**D. Personal Player Stats**
*   **GET /api/player/stats:** Accept a `?username=...` query. Pull the specific user's lifetime total damage, total kills, and total words formed from the Redis tracking data.

### 2. FRONTEND UI COMPONENTS (`src/client/App.tsx`)

**A. Main Menu Updates ('MENU' State)**
*   **Player Summary:** When the Menu loads, fetch the user's personal stats. Under the main logo, create a chunky, stylized stat block with 3 columns: [⚔️ Damage: X] | [💀 Kills: X] | [📝 Words: X].
*   **World Streak Icon:** Display a stylized "Fire" icon prominently on the Menu. 
    *   Inside the center of the fire icon, display the current World Streak number (fetched from `/api/world/streak`).
    *   If the streak is 0 or inactive, render the fire in a grayed-out/dull color. If active (streak > 0), render it in a vibrant bright orange/yellow.

**B. Live Boss Health Bar ('GAMEPLAY' State)**
*   **UI:** Add a massive, thick-bordered Health Bar component at the top of the Gameplay screen, right under the Behemoth's name. Use a bright red/green fill against a dark background.
*   **Live Polling:** Implement a `useEffect` with a `setInterval` that polls `GET /api/boss/state` every 2 seconds. 
*   **Smooth Update:** Calculate the width percentage `(current_hp / max_hp) * 100` and apply it to the Health Bar fill width using an inline CSS style with `transition: width 0.5s ease-out` so the bar chunks down smoothly.

**C. Tabbed Leaderboard ('LEADERBOARD' State)**
*   **Toggles/Tabs:** Add two rows of chunky toggle buttons at the top of the leaderboard screen.
    *   Row 1: [ Best Damage ] | [ Best Kills ] | [ Most Words ]
    *   Row 2: [ This Week ] | [ This Month ] | [ All Time ]
*   **State Management:** Create React state variables for `selectedCategory` and `selectedTimeframe`. Whenever these change, trigger a `fetch()` to load the specific data.
*   **Display:** Map the fetched data into a clean list (Rank, Username, Score) with thick borders and vibrant alternating background colors for the rows.

### 3. EXECUTION RULES
*   Ensure all new API routes correctly and securely interact with `context.env.redis`.
*   Update `App.tsx` to pass `wordsFormed` in the endgame `fetch()` call.
*   Keep the React component structured cleanly—break the Health Bar and Streak Icon into their own functional components within the file for readability.
*   Provide the fully updated `api.ts` and `App.tsx` files completely ready for production. Do not use placeholders.