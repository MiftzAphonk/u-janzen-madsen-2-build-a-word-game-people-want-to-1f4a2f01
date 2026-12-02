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
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];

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
