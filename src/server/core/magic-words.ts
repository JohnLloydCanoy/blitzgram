import type { MagicWordData } from '../../shared/api';

// ─── Curated Theme Pool ─────────────────────────────────────────────────────
// Each theme has 10 words validated against the game dictionary.
// The cron job cycles through these. Admin can override anytime.

export const MAGIC_THEMES: MagicWordData[] = [
  {
    theme: 'FIRE',
    words: ['BURN', 'HEAT', 'FLAME', 'BLAZE', 'COAL', 'WARM', 'GLOW', 'SPARK', 'ASH', 'HOT'],
  },
  {
    theme: 'WATER',
    words: ['WAVE', 'RAIN', 'POOL', 'LAKE', 'TIDE', 'POUR', 'FLOW', 'STEAM', 'DEW', 'SEA'],
  },
  {
    theme: 'EARTH',
    words: ['DIRT', 'SOIL', 'ROCK', 'STONE', 'HILL', 'CLAY', 'SAND', 'DUST', 'MUD', 'ORE'],
  },
  {
    theme: 'WIND',
    words: ['GALE', 'GUST', 'BLOW', 'STORM', 'DRIFT', 'SPIN', 'SWIRL', 'AIR', 'FAN', 'SKY'],
  },
  {
    theme: 'FOREST',
    words: ['TREE', 'LEAF', 'BARK', 'ROOT', 'FERN', 'PINE', 'OAK', 'ELM', 'VINE', 'LOG'],
  },
  {
    theme: 'OCEAN',
    words: ['FISH', 'REEF', 'SHIP', 'SURF', 'CRAB', 'KELP', 'SAIL', 'PIER', 'NET', 'OAR'],
  },
  {
    theme: 'NIGHT',
    words: ['MOON', 'STAR', 'DARK', 'DUSK', 'DAWN', 'OWL', 'BAT', 'REST', 'DIM', 'HUE'],
  },
  {
    theme: 'BATTLE',
    words: ['SWORD', 'SHIELD', 'HELM', 'BLADE', 'LANCE', 'MAIL', 'BOLT', 'RAID', 'ARC', 'ARM'],
  },
  {
    theme: 'FEAST',
    words: ['CAKE', 'MEAT', 'STEW', 'WINE', 'LOAF', 'PLUM', 'PEAR', 'CORN', 'HAM', 'PIE'],
  },
  {
    theme: 'CRAFT',
    words: ['LOOM', 'KNIT', 'SPIN', 'WELD', 'MOLD', 'TOOL', 'NAIL', 'BOLT', 'GLUE', 'CUT'],
  },
  {
    theme: 'BEAST',
    words: ['WOLF', 'BEAR', 'BOAR', 'HAWK', 'LION', 'BULL', 'STAG', 'RAM', 'FOX', 'APE'],
  },
  {
    theme: 'GARDEN',
    words: ['ROSE', 'SEED', 'STEM', 'BLOOM', 'HERB', 'WEED', 'PETAL', 'BUD', 'SOW', 'DIG'],
  },
  {
    theme: 'STORM',
    words: ['HAIL', 'BOLT', 'RAIN', 'WIND', 'ROAR', 'POUR', 'GUST', 'CLAP', 'FOG', 'ICE'],
  },
  {
    theme: 'MAGIC',
    words: ['WAND', 'RUNE', 'GLOW', 'SPELL', 'CHARM', 'MIST', 'ORBS', 'HEX', 'GEM', 'ORB'],
  },
  {
    theme: 'TRADE',
    words: ['COIN', 'GOLD', 'SELL', 'DEAL', 'CART', 'SHIP', 'HAUL', 'FAIR', 'BUY', 'PAY'],
  },
  {
    theme: 'MUSIC',
    words: ['DRUM', 'BELL', 'HORN', 'HARP', 'TUNE', 'SONG', 'BAND', 'NOTE', 'HUM', 'TAP'],
  },
  {
    theme: 'STONE',
    words: ['WALL', 'ARCH', 'SLAB', 'TILE', 'FORT', 'GATE', 'DOME', 'KEEP', 'DAM', 'PIT'],
  },
  {
    theme: 'LIGHT',
    words: ['GLOW', 'BEAM', 'LAMP', 'TORCH', 'SHINE', 'FLARE', 'RAY', 'SUN', 'LIT', 'DAY'],
  },
  {
    theme: 'FROST',
    words: ['COLD', 'CHILL', 'SNOW', 'SLEET', 'FLAKE', 'HAIL', 'ICE', 'FUR', 'DEN', 'ELK'],
  },
  {
    theme: 'SPEED',
    words: ['DASH', 'BOLT', 'RUSH', 'SPRINT', 'SWIFT', 'LEAP', 'RACE', 'RUN', 'ZIP', 'JET'],
  },
];

export const DAILY_MAGIC_KEY = 'daily_magic_data';
export const MAGIC_THEME_INDEX_KEY = 'magic_theme_index';

export const getThemeByIndex = (index: number): MagicWordData => {
  const safeIndex = index % MAGIC_THEMES.length;
  const theme = MAGIC_THEMES[safeIndex];
  if (!theme) {
    return MAGIC_THEMES[0]!;
  }
  return theme;
};

export const getMagicLockoutKey = (dateKey: string, username: string): string => {
  return `magic_word_used:${dateKey}:${username}`;
};
