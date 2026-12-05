// The Vowel Thief's game state: the deck of phrases, the blanks, the score, the
// streak multiplier, the hearts and the clock. No drawing here — render.js
// paints whatever this state holds, and input.js calls these verbs.
//
// Three modes share these rules. Classic: ten phrases, a clock that shrinks
// every round, three hearts. Blitz: one shared 90-second clock, every restored
// phrase pays +2 s back, no hearts — restore BLITZ_TARGET phrases before the
// clock dies to close the case. Daily: five phrases, classic hearts and clock,
// from a deck seeded by the date in main.js. Every phrase hides one GOLDEN
// blank worth triple points, and a clue restores the selected blank for
// HINT_COST points.
import {
  BASE_POINTS,
  BLITZ_BONUS_SECONDS,
  BLITZ_SECONDS,
  BLITZ_TARGET,
  DAILY_ROUNDS,
  GOLDEN_MULTIPLIER,
  HINT_COST,
  MAX_MULTIPLIER,
  MODE_BLITZ,
  MODE_DAILY,
  REVEAL_SECONDS,
  ROUNDS_PER_GAME,
  START_HEARTS,
  STREAK_PER_MULTIPLIER,
  TAUNTS,
  TIME_BONUS_PER_SECOND,
  VOWELS,
  WRONG_TIME_PENALTY,
  rankTitle,
  roundSecondsFor,
} from './config.js';
import { PHRASES } from './phrases.js';

/** The phases a round moves through: filling blanks, showing the restored phrase, done. */
export const PHASE_PLAYING = 'playing';
export const PHASE_REVEALED = 'revealed';
export const PHASE_OVER = 'over';

function isVowel(ch) {
  return VOWELS.includes(ch);
}

/** How hard a phrase is to restore: more stolen vowels and more letters, harder. */
function difficulty(phrase) {
  const vowels = [...phrase.text].filter(isVowel).length;
  return vowels * 10 + phrase.text.length;
}

/** One character of the phrase: a fixed letter, or a stolen vowel waiting to be restored. */
function makeSlots(text) {
  return [...text].map((ch) => ({
    ch,
    blank: isVowel(ch),
    filled: false,
    golden: false,
    flash: null, // 'good' | 'bad' | null, aged out by step()
    flashAge: 0,
  }));
}

export function createGame(random, mode = 'classic') {
  const roundsTotal = mode === MODE_DAILY ? DAILY_ROUNDS : mode === MODE_BLITZ ? Number.POSITIVE_INFINITY : ROUNDS_PER_GAME;
  // Classic and Daily climb a difficulty curve: a shuffled pool drawn from the
  // easier three quarters of the bank, then sorted easiest first. Blitz draws
  // the whole bank at random and reshuffles when it runs dry.
  let deck;
  if (mode === MODE_BLITZ) {
    deck = random.shuffle(PHRASES);
  } else {
    const sorted = [...PHRASES].sort((a, b) => difficulty(a) - difficulty(b));
    const pool = sorted.slice(0, Math.ceil(sorted.length * 0.75));
    deck = random.shuffle(pool).sort((a, b) => difficulty(a) - difficulty(b)).slice(0, roundsTotal);
  }
  const state = {
    mode,
    roundsTotal,
    deck,
    roundIndex: 0,
    score: 0,
    hearts: mode === MODE_BLITZ ? 99 : START_HEARTS,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    correct: 0,
    wrong: 0,
    restored: 0,
    goldenFound: 0,
    hintsUsed: 0,
    phase: PHASE_PLAYING,
    roundSeconds: roundSecondsFor(mode, 0),
    timeLeft: roundSecondsFor(mode, 0),
    revealTimer: 0,
    timedOut: false,
    won: false,
    taunt: TAUNTS[random.int(TAUNTS.length)],
    slots: [],
    category: '',
    selected: -1,
    fillOrder: [],
    popups: [], // { slot, text, color, age, life }
  };

  function startRound(index) {
    if (mode === MODE_BLITZ && index > 0 && index % deck.length === 0) {
      deck = random.shuffle(PHRASES);
      state.deck = deck;
    }
    const phrase = deck[index % deck.length];
    state.roundIndex = index;
    state.slots = makeSlots(phrase.text);
    state.category = phrase.category;
    state.phase = PHASE_PLAYING;
    state.roundSeconds = roundSecondsFor(mode, index);
    if (mode !== MODE_BLITZ) state.timeLeft = state.roundSeconds;
    state.revealTimer = 0;
    state.timedOut = false;
    state.selected = firstEmptyBlank();
    state.fillOrder = [];
    state.popups = [];
    state.taunt = TAUNTS[random.int(TAUNTS.length)];
    // Hide the golden vowel among this phrase's blanks.
    const blanks = state.slots.map((slot, i) => (slot.blank ? i : -1)).filter((i) => i >= 0);
    if (blanks.length > 0) {
      const golden = blanks[random.int(blanks.length)];
      state.slots[golden].golden = true;
    }
  }

  function firstEmptyBlank() {
    return state.slots.findIndex((slot) => slot.blank && !slot.filled);
  }

  function vowelCount() {
    return state.slots.filter((slot) => slot.blank).length;
  }

  function filledCount() {
    return state.slots.filter((slot) => slot.blank && slot.filled).length;
  }

  function popup(slot, text, color) {
    state.popups.push({ slot, text, color, age: 0, life: 1.1 });
  }

  function revealRound() {
    state.phase = PHASE_REVEALED;
    state.revealTimer = REVEAL_SECONDS;
    for (const slot of state.slots) {
      if (slot.blank) slot.filled = true;
    }
  }

  function finishGame(won) {
    state.phase = PHASE_OVER;
    state.won = won;
  }

  function completePhrase() {
    state.restored += 1;
    if (mode === MODE_BLITZ) {
      state.timeLeft = Math.min(BLITZ_SECONDS, state.timeLeft + BLITZ_BONUS_SECONDS);
      popup(state.selected, `+${BLITZ_BONUS_SECONDS}s CLOCK`, '#f2c14e');
    } else {
      const bonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
      state.score += bonus;
      popup(state.selected, `TIME BONUS +${bonus}`, '#f2c14e');
    }
    revealRound();
  }

  /** Try to restore the selected blank with `letter`. Returns 'good' | 'bad' | null. */
  function fillVowel(letter) {
    if (state.phase !== PHASE_PLAYING) return null;
    let target = state.selected;
    if (target < 0 || !state.slots[target].blank || state.slots[target].filled) {
      target = firstEmptyBlank();
      if (target < 0) return null;
      state.selected = target;
    }
    const slot = state.slots[target];
    if (letter === slot.ch) {
      slot.filled = true;
      slot.flash = 'good';
      slot.flashAge = 0;
      state.correct += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.multiplier = Math.min(1 + Math.floor(state.streak / STREAK_PER_MULTIPLIER), MAX_MULTIPLIER);
      let points = BASE_POINTS * state.multiplier;
      if (slot.golden) {
        points *= GOLDEN_MULTIPLIER;
        state.goldenFound += 1;
        popup(target, `GOLDEN +${points}`, '#f2c14e');
      } else {
        popup(target, `+${points}`, '#7ee787');
      }
      state.score += points;
      state.fillOrder.push(target);
      if (filledCount() === vowelCount()) completePhrase();
      else state.selected = firstEmptyBlank();
      return 'good';
    }
    slot.flash = 'bad';
    slot.flashAge = 0;
    state.wrong += 1;
    state.streak = 0;
    state.multiplier = 1;
    state.timeLeft = Math.max(0, state.timeLeft - WRONG_TIME_PENALTY);
    popup(target, `-${WRONG_TIME_PENALTY}s`, '#ff7b72');
    return 'bad';
  }

  /** Buy a clue: restore the selected blank for HINT_COST points. No streak change. */
  function useHint() {
    if (state.phase !== PHASE_PLAYING) return false;
    if (state.score < HINT_COST) return false;
    let target = state.selected;
    if (target < 0 || !state.slots[target].blank || state.slots[target].filled) {
      target = firstEmptyBlank();
      if (target < 0) return false;
      state.selected = target;
    }
    const slot = state.slots[target];
    state.score -= HINT_COST;
    state.hintsUsed += 1;
    slot.filled = true;
    slot.flash = 'good';
    slot.flashAge = 0;
    state.correct += 1;
    if (slot.golden) state.goldenFound += 1;
    state.fillOrder.push(target);
    popup(target, `CLUE −${HINT_COST}`, '#6ea8fe');
    if (filledCount() === vowelCount()) completePhrase();
    else state.selected = firstEmptyBlank();
    return true;
  }

  /** Undo the most recently restored vowel (Backspace). */
  function clearLast() {
    if (state.phase !== PHASE_PLAYING) return;
    const last = state.fillOrder.pop();
    if (last === undefined) return;
    state.slots[last].filled = false;
    state.slots[last].flash = null;
    state.selected = last;
  }

  /** Point the next typed vowel at a blank the player clicked. */
  function selectBlank(index) {
    if (state.phase !== PHASE_PLAYING) return;
    const slot = state.slots[index];
    if (slot && slot.blank && !slot.filled) state.selected = index;
  }

  function advance() {
    if (mode === MODE_BLITZ) {
      startRound(state.roundIndex + 1);
      return;
    }
    if (state.hearts <= 0) {
      finishGame(false);
      return;
    }
    if (state.roundIndex + 1 >= roundsTotal) {
      finishGame(true);
      return;
    }
    startRound(state.roundIndex + 1);
  }

  function step(dt) {
    for (const slot of state.slots) {
      if (slot.flash !== null) {
        slot.flashAge += dt;
        if (slot.flashAge > 0.6) slot.flash = null;
      }
    }
    for (const popupItem of state.popups) popupItem.age += dt;
    state.popups = state.popups.filter((popupItem) => popupItem.age < popupItem.life);

    if (state.phase === PHASE_PLAYING) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        if (mode === MODE_BLITZ) {
          finishGame(state.restored >= BLITZ_TARGET);
          return;
        }
        state.hearts -= 1;
        state.streak = 0;
        state.multiplier = 1;
        state.timedOut = true;
        revealRound();
      }
    } else if (state.phase === PHASE_REVEALED) {
      // The Blitz clock is one shared clock: it keeps draining through the
      // reveal, so the +2 s a phrase pays back is a reward, not a freeze.
      if (mode === MODE_BLITZ) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          finishGame(state.restored >= BLITZ_TARGET);
          return;
        }
      }
      state.revealTimer -= dt;
      if (state.revealTimer <= 0) advance();
    }
  }

  startRound(0);

  return {
    state,
    fillVowel,
    clearLast,
    selectBlank,
    useHint,
    step,
    startRound,
    vowelCount,
    filledCount,
    accuracy() {
      const total = state.correct + state.wrong;
      return total === 0 ? 100 : Math.round((state.correct / total) * 100);
    },
    rankTitle() {
      return rankTitle(state.score);
    },
  };
}
