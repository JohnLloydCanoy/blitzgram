The current layout in `App.tsx` is breaking viewport constraints. On shorter screens (like the desktop Devvit webview), the top logo and the bottom buttons are being pushed off-screen and cropped.

Please update the CSS/styling for the main wrapper and the `MENU` state to enforce strict responsive scaling:

### 1. The Main Container Setup
*   Ensure the absolute outermost container is set to `height: 100vh` (or `100%`), `width: 100%`, `overflow: hidden`, and `box-sizing: border-box`.
*   Apply your required `padding: 3px 0` to enforce the top/bottom margin rule.
*   Make it a Flexbox container: `display: flex`, `flex-direction: column`, `justify-content: space-between` (or `center` with a dynamic gap).

### 2. Kill Fixed Margins
*   Remove all large, fixed pixel margins (e.g., `mt-8`, `mb-10`, `margin: 2rem`). 
*   Replace them with dynamic viewport units or clamp functions (e.g., `gap: clamp(0.25rem, 2vh, 1.5rem)` or `margin-bottom: 2vh`).

### 3. Aggressive Flex-Shrink & Max-Heights
*   **The Logo:** Set a `max-height` (e.g., `max-height: 12vh`) and `flex-shrink: 1` on the Dragon logo so it scales down on short screens instead of pushing everything else out of the way.
*   **The Stat Blocks & Fire Icon:** Add `flex-shrink: 1` and `min-height: 0`. If necessary, slightly reduce the font size of the stats on smaller heights using container queries or `clamp()`.
*   **The Buttons:** Ensure the "Enter World Domain" and "Leaderboard" buttons use relative padding (e.g., `padding: 1.5vh 1rem`) rather than massive fixed pixel heights. 

Provide the updated `App.tsx` file with these strict layout rules applied.