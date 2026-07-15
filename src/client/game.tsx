import './index.css';

import { StrictMode, useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { validWords } from '../shared/dictionary';
import type {
  BossStateResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  LeaderboardCategory,
  LeaderboardTimeframe,
  PlayerStatsResponse,
  WorldStreakResponse,
} from '../shared/api';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES & CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

type GameScreen = 'MENU' | 'GAMEPLAY' | 'GAME_OVER' | 'LEADERBOARD';

const ROUND_DURATION = 15;

const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const CONSONANTS = [
  'B', 'C', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
  'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'X', 'Y', 'Z',
];

const VOWEL_WEIGHTS: Record<string, number> = {
  A: 9, E: 13, I: 8, O: 8, U: 3,
};
const CONSONANT_WEIGHTS: Record<string, number> = {
  B: 2, C: 3, D: 4, F: 2, G: 3, H: 2, J: 1, K: 1, L: 5, M: 3,
  N: 7, P: 3, Q: 1, R: 6, S: 6, T: 9, V: 1, W: 2, X: 1, Y: 2, Z: 1,
};

// ═══════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

const weightedRandom = (items: string[], weights: Record<string, number>): string => {
  const entries = items.map((item) => ({ item, weight: weights[item] ?? 1 }));
  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  const lastEntry = entries.at(-1);
  return lastEntry ? lastEntry.item : items[0] ?? 'A';
};

const generateBoard = (): string[] => {
  const board: string[] = [];

  // Guarantee at least 5 vowels
  const vowelCount = 5 + Math.floor(Math.random() * 2); // 5 or 6
  for (let i = 0; i < vowelCount; i++) {
    board.push(weightedRandom(VOWELS, VOWEL_WEIGHTS));
  }

  // Fill remaining with consonants
  while (board.length < 16) {
    board.push(weightedRandom(CONSONANTS, CONSONANT_WEIGHTS));
  }

  // Shuffle using Fisher-Yates
  for (let i = board.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const valI = board[i];
    const valJ = board[j];
    if (valI !== undefined && valJ !== undefined) {
      board[i] = valJ;
      board[j] = valI;
    }
  }

  return board;
};

const calculateDamage = (wordLength: number): number => {
  if (wordLength <= 2) return 0;
  if (wordLength === 3) return 50;
  if (wordLength === 4) return 150;
  if (wordLength === 5) return 400;
  if (wordLength === 6) return 1000;
  return 2500; // 7+
};

const formatNumber = (n: number): string => {
  return n.toLocaleString();
};

// ═══════════════════════════════════════════════════════════════════════════
// DECORATIVE STARS COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

const Stars = () => (
  <div className="stars">
    {Array.from({ length: 8 }, (_, i) => (
      <div key={i} className="star" />
    ))}
  </div>
);

// ═══════════════════════════════════════════════════════════════════════════
// STREAK ICON COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

const StreakIcon = () => {
  const [streak, setStreak] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const fetchStreak = async () => {
      try {
        const res = await fetch('/api/world/streak');
        if (res.ok) {
          const data: WorldStreakResponse = await res.json();
          setStreak(data.streak);
        }
      } catch (err) {
        console.error('Failed to fetch world streak:', err);
      } finally {
        setLoaded(true);
      }
    };
    void fetchStreak();
  }, []);

  if (!loaded) return null;

  const isActive = streak > 0;

  return (
    <div className={`streak-icon ${isActive ? 'active' : 'inactive'}`}>
      <svg viewBox="0 0 64 80" className="streak-fire-svg">
        <path
          d="M32 4 C32 4 10 30 10 50 C10 64 19 74 32 78 C45 74 54 64 54 50 C54 30 32 4 32 4Z"
          fill={isActive ? '#FB923C' : '#4A5568'}
          stroke="#101820"
          strokeWidth="3.5"
        />
        <path
          d="M32 32 C32 32 20 46 20 56 C20 64 25 70 32 72 C39 70 44 64 44 56 C44 46 32 32 32 32Z"
          fill={isActive ? '#F3DE2C' : '#2D3748'}
          stroke="#101820"
          strokeWidth="2.5"
        />
      </svg>
      <span className="streak-number">{streak}</span>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// BOSS HEALTH BAR COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

const BossHealthBar = () => {
  const [currentHp, setCurrentHp] = useState(0);
  const [maxHp, setMaxHp] = useState(1);

  useEffect(() => {
    const fetchBossState = async () => {
      try {
        const res = await fetch('/api/boss/state');
        if (res.ok) {
          const data: BossStateResponse = await res.json();
          setCurrentHp(Math.max(0, data.currentHp));
          setMaxHp(data.maxHp);
        }
      } catch (err) {
        console.error('Failed to fetch boss state:', err);
      }
    };

    void fetchBossState();
    const interval = setInterval(() => void fetchBossState(), 2000);
    return () => clearInterval(interval);
  }, []);

  const hpPercent = maxHp > 0 ? (currentHp / maxHp) * 100 : 0;

  return (
    <div className="boss-health-bar-wrap">
      <div className="boss-hp-bar-container">
        <div
          className="boss-hp-fill"
          style={{ width: `${hpPercent}%`, transition: 'width 0.5s ease-out' }}
        />
      </div>
      <div className="boss-hp-text">
        {formatNumber(currentHp)} / {formatNumber(maxHp)} HP
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// MENU SCREEN
// ═══════════════════════════════════════════════════════════════════════════

const MenuScreen = ({
  onPlay,
  onLeaderboard,
  username,
}: {
  onPlay: () => void;
  onLeaderboard: () => void;
  username: string;
}) => {
  const [stats, setStats] = useState<PlayerStatsResponse>({
    totalDamage: 0,
    totalKills: 0,
    totalWords: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(
          `/api/player/stats?username=${encodeURIComponent(username)}`
        );
        if (res.ok) {
          const data: PlayerStatsResponse = await res.json();
          setStats(data);
        }
      } catch (err) {
        console.error('Failed to fetch player stats:', err);
      }
    };
    void fetchStats();
  }, [username]);

  return (
    <div className="menu-screen">
      <div className="menu-boss-preview">🐉</div>
      <h1 className="game-title">Blitzgram</h1>
      <p className="game-subtitle">Slay the Banawe Behemoth</p>

      <div className="player-summary">
        <div className="player-stat">
          <span className="player-stat-icon">⚔️</span>
          <span className="player-stat-label">Damage</span>
          <span className="player-stat-value damage">
            {formatNumber(stats.totalDamage)}
          </span>
        </div>
        <div className="player-stat">
          <span className="player-stat-icon">💀</span>
          <span className="player-stat-label">Kills</span>
          <span className="player-stat-value kills">
            {formatNumber(stats.totalKills)}
          </span>
        </div>
        <div className="player-stat">
          <span className="player-stat-icon">📝</span>
          <span className="player-stat-label">Words</span>
          <span className="player-stat-value words">
            {formatNumber(stats.totalWords)}
          </span>
        </div>
      </div>

      <StreakIcon />

      <div className="menu-buttons">
        <button
          id="btn-enter-world"
          className="btn-adventure btn-play"
          onClick={onPlay}
        >
          ⚔️ Enter World Domain
        </button>
        <button
          id="btn-leaderboard"
          className="btn-adventure btn-leaderboard"
          onClick={onLeaderboard}
        >
          🏆 Leaderboard
        </button>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// GAMEPLAY SCREEN
// ═══════════════════════════════════════════════════════════════════════════

const GameplayScreen = ({
  onGameEnd,
  username,
}: {
  onGameEnd: (totalDamage: number, wordsFound: number, longestWord: string) => void;
  username: string;
}) => {
  const [board, setBoard] = useState<string[]>(() => generateBoard());
  const [selectedIndexes, setSelectedIndexes] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(ROUND_DURATION);
  const [totalDamage, setTotalDamage] = useState(0);
  const [wordsFound, setWordsFound] = useState(0);
  const [longestWord, setLongestWord] = useState('');
  const [wordAnimation, setWordAnimation] = useState<'valid-glow' | 'invalid-shake' | ''>('');
  const [damagePopup, setDamagePopup] = useState<{ value: number; key: number } | null>(null);
  const [comboText, setComboText] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const popupKeyRef = useRef(0);
  const gameEndedRef = useRef(false);

  const currentWord = selectedIndexes.map((i) => board[i]).join('');

  // Timer countdown
  useEffect(() => {
    if (isLocked) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsLocked(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isLocked]);

  // When timer runs out, submit damage and end game
  useEffect(() => {
    if (timeLeft === 0 && isLocked && !gameEndedRef.current) {
      gameEndedRef.current = true;

      const submitDamage = async () => {
        if (totalDamage > 0) {
          try {
            await fetch('/api/boss/damage', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username, damageDealt: totalDamage, wordsFormed: wordsFound }),
            });
          } catch (err) {
            console.error('Failed to submit damage:', err);
          }
        }
        onGameEnd(totalDamage, wordsFound, longestWord);
      };

      void submitDamage();
    }
  }, [timeLeft, isLocked, totalDamage, wordsFound, longestWord, username, onGameEnd]);

  const handleTileClick = useCallback(
    (index: number) => {
      if (isLocked) return;

      // Prevent selecting same tile twice
      if (selectedIndexes.includes(index)) return;

      setSelectedIndexes((prev) => [...prev, index]);
      setWordAnimation('');
    },
    [isLocked, selectedIndexes]
  );

  const handleClear = useCallback(() => {
    setSelectedIndexes([]);
    setWordAnimation('');
    setComboText('');
  }, []);

  const handleUndo = useCallback(() => {
    setSelectedIndexes((prev) => prev.slice(0, -1));
    setWordAnimation('');
  }, []);

  const handleSubmit = useCallback(() => {
    if (isLocked || currentWord.length < 3) return;

    if (validWords.has(currentWord)) {
      const dmg = calculateDamage(currentWord.length);
      setTotalDamage((prev) => prev + dmg);
      setWordsFound((prev) => prev + 1);

      if (currentWord.length > longestWord.length) {
        setLongestWord(currentWord);
      }

      // Show damage popup
      popupKeyRef.current += 1;
      setDamagePopup({ value: dmg, key: popupKeyRef.current });

      // Combo text
      if (currentWord.length >= 6) {
        setComboText('🔥 MASSIVE HIT!');
      } else if (currentWord.length >= 5) {
        setComboText('⚡ GREAT WORD!');
      } else if (currentWord.length >= 4) {
        setComboText('✨ NICE!');
      } else {
        setComboText('👍 HIT!');
      }

      setWordAnimation('valid-glow');
      setSelectedIndexes([]);

      // Regenerate board for variety
      setBoard(generateBoard());

      // Clear popup after animation
      setTimeout(() => {
        setDamagePopup(null);
        setComboText('');
      }, 1000);
    } else {
      setWordAnimation('invalid-shake');
      setSelectedIndexes([]);
      setComboText('❌ INVALID WORD');
      setTimeout(() => {
        setWordAnimation('');
        setComboText('');
      }, 500);
    }
  }, [isLocked, currentWord, longestWord]);

  return (
    <div className="gameplay-screen">
      {/* HUD */}
      <div className="hud-bar">
        <div className={`hud-timer ${timeLeft <= 5 ? 'urgent' : ''}`}>
          {timeLeft}s
        </div>
        <div className="hud-score">
          DMG
          <span>{formatNumber(totalDamage)}</span>
        </div>
      </div>

      {/* Boss */}
      <div className="boss-section">
        <div className="boss-emoji">🐉</div>
        <div className="boss-name">Banawe Behemoth</div>
        <BossHealthBar />
      </div>

      {/* Combo indicator */}
      <div className="combo-text">{comboText}</div>

      {/* Word Preview */}
      <div className={`word-preview ${wordAnimation}`}>
        {currentWord || '· · ·'}
      </div>

      {/* 4×4 Grid */}
      <div className="tile-grid">
        {board.map((letter, index) => (
          <button
            key={index}
            id={`tile-${index}`}
            className={`tile ${selectedIndexes.includes(index) ? 'selected' : ''} ${isLocked ? 'disabled' : ''}`}
            onClick={() => handleTileClick(index)}
            disabled={isLocked}
          >
            {letter}
          </button>
        ))}
      </div>

      {/* Action buttons */}
      <div className="action-row">
        <button
          id="btn-undo"
          className="btn-small btn-undo"
          onClick={handleUndo}
          disabled={isLocked || selectedIndexes.length === 0}
        >
          ↩ Undo
        </button>
        <button
          id="btn-clear"
          className="btn-small btn-clear"
          onClick={handleClear}
          disabled={isLocked || selectedIndexes.length === 0}
        >
          ✕ Clear
        </button>
        <button
          id="btn-submit"
          className="btn-small btn-submit"
          onClick={handleSubmit}
          disabled={isLocked || currentWord.length < 3}
        >
          ✓ Submit
        </button>
      </div>

      {/* Damage popup */}
      {damagePopup && (
        <div key={damagePopup.key} className="damage-popup">
          +{formatNumber(damagePopup.value)}
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// GAME OVER SCREEN
// ═══════════════════════════════════════════════════════════════════════════

const GameOverScreen = ({
  totalDamage,
  wordsFound,
  longestWord,
  onPlayAgain,
  onLeaderboard,
  onMenu,
}: {
  totalDamage: number;
  wordsFound: number;
  longestWord: string;
  onPlayAgain: () => void;
  onLeaderboard: () => void;
  onMenu: () => void;
}) => (
  <div className="gameover-screen">
    <div style={{ fontSize: 'clamp(3rem, 10vw, 4rem)' }}>⚔️</div>
    <h1 className="gameover-title">Time's Up!</h1>
    <div className="gameover-stats">
      <div className="stat-card">
        <span className="stat-label">Total Damage</span>
        <span className="stat-value damage">{formatNumber(totalDamage)}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">Words Found</span>
        <span className="stat-value words">{wordsFound}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">Longest Word</span>
        <span className="stat-value">{longestWord || '—'}</span>
      </div>
    </div>
    <div className="gameover-buttons">
      <button
        id="btn-play-again"
        className="btn-adventure btn-play"
        onClick={onPlayAgain}
      >
        ⚔️ Play Again
      </button>
      <button
        id="btn-gameover-leaderboard"
        className="btn-adventure btn-leaderboard"
        onClick={onLeaderboard}
      >
        🏆 Leaderboard
      </button>
      <button
        id="btn-back-menu"
        className="btn-adventure btn-back"
        onClick={onMenu}
      >
        ← Back to Menu
      </button>
    </div>
  </div>
);

// ═══════════════════════════════════════════════════════════════════════════
// LEADERBOARD SCREEN
// ═══════════════════════════════════════════════════════════════════════════

const LeaderboardScreen = ({ onBack }: { onBack: () => void }) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] =
    useState<LeaderboardCategory>('damage');
  const [selectedTimeframe, setSelectedTimeframe] =
    useState<LeaderboardTimeframe>('all_time');

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/leaderboard?category=${selectedCategory}&timeframe=${selectedTimeframe}`
        );
        if (res.ok) {
          const data: LeaderboardResponse = await res.json();
          setEntries(data.entries);
        }
      } catch (err) {
        console.error('Failed to fetch leaderboard:', err);
      } finally {
        setLoading(false);
      }
    };
    void fetchLeaderboard();
  }, [selectedCategory, selectedTimeframe]);

  const getCategoryLabel = (): string => {
    if (selectedCategory === 'damage') return 'DMG';
    if (selectedCategory === 'kills') return 'KILLS';
    return 'WORDS';
  };

  const getRankClass = (rank: number): string => {
    if (rank === 1) return 'gold';
    if (rank === 2) return 'silver';
    if (rank === 3) return 'bronze';
    return 'normal';
  };

  const getRankEmoji = (rank: number): string => {
    if (rank === 1) return '👑';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  return (
    <div className="leaderboard-screen">
      <h1 className="leaderboard-title">🏆 Top Raiders</h1>

      {/* Category Tabs */}
      <div className="leaderboard-tabs">
        <button
          className={`tab-btn ${selectedCategory === 'damage' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('damage')}
        >
          ⚔️ Best Damage
        </button>
        <button
          className={`tab-btn ${selectedCategory === 'kills' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('kills')}
        >
          💀 Best Kills
        </button>
        <button
          className={`tab-btn ${selectedCategory === 'words' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('words')}
        >
          📝 Most Words
        </button>
      </div>

      {/* Timeframe Tabs */}
      <div className="leaderboard-tabs">
        <button
          className={`tab-btn ${selectedTimeframe === 'weekly' ? 'active' : ''}`}
          onClick={() => setSelectedTimeframe('weekly')}
        >
          This Week
        </button>
        <button
          className={`tab-btn ${selectedTimeframe === 'monthly' ? 'active' : ''}`}
          onClick={() => setSelectedTimeframe('monthly')}
        >
          This Month
        </button>
        <button
          className={`tab-btn ${selectedTimeframe === 'all_time' ? 'active' : ''}`}
          onClick={() => setSelectedTimeframe('all_time')}
        >
          All Time
        </button>
      </div>

      {/* Entries */}
      {loading ? (
        <div className="loading-screen" style={{ flex: 1 }}>
          <div className="loading-spinner" />
          <div className="loading-text">Loading...</div>
        </div>
      ) : (
        <div className="leaderboard-list">
          {entries.length === 0 ? (
            <div className="leaderboard-empty">
              No heroes yet. Be the first to deal damage!
            </div>
          ) : (
            entries.map((entry, idx) => (
              <div
                key={entry.member}
                className={`leaderboard-entry ${idx % 2 === 0 ? 'row-even' : 'row-odd'}`}
              >
                <div className={`leaderboard-rank ${getRankClass(idx + 1)}`}>
                  {getRankEmoji(idx + 1)}
                </div>
                <div className="leaderboard-name">{entry.member}</div>
                <div className="leaderboard-score">
                  {formatNumber(entry.score)} {getCategoryLabel()}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <div className="leaderboard-footer">
        <button
          id="btn-leaderboard-back"
          className="btn-adventure btn-back"
          style={{ width: '100%' }}
          onClick={onBack}
        >
          ← Back
        </button>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════════════════

const App = () => {
  const [screen, setScreen] = useState<GameScreen>('MENU');
  const [username, setUsername] = useState('Adventurer');
  const [lastDamage, setLastDamage] = useState(0);
  const [lastWordsFound, setLastWordsFound] = useState(0);
  const [lastLongestWord, setLastLongestWord] = useState('');
  const [returnToScreen, setReturnToScreen] = useState<GameScreen>('MENU');
  const [gameKey, setGameKey] = useState(0);

  // Fetch username on mount
  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch('/api/init');
        if (res.ok) {
          const data = await res.json();
          if (data.username && data.username !== 'anonymous') {
            setUsername(data.username);
          }
        }
      } catch {
        // Silently fallback to 'Adventurer'
      }
    };
    void init();
  }, []);

  const handlePlay = useCallback(() => {
    setGameKey((prev) => prev + 1);
    setScreen('GAMEPLAY');
  }, []);

  const handleGameEnd = useCallback(
    (totalDamage: number, wordsFound: number, longestWord: string) => {
      setLastDamage(totalDamage);
      setLastWordsFound(wordsFound);
      setLastLongestWord(longestWord);
      setScreen('GAME_OVER');
    },
    []
  );

  const handleLeaderboardFromMenu = useCallback(() => {
    setReturnToScreen('MENU');
    setScreen('LEADERBOARD');
  }, []);

  const handleLeaderboardFromGameOver = useCallback(() => {
    setReturnToScreen('GAME_OVER');
    setScreen('LEADERBOARD');
  }, []);

  const handleBackFromLeaderboard = useCallback(() => {
    setScreen(returnToScreen);
  }, [returnToScreen]);

  const handleBackToMenu = useCallback(() => {
    setScreen('MENU');
  }, []);

  return (
    <div className="game-container">
      <div className="sky-bg" />
      <Stars />
      <div className="content-layer">
        {screen === 'MENU' && (
          <MenuScreen
            onPlay={handlePlay}
            onLeaderboard={handleLeaderboardFromMenu}
            username={username}
          />
        )}
        {screen === 'GAMEPLAY' && (
          <GameplayScreen
            key={gameKey}
            onGameEnd={handleGameEnd}
            username={username}
          />
        )}
        {screen === 'GAME_OVER' && (
          <GameOverScreen
            totalDamage={lastDamage}
            wordsFound={lastWordsFound}
            longestWord={lastLongestWord}
            onPlayAgain={handlePlay}
            onLeaderboard={handleLeaderboardFromGameOver}
            onMenu={handleBackToMenu}
          />
        )}
        {screen === 'LEADERBOARD' && (
          <LeaderboardScreen onBack={handleBackFromLeaderboard} />
        )}
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
