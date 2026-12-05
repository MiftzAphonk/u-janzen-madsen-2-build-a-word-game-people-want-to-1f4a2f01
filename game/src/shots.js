// The screenshot scenes behind ?shot=title|howto|play|end. Each one plays the real
// rules forward from a fresh game with a fixed seed, so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { PHASE_OVER, PHASE_PLAYING } from './thief.js';
import { SCREEN_HOWTO, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { REVEAL_SECONDS } from './config.js';

/** The next empty blank's correct vowel, or null when the round is solved. */
function nextCorrectLetter(game) {
  const slot = game.state.slots.find((entry) => entry.blank && !entry.filled);
  return slot ? slot.ch : null;
}

/** Fill blanks correctly until `fraction` of the round's vowels are restored. */
function restoreSome(game, fraction) {
  const total = game.vowelCount();
  const target = Math.floor(total * fraction);
  let last = null;
  while (game.filledCount() < target) {
    const letter = nextCorrectLetter(game);
    if (letter === null) break;
    game.fillVowel(letter);
    last = letter;
    // Let the score popup rise a little between fills, so they never stack on
    // top of each other the way instant fills would.
    game.step(0.35);
  }
  return last;
}

/** Make sure an unfilled blank still carries the golden glow for the play scene. */
function keepGoldenVisible(game) {
  const slots = game.state.slots;
  const golden = slots.find((slot) => slot.golden);
  if (golden && !golden.filled) return;
  const candidate = slots.find((slot) => slot.blank && !slot.filled);
  if (!candidate) return;
  for (const slot of slots) slot.golden = false;
  candidate.golden = true;
}

/** Play one whole round to the end, with one deliberate wrong guess for realism. */
function playRound(game, withMistake) {
  if (withMistake) {
    const letter = nextCorrectLetter(game);
    const wrong = ['A', 'E', 'I', 'O', 'U'].find((vowel) => vowel !== letter);
    game.fillVowel(wrong);
  }
  while (game.state.phase === PHASE_PLAYING) {
    const letter = nextCorrectLetter(game);
    if (letter === null) break;
    game.fillVowel(letter);
  }
  // Step through the reveal into the next round (or game over).
  game.step(REVEAL_SECONDS + 0.1);
}

function fakeMeta(best) {
  return {
    best,
    bests: { classic: best, blitz: 2310, daily: 1180 },
    stats: { games: 14, restored: 121, bestStreak: 23, golden: 31 },
  };
}

/**
 * Set `game` to the named scene and return the screen to draw and the meta
 * (best scores and lifetime stats) to show. Unknown names stage the title.
 */
export function stageShot(name, game) {
  if (name === 'howto') {
    return { screen: SCREEN_HOWTO, meta: fakeMeta(0), lastVowel: null, howtoReturn: SCREEN_TITLE };
  }
  if (name === 'play') {
    const last = restoreSome(game, 0.6);
    keepGoldenVisible(game);
    game.state.timeLeft = 23.7;
    return { screen: SCREEN_PLAY, meta: fakeMeta(1240), lastVowel: last, howtoReturn: SCREEN_TITLE };
  }
  if (name === 'end') {
    let round = 0;
    while (game.state.phase !== PHASE_OVER) {
      playRound(game, round === 1);
      round += 1;
      if (round > 20) break; // never spin forever if the rules change
    }
    return { screen: SCREEN_OVER, meta: fakeMeta(game.state.score), lastVowel: null, howtoReturn: SCREEN_TITLE };
  }
  return { screen: SCREEN_TITLE, meta: fakeMeta(1240), lastVowel: null, howtoReturn: SCREEN_TITLE };
}
