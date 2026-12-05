// The Vowel Thief: tuning knobs for the whole game. One place to change the feel.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const STEP = 1 / 60;

export const ROUNDS_PER_GAME = 10;
export const START_HEARTS = 3;
export const ROUND_SECONDS = 45;
export const WRONG_TIME_PENALTY = 5;
export const BASE_POINTS = 10;
export const TIME_BONUS_PER_SECOND = 5;
export const MAX_MULTIPLIER = 5;
/** Streak of this many correct vowels raises the multiplier by one. */
export const STREAK_PER_MULTIPLIER = 5;
/** Seconds the completed (or timed-out) phrase stays revealed before the next round. */
export const REVEAL_SECONDS = 1.8;

export const BEST_KEY = 'vowel-thief-best';
export const STATS_KEY = 'vowel-thief-stats';
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];

/** The three ways to play. Classic is the original case; Blitz is one shared clock;
 *  Daily is a five-phrase case seeded by the calendar date, the same for everyone. */
export const MODE_CLASSIC = 'classic';
export const MODE_BLITZ = 'blitz';
export const MODE_DAILY = 'daily';
export const MODES = [
  { id: MODE_CLASSIC, name: 'CLASSIC HUNT', blurb: '10 phrases · shrinking clock · 3 hearts' },
  { id: MODE_BLITZ, name: 'BLITZ 90', blurb: 'One 90-second clock · +2s per phrase · chase 8' },
  { id: MODE_DAILY, name: 'DAILY CASE', blurb: '5 phrases · a new case every day' },
];

export const DAILY_ROUNDS = 5;
export const BLITZ_SECONDS = 90;
/** Seconds a restored phrase pays back onto the Blitz clock. */
export const BLITZ_BONUS_SECONDS = 2;
/** Phrases to restore in Blitz to close the case. */
export const BLITZ_TARGET = 8;

/** One blank in every phrase is golden: restoring it pays GOLDEN_MULTIPLIER × the
 *  usual points (before the streak multiplier). */
export const GOLDEN_MULTIPLIER = 3;
/** A clue (C key or the CLUE button) restores the selected blank for this many points. */
export const HINT_COST = 40;

/** The clock shrinks as the case deepens: round 1 is generous, round 10 is not. */
export function roundSecondsFor(mode, roundIndex) {
  if (mode === MODE_BLITZ) return BLITZ_SECONDS;
  if (mode === MODE_DAILY) return Math.max(32, 42 - 2 * roundIndex);
  return Math.max(26, ROUND_SECONDS - 2 * roundIndex);
}

/** Best-score storage key for one mode. */
export function bestKeyFor(mode) {
  return `${BEST_KEY}-${mode}`;
}

/** A stable seed from a calendar date, so the Daily Case is the same all day. */
export function dailySeed(date = new Date()) {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let hash = 2166136261;
  for (const ch of key) {
    hash ^= ch.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export const TAUNTS = [
  'Heh! Those vowels are MINE now.',
  'Catch me if you can, detective.',
  'A, E, I, O, U — all safely in my sack.',
  'You will never spell again!',
  'The alphabet fears me.',
  'Nice try. The vowels stay stolen.',
];

export function rankTitle(score) {
  if (score >= 4500) return 'Legend of Letters';
  if (score >= 3500) return 'Master Linguist';
  if (score >= 2500) return 'Vowel Hunter';
  if (score >= 1500) return 'Word Detective';
  return 'Rookie Sleuth';
}
