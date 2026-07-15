import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const Splash = () => {
  return (
    <div className="game-container">
      <div className="sky-bg" />
      <div className="stars">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="star" />
        ))}
      </div>
      <div className="content-layer">
        <div className="menu-screen">
          <div className="menu-boss-preview">🐉</div>
          <h1 className="game-title">BLITZGRAM</h1>
          <p className="game-subtitle">SPELL WORDS. DEAL DAMAGE. YOU HAVE 15 SECONDS</p>
          <div className="menu-buttons">
            <button
              id="btn-splash-start"
              className="btn-adventure btn-play"
              onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
            >
              ⚔️ Enter Battle
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
