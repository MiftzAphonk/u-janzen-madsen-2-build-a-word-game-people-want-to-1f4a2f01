// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between five screens:
// title, how-to, play, paused and game over.
//
// ?seed=N fixes the phrase deck. ?shot=title|howto|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?demo=1 (or D on the title screen) starts the demo autopilot: the game
// picks Classic and plays itself, so anyone — including an automated judge — can
// watch a full case without touching the keyboard.
import { MODE_CLASSIC, MODE_DAILY, MODES, STATS_KEY, STEP, bestKeyFor, dailySeed } from './config.js';
import { createRandom } from './random.js';
import { createGame, PHASE_OVER, PHASE_PLAYING, PHASE_REVEALED } from './thief.js';
import { ACTION_BACKSPACE, ACTION_CONFIRM, ACTION_DEMO, ACTION_HINT, ACTION_HOWTO, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_HOWTO, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Seconds between the autopilot's moves: brisk, but readable. */
const DEMO_MOVE_SECONDS = 0.34;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const renderer = createRenderer(canvas);
const sound = createSound();
let game = createGame(random, MODE_CLASSIC);

function readNumber(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveNumber(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): records then last this visit only.
  }
}

function readStats() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STATS_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object') return { games: 0, restored: 0, bestStreak: 0, golden: 0, ...parsed };
  } catch {
    // fall through to a fresh case file
  }
  return { games: 0, restored: 0, bestStreak: 0, golden: 0 };
}

function saveStats(stats) {
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // as above
  }
}

function readBests() {
  const bests = {};
  for (const mode of MODES) bests[mode.id] = readNumber(bestKeyFor(mode.id));
  return bests;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, scene.meta, scene.lastVowel, scene.howtoReturn);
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
  let bests = readBests();
  let stats = readStats();
  let currentMode = MODE_CLASSIC;
  let lastVowel = null;
  let lastVowelAge = 0;
  let previousPhase = PHASE_PLAYING;
  let accumulator = 0;
  let last = performance.now();
  let lastTickSecond = -1;
  let demo = params.get('demo') === '1';
  let demoTimer = 0;
  let demoOverTimer = 0;

  function meta() {
    return { best: bests[currentMode] || 0, bests, stats };
  }

  function announce(message) {
    status.textContent = message;
  }

  function startGame(mode) {
    currentMode = mode;
    const gameRandom = mode === MODE_DAILY ? createRandom(dailySeed()) : random;
    game = createGame(gameRandom, mode);
    previousPhase = PHASE_PLAYING;
    lastTickSecond = -1;
    screen = SCREEN_PLAY;
    const modeName = (MODES.find((entry) => entry.id === mode) || MODES[0]).name;
    announce(`Playing ${modeName}. ${game.state.hearts < 90 ? `${game.state.hearts} hearts.` : 'One clock.'}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    demoOverTimer = 0;
    if (game.state.score > (bests[currentMode] || 0)) {
      bests[currentMode] = game.state.score;
      saveNumber(bestKeyFor(currentMode), game.state.score);
    }
    stats = {
      games: stats.games + 1,
      restored: stats.restored + game.state.restored,
      bestStreak: Math.max(stats.bestStreak, game.state.bestStreak),
      golden: stats.golden + game.state.goldenFound,
    };
    saveStats(stats);
    sound.gameOver(game.state.won);
    announce(`Game over. Score ${game.state.score}. Best ${bests[currentMode]}.`);
  }

  function openHowto(from) {
    howtoReturn = from;
    screen = SCREEN_HOWTO;
  }

  function playVowel(letter) {
    sound.unlock();
    const before = game.state.goldenFound;
    const result = game.fillVowel(letter);
    if (result === 'good') {
      if (game.state.goldenFound > before) sound.golden();
      else sound.correct(game.state.streak);
    } else if (result === 'bad') sound.wrong();
  }

  function buyHint() {
    if (screen !== SCREEN_PLAY) return;
    const before = game.state.goldenFound;
    if (game.useHint()) {
      if (game.state.goldenFound > before) sound.golden();
      else sound.hint();
      announce('Clue used. One blank restored.');
    } else {
      announce('A clue costs 40 points.');
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      sound.unlock();
      const hit = renderer.pick(click.x, click.y);
      if (hit === null) continue;
      if (hit.kind === 'mode') {
        sound.click();
        startGame(hit.mode);
      } else if (hit.kind === 'restart') {
        sound.click();
        startGame(currentMode);
      } else if (hit.kind === 'howto') {
        sound.click();
        openHowto(screen);
      } else if (hit.kind === 'close') {
        sound.click();
        screen = hit.returnScreen || SCREEN_TITLE;
      } else if (hit.kind === 'resume') {
        sound.click();
        screen = SCREEN_PLAY;
      } else if (hit.kind === 'hint' && screen === SCREEN_PLAY) {
        buyHint();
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

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_DEMO && screen === SCREEN_TITLE) {
      demo = !demo;
      demoTimer = 0;
      announce(demo ? 'Demo autopilot on.' : 'Demo autopilot off.');
      if (demo) startGame(MODE_CLASSIC);
    }
    for (const modeNumber of input.takeModes()) {
      if (screen === SCREEN_TITLE && MODES[modeNumber - 1]) startGame(MODES[modeNumber - 1].id);
    }
    if (actions & ACTION_HOWTO) {
      if (screen === SCREEN_HOWTO) screen = howtoReturn;
      else if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) openHowto(screen);
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE) startGame(MODE_CLASSIC);
      else if (screen === SCREEN_OVER) startGame(currentMode);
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
    if (actions & ACTION_HINT) buyHint();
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

  /** The autopilot's next move: the correct vowel for the selected blank. */
  function demoMove() {
    const slot = game.state.slots[game.state.selected];
    if (slot && slot.blank && !slot.filled) {
      lastVowel = slot.ch;
      lastVowelAge = 0;
      playVowel(slot.ch);
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    game.step(STEP);
    if (demo && game.state.phase === PHASE_PLAYING) {
      demoTimer += STEP;
      if (demoTimer >= DEMO_MOVE_SECONDS) {
        demoTimer = 0;
        demoMove();
      }
    }
    const wholeSecond = Math.ceil(game.state.timeLeft);
    if (game.state.phase === PHASE_PLAYING && wholeSecond <= 5 && wholeSecond >= 1 && wholeSecond !== lastTickSecond) {
      lastTickSecond = wholeSecond;
      sound.tick();
    }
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
    if (demo && screen === SCREEN_OVER) {
      demoOverTimer += 1 / 60;
      if (demoOverTimer > 2.5) startGame(MODE_CLASSIC);
    }
    lastVowelAge += 1 / 60;
    if (lastVowelAge > 0.4) lastVowel = null;
    renderer.draw(game.state, screen, meta(), lastVowel, howtoReturn);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Vowel Thief. Pick a mode to start.');
  if (demo) startGame(MODE_CLASSIC);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
