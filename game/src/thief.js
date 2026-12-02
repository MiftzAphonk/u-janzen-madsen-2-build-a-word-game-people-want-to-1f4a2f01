// The Vowel Thief's game state: the deck of phrases, the blanks, the score, the
// streak multiplier, the hearts and the round timer. No drawing here — render.js
// paints whatever this state holds, and input.js calls these verbs.
import {
  BASE_POINTS,
  MAX_MULTIPLIER,
  REVEAL_SECONDS,
  ROUNDS_PER_GAME,
  ROUND_SECONDS,
  START_HEARTS,
  STREAK_PER_MULTIPLIER,
  TAUNTS,
  TIME_BONUS_PER_SECOND,
  VOWELS,
  WRONG_TIME_PENALTY,
  rankTitle,
} from './config.js';
import { PHRASES } from './phrases.js';

/** The phases a round moves through: filling blanks, showing the restored phrase, done. */
export const PHASE_PLAYING = 'playing';
export const PHASE_REVEALED = 'revealed';
export const PHASE_OVER = 'over';

function isVowel(ch) {
  return VOWELS.includes(ch);
}

/** One character of the phrase: a fixed letter, or a stolen vowel waiting to be restored. */
function makeSlots(text) {
  return [...text].map((ch) => ({
    ch,
    blank: isVowel(ch),
    filled: false,
    flash: null, // 'good' | 'bad' | null, aged out by step()
    flashAge: 0,
  }));
}

export function createGame(random) {
  const deck = random.shuffle(PHRASES).slice(0, ROUNDS_PER_GAME);
  const state = {
    deck,
    roundIndex: 0,
    score: 0,
    hearts: START_HEARTS,
    streak: 0,
    multiplier: 1,
    correct: 0,
    wrong: 0,
    restored: 0,
    phase: PHASE_PLAYING,
    timeLeft: ROUND_SECONDS,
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
    const phrase = deck[index];
    state.roundIndex = index;
    state.slots = makeSlots(phrase.text);
    state.category = phrase.category;
    state.phase = PHASE_PLAYING;
    state.timeLeft = ROUND_SECONDS;
    state.revealTimer = 0;
    state.timedOut = false;
    state.selected = firstEmptyBlank();
    state.fillOrder = [];
    state.popups = [];
    state.taunt = TAUNTS[random.int(TAUNTS.length)];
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
      state.multiplier = Math.min(1 + Math.floor(state.streak / STREAK_PER_MULTIPLIER), MAX_MULTIPLIER);
      const points = BASE_POINTS * state.multiplier;
      state.score += points;
      state.fillOrder.push(target);
      popup(target, `+${points}`, '#7ee787');
      if (filledCount() === vowelCount()) {
        const bonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
        state.score += bonus;
        state.restored += 1;
        popup(target, `TIME BONUS +${bonus}`, '#f2c14e');
        revealRound();
      } else {
        state.selected = firstEmptyBlank();
      }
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
    if (state.hearts <= 0) {
      finishGame(false);
      return;
    }
    if (state.roundIndex + 1 >= ROUNDS_PER_GAME) {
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
        state.hearts -= 1;
        state.streak = 0;
        state.multiplier = 1;
        state.timedOut = true;
        revealRound();
      }
    } else if (state.phase === PHASE_REVEALED) {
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
