// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; a valid word buys more time, a bad word costs some. */
export const GAME = {
  startSeconds: 90,
  bonusSeconds: 4,
  maxSeconds: 99,
  penaltySeconds: 3,
  minWordLength: 3,
  maxTypedLength: 12,
  winTarget: 150,
  chainShown: 7,
};

/** Letter values, Scrabble-style: common letters are cheap, rare ones pay. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** Streak multipliers: 5 in a row doubles a word's points, 10 triples it. */
export function streakMultiplier(streak) {
  if (streak >= 10) return 3;
  if (streak >= 5) return 2;
  return 1;
}

/** Rank titles shown on the game-over screen. */
export const RANKS = [
  { min: 300, title: 'Wordtail Legend' },
  { min: 200, title: 'Tail Master' },
  { min: 120, title: 'Wordsmith' },
  { min: 60, title: 'Chain Builder' },
  { min: 0, title: 'Word Pup' },
];

export function rankFor(score) {
  for (const rank of RANKS) if (score >= rank.min) return rank.title;
  return RANKS[RANKS.length - 1].title;
}

/** Words the first round can start from (the seed word sets the first letter). */
export const SEED_WORDS = ['APPLE', 'TIGER', 'OCEAN', 'GUITAR', 'ROCKET', 'PLANET', 'BANANA', 'CASTLE'];

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordtail.best';

export const PALETTE = {
  backdrop: '#0e1a1c',
  panel: '#16282b',
  panelEdge: '#2b464b',
  ink: '#f2ede0',
  muted: '#9db3ad',
  gold: '#f2c94c',
  teal: '#4fc3a1',
  coral: '#e5534b',
  tile: '#efe7d3',
  tileInk: '#22303a',
  tileRare: '#f2c94c',
  tileDim: '#5c726c',
  input: '#1d3438',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Clickable buttons, in logical coordinates; input.js and render.js share them. */
export const BUTTONS = {
  start: { x: 490, y: 596, w: 300, h: 64 },
  again: { x: 490, y: 596, w: 300, h: 64 },
};
