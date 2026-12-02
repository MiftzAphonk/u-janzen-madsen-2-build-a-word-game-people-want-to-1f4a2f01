// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between five screens:
// title, how-to, play, paused and game over.
//
// ?seed=N fixes the phrase deck. ?shot=title|howto|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, PHASE_OVER, PHASE_PLAYING, PHASE_REVEALED } from './thief.js';
import { ACTION_BACKSPACE, ACTION_CONFIRM, ACTION_HOWTO, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_HOWTO, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const renderer = createRenderer(canvas);
const sound = createSound();
let game = createGame(random);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, scene.best, scene.lastVowel, scene.howtoReturn);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let howtoReturn = SCREEN_TITLE;
  let best = readBest();
  let lastVowel = null;
  let lastVowelAge = 0;
  let previousPhase = PHASE_PLAYING;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game = createGame(random);
    previousPhase = PHASE_PLAYING;
    screen = SCREEN_PLAY;
    announce(`Playing. Round 1 of 10. ${game.state.hearts} hearts.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (game.state.score > best) {
      best = game.state.score;
      saveBest(best);
    }
    sound.gameOver(game.state.won);
    announce(`Game over. Score ${game.state.score}. Best ${best}.`);
  }

  function openHowto(from) {
    howtoReturn = from;
    screen = SCREEN_HOWTO;
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      sound.unlock();
      const hit = renderer.pick(click.x, click.y);
      if (hit === null) continue;
      if (hit.kind === 'start' || hit.kind === 'restart') {
        sound.click();
        startGame();
      } else if (hit.kind === 'howto') {
        sound.click();
        openHowto(screen);
      } else if (hit.kind === 'close') {
        sound.click();
        screen = hit.returnScreen || SCREEN_TITLE;
      } else if (hit.kind === 'resume') {
        sound.click();
        screen = SCREEN_PLAY;
      } else if (hit.kind === 'tile' && screen === SCREEN_PLAY) {
        lastVowel = hit.letter;
        lastVowelAge = 0;
        playVowel(hit.letter);
      } else if (hit.kind === 'blank' && screen === SCREEN_PLAY) {
        game.selectBlank(hit.index);
        sound.click();
      }
    }
  }

  function playVowel(letter) {
    sound.unlock();
    const result = game.fillVowel(letter);
    if (result === 'good') sound.correct();
    else if (result === 'bad') sound.wrong();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_HOWTO) {
      if (screen === SCREEN_HOWTO) screen = howtoReturn;
      else if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) openHowto(screen);
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_HOWTO) screen = howtoReturn;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_HOWTO) screen = howtoReturn;
    }
    if (actions & ACTION_BACKSPACE && screen === SCREEN_PLAY) game.clearLast();
    if (screen === SCREEN_PLAY) {
      for (const letter of input.takeVowels()) {
        lastVowel = letter;
        lastVowelAge = 0;
        playVowel(letter);
      }
    } else {
      input.takeVowels();
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    game.step(STEP);
    if (previousPhase === PHASE_PLAYING && game.state.phase === PHASE_REVEALED) {
      if (!game.state.timedOut) sound.roundDone();
      else sound.wrong();
    }
    if (game.state.phase === PHASE_OVER) endGame();
    previousPhase = game.state.phase;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    lastVowelAge += 1 / 60;
    if (lastVowelAge > 0.4) lastVowel = null;
    renderer.draw(game.state, screen, best, lastVowel, howtoReturn);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Vowel Thief. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
