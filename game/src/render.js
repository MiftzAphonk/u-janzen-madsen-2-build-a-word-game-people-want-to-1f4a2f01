// The Vowel Thief's painter: one canvas, every screen (title, how-to, play, paused,
// game over), drawn from the game state. It also remembers where it put the buttons,
// tiles and blanks, so main.js can ask what a click hit.
import {
  BLITZ_TARGET,
  HINT_COST,
  MODE_BLITZ,
  MODES,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  VOWELS,
} from './config.js';
import { PHRASES } from './phrases.js';
import { PHASE_OVER, PHASE_PLAYING, PHASE_REVEALED } from './thief.js';

const CATEGORY_COUNT = new Set(PHRASES.map((phrase) => phrase.category)).size;

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const INK = '#141824';
const PANEL = '#1d2338';
const PANEL_EDGE = '#39415e';
const CREAM = '#f5edd8';
const GOLD = '#f2c14e';
const GREEN = '#7ee787';
const RED = '#ff7b72';
const MUTED = '#9aa3b2';
const BLUE = '#6ea8fe';

const SLOT_W = 30;
const SLOT_H = 44;
const WORD_GAP = 22;
const BOARD_MAX_W = 1060;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Lay the phrase out as wrapped lines of letter slots, centred on the board. */
function layoutPhrase(state) {
  const words = [];
  let current = [];
  state.slots.forEach((slot, index) => {
    if (slot.ch === ' ') {
      words.push(current);
      current = [];
    } else {
      current.push(index);
    }
  });
  words.push(current);
  const wordWidth = (word) => word.length * SLOT_W;
  const lines = [];
  let line = [];
  let lineWidth = 0;
  for (const word of words) {
    const w = wordWidth(word);
    const extra = line.length === 0 ? w : lineWidth + WORD_GAP + w;
    if (extra > BOARD_MAX_W && line.length > 0) {
      lines.push({ words: line, width: lineWidth });
      line = [word];
      lineWidth = w;
    } else {
      line.push(word);
      lineWidth = extra;
    }
  }
  if (line.length > 0) lines.push({ words: line, width: lineWidth });
  const firstY = 330 - ((lines.length - 1) * (SLOT_H + 18)) / 2;
  const rects = new Map();
  const drawnLines = lines.map((entry, li) => {
    let x = (VIEW_WIDTH - entry.width) / 2;
    const y = firstY + li * (SLOT_H + 18);
    const wordRects = [];
    for (const word of entry.words) {
      for (const index of word) {
        rects.set(index, { x, y: y - SLOT_H / 2, w: SLOT_W, h: SLOT_H });
        x += SLOT_W;
      }
      wordRects.push({ x: x - word.length * SLOT_W, y });
      x += WORD_GAP;
    }
    return { y, width: entry.width };
  });
  return { lines: drawnLines, rects };
}

/** The little masked thief, drawn from shapes. `scale` sizes him; he holds a sack of vowels. */
function drawThief(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Cloak.
  ctx.fillStyle = '#232838';
  ctx.beginPath();
  ctx.moveTo(-52, 78);
  ctx.quadraticCurveTo(-58, -6, -26, -34);
  ctx.lineTo(26, -34);
  ctx.quadraticCurveTo(58, -6, 52, 78);
  ctx.quadraticCurveTo(0, 92, -52, 78);
  ctx.fill();
  ctx.strokeStyle = '#39415e';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Sack of stolen vowels, slung at his side in front of the cloak.
  ctx.save();
  ctx.translate(64, 8);
  ctx.rotate(0.12);
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(30, -24, 24, 12);
  ctx.quadraticCurveTo(20, 32, 0, 32);
  ctx.quadraticCurveTo(-20, 32, -24, 12);
  ctx.quadraticCurveTo(-30, -24, 0, -52);
  ctx.fill();
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#5b4636';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AEIOU', 0, -6);
  ctx.restore();
  // Head and hat.
  ctx.fillStyle = '#e8c39e';
  ctx.beginPath();
  ctx.arc(0, -58, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10131c';
  ctx.beginPath();
  ctx.ellipse(0, -80, 40, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -82);
  ctx.quadraticCurveTo(-22, -118, 0, -118);
  ctx.quadraticCurveTo(22, -118, 24, -82);
  ctx.closePath();
  ctx.fill();
  // Mask.
  ctx.fillStyle = '#10131c';
  roundRect(ctx, -24, -66, 48, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#f5edd8';
  ctx.beginPath();
  ctx.arc(-11, -59, 3, 0, Math.PI * 2);
  ctx.arc(11, -59, 3, 0, Math.PI * 2);
  ctx.fill();
  // Grin.
  ctx.strokeStyle = '#5b4636';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -44, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  /** Hit targets from the last draw: buttons, vowel tiles, blank slots. */
  let hits = { buttons: [], tiles: [], blanks: [] };

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW_WIDTH * dpr;
    canvas.height = VIEW_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function background() {
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    // Faint paper dots, like a detective's case board.
    ctx.fillStyle = 'rgba(245, 237, 216, 0.03)';
    for (let x = 24; x < VIEW_WIDTH; x += 48) {
      for (let y = 24; y < VIEW_HEIGHT; y += 48) ctx.fillRect(x, y, 2, 2);
    }
  }

  function hearts(x, y, count, max) {
    ctx.font = '28px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < max; i += 1) {
      ctx.fillStyle = i < count ? '#ff6b81' : '#39415e';
      ctx.fillText('♥', x + i * 32, y);
    }
  }

  function button(label, x, y, w, h, accent) {
    ctx.fillStyle = accent ? GOLD : PANEL;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = accent ? '#c99a2e' : PANEL_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, 'bold 20px Verdana, sans-serif', accent ? '#141824' : CREAM);
    return { x, y, w, h, label };
  }

  function topBar(state, best) {
    const modeName = (MODES.find((mode) => mode.id === state.mode) || MODES[0]).name;
    if (state.mode === MODE_BLITZ) {
      text(ctx, `${modeName} · PHRASE ${state.restored + 1} · TARGET ${BLITZ_TARGET}`, 60, 40, 'bold 20px Verdana, sans-serif', CREAM, 'left');
    } else {
      text(ctx, `${modeName} · ROUND ${state.roundIndex + 1}/${state.roundsTotal}`, 60, 40, 'bold 20px Verdana, sans-serif', CREAM, 'left');
    }
    text(ctx, `SCORE ${state.score}`, 640, 40, 'bold 22px Verdana, sans-serif', GOLD);
    if (state.mode !== MODE_BLITZ) hearts(1050, 40, state.hearts, 3);
    else text(ctx, `RESTORED ${state.restored}`, 1220, 40, 'bold 18px Verdana, sans-serif', GREEN, 'right');
    text(ctx, `BEST ${best}`, 60, 68, '14px Verdana, sans-serif', MUTED, 'left');
    // Timer bar.
    const frac = Math.max(0, state.timeLeft / state.roundSeconds);
    ctx.fillStyle = '#2a3049';
    roundRect(ctx, 60, 82, 1160, 10, 5);
    ctx.fill();
    ctx.fillStyle = frac < 0.25 ? RED : GOLD;
    if (frac > 0) {
      roundRect(ctx, 60, 82, 1160 * frac, 10, 5);
      ctx.fill();
    }
    text(ctx, `${Math.ceil(state.timeLeft)}s`, 1228, 87, 'bold 14px Verdana, sans-serif', frac < 0.25 ? RED : MUTED, 'right');
  }

  function vowelTiles(state, lastVowel) {
    const tiles = [];
    const size = 84;
    const gap = 18;
    const total = VOWELS.length * size + (VOWELS.length - 1) * gap;
    let x = (VIEW_WIDTH - total) / 2;
    const y = 520;
    for (const letter of VOWELS) {
      const pressed = lastVowel === letter;
      ctx.fillStyle = pressed ? GOLD : PANEL;
      roundRect(ctx, x, y, size, size, 12);
      ctx.fill();
      ctx.strokeStyle = pressed ? '#c99a2e' : PANEL_EDGE;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, letter, x + size / 2, y + size / 2 - 6, 'bold 40px Georgia, serif', pressed ? '#141824' : CREAM);
      text(ctx, letter.toLowerCase(), x + size / 2, y + size - 14, '12px Verdana, sans-serif', pressed ? '#141824' : MUTED);
      tiles.push({ x, y, w: size, h: size, letter });
      x += size + gap;
    }
    return tiles;
  }

  function phraseBoard(state) {
    const { rects } = layoutPhrase(state);
    for (const [index, rect] of rects) {
      const slot = state.slots[index];
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      if (slot.blank) {
        // Tile behind every blank. The golden blank glows gold until it is restored.
        ctx.fillStyle = slot.flash === 'good' ? '#1e4632' : slot.flash === 'bad' ? '#4a2226' : slot.golden && !slot.filled ? '#4d3d14' : PANEL;
        roundRect(ctx, rect.x + 2, rect.y, SLOT_W - 4, SLOT_H, 8);
        ctx.fill();
        if (slot.golden && !slot.filled) {
          ctx.strokeStyle = GOLD;
          ctx.lineWidth = 2;
          roundRect(ctx, rect.x + 2, rect.y, SLOT_W - 4, SLOT_H, 8);
          ctx.stroke();
          text(ctx, '★', cx, rect.y + 9, '11px Verdana, sans-serif', GOLD);
        }
        if (slot.filled) {
          text(ctx, slot.ch, cx, cy + 1, 'bold 30px Georgia, serif', slot.flash === 'good' ? GREEN : slot.golden ? GOLD : CREAM);
        }
        // Underline: gold while it is the one to fill, cream otherwise.
        ctx.strokeStyle = index === state.selected && state.phase === PHASE_PLAYING ? GOLD : '#6b7490';
        ctx.lineWidth = index === state.selected && state.phase === PHASE_PLAYING ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(rect.x + 4, rect.y + SLOT_H - 4);
        ctx.lineTo(rect.x + SLOT_W - 4, rect.y + SLOT_H - 4);
        ctx.stroke();
      } else {
        text(ctx, slot.ch, cx, cy + 1, 'bold 30px Georgia, serif', CREAM);
      }
    }
    // Floating score popups rise off the blank they belong to.
    for (const popupItem of state.popups) {
      const rect = rects.get(popupItem.slot);
      if (!rect) continue;
      const alpha = 1 - popupItem.age / popupItem.life;
      ctx.globalAlpha = alpha;
      text(ctx, popupItem.text, rect.x + rect.w / 2, rect.y - 14 - popupItem.age * 42, 'bold 20px Verdana, sans-serif', popupItem.color);
      ctx.globalAlpha = 1;
    }
    return rects;
  }

  function rulesLines() {
    return [
      'THE THIEF STOLE EVERY VOWEL FROM THESE PHRASES.',
      'Type A E I O U — or click the vowel tiles — to put them back.',
      'Blanks fill in order; click any blank to jump to it.',
      'Right vowel: +10 × streak multiplier. Wrong vowel: −5 seconds.',
      'One ★ GOLDEN blank per phrase pays TRIPLE. Stuck? A clue (C) costs 40 pts.',
      'The clock shrinks every round. Lose all 3 hearts and the thief escapes.',
    ];
  }

  function rulesPanel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', x + 28, y + 30, 'bold 18px Verdana, sans-serif', GOLD, 'left');
    const lines = rulesLines();
    lines.forEach((line, i) => {
      text(ctx, line, x + 28, y + 66 + i * 34, '15px Verdana, sans-serif', CREAM, 'left');
    });
  }

  function drawTitle(state, meta) {
    background();
    drawThief(ctx, 215, 330, 1.15);
    text(ctx, 'THE VOWEL THIEF', 640, 104, 'bold 76px Georgia, serif', GOLD);
    text(ctx, 'He stole every vowel. You are the detective who puts them back.', 640, 156, 'italic 22px Georgia, serif', CREAM);
    text(ctx, `${PHRASES.length} PHRASES · ${CATEGORY_COUNT} CATEGORIES · 3 MODES · GOLDEN VOWELS · CLUES · STREAKS`, 640, 190, 'bold 14px Verdana, sans-serif', BLUE);
    rulesPanel(400, 208, 800, 262);
    hits = { buttons: [], tiles: [], blanks: [] };
    MODES.forEach((mode, i) => {
      const x = 400 + i * 272;
      const best = meta.bests[mode.id] || 0;
      hits.buttons.push({ ...button(mode.name, x, 500, 256, 54, i === 0), kind: 'mode', mode: mode.id });
      text(ctx, mode.blurb, x + 128, 578, '12px Verdana, sans-serif', MUTED);
      if (best > 0) text(ctx, `BEST ${best}`, x + 128, 598, 'bold 12px Verdana, sans-serif', GOLD);
    });
    hits.buttons.push({ ...button('HOW TO PLAY  (H)', 500, 636, 280, 44, false), kind: 'howto' });
    text(ctx, 'Keys 1 2 3 pick a mode · D on this screen runs the demo autopilot · A E I O U fill · C clue · P pause · M mute', 640, 726, '14px Verdana, sans-serif', MUTED);
    if (meta.stats && meta.stats.games > 0) {
      text(ctx, `CASE FILE: ${meta.stats.games} games · ${meta.stats.restored} phrases restored · best streak ${meta.stats.bestStreak}`, 640, 758, '13px Verdana, sans-serif', MUTED);
    }
  }

  function drawHowto(returnScreen) {
    background();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    rulesPanel(190, 150, 900, 330);
    text(ctx, 'CONTROLS', 218, 520, 'bold 18px Verdana, sans-serif', GOLD, 'left');
    const controls = [
      'A E I O U keys — restore the next blank (or the blank you clicked)',
      'Click a vowel tile — same as typing that vowel',
      'Click a blank — jump to it',
      'C — buy a clue: restores the selected blank for 40 points',
      'BACKSPACE — undo the last restored vowel',
      '1 2 3 — pick a mode on the title screen · D — demo autopilot',
      'P — pause · M — mute · H — this panel',
    ];
    controls.forEach((line, i) => {
      text(ctx, line, 218, 548 + i * 27, '15px Verdana, sans-serif', CREAM, 'left');
    });
    hits = { buttons: [], tiles: [], blanks: [] };
    hits.buttons.push({ ...button('BACK  (H)', 520, 726, 240, 48, true), kind: 'close', returnScreen });
  }

  function drawPlay(state, best, lastVowel) {
    background();
    topBar(state, best);
    // Category chip + taunt.
    ctx.fillStyle = PANEL;
    roundRect(ctx, 520, 112, 240, 34, 17);
    ctx.fill();
    text(ctx, state.category, 640, 130, 'bold 15px Verdana, sans-serif', BLUE);
    text(ctx, `“${state.taunt}”`, 640, 168, 'italic 17px Georgia, serif', MUTED);
    if (state.phase === PHASE_REVEALED) {
      text(
        ctx,
        state.timedOut ? 'TIME UP — the thief slips away with the vowels…' : 'PHRASE RESTORED!',
        640,
        218,
        'bold 22px Verdana, sans-serif',
        state.timedOut ? RED : GREEN,
      );
    } else {
      text(ctx, `${filledCountOf(state)} / ${vowelCountOf(state)} vowels restored`, 640, 218, '16px Verdana, sans-serif', MUTED);
    }
    const rects = phraseBoard(state);
    hits = { buttons: [], tiles: [], blanks: [] };
    hits.tiles = vowelTiles(state, lastVowel);
    for (const [index, rect] of rects) {
      if (state.slots[index].blank) hits.blanks.push({ ...rect, index });
    }
    if (state.phase === PHASE_PLAYING) {
      hits.buttons.push({ ...button(`CLUE −${HINT_COST}  (C)`, 1010, 636, 210, 44, false), kind: 'hint' });
    }
    text(ctx, '★ golden blank pays triple · A E I O U to fill · BACKSPACE undo · P pause · H help · M mute', 500, 658, '14px Verdana, sans-serif', MUTED);
    // Streak badge.
    if (state.streak >= 2) {
      ctx.fillStyle = GOLD;
      roundRect(ctx, 1060, 108, 160, 40, 20);
      ctx.fill();
      text(ctx, `STREAK ${state.streak}  ×${state.multiplier}`, 1140, 129, 'bold 15px Verdana, sans-serif', '#141824');
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 12, 20, 0.78)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    text(ctx, 'PAUSED', 640, 330, 'bold 64px Georgia, serif', CREAM);
    text(ctx, 'The thief waits. So do the vowels.', 640, 392, 'italic 20px Georgia, serif', MUTED);
    hits = { buttons: [], tiles: [], blanks: [] };
    hits.buttons.push({ ...button('RESUME  (P)', 460, 440, 360, 60, true), kind: 'resume' });
    hits.buttons.push({ ...button('HOW TO PLAY  (H)', 500, 516, 280, 46, false), kind: 'howto' });
  }

  function drawOver(state, best) {
    background();
    drawThief(ctx, 640, 250, 0.9);
    if (state.won) {
      text(ctx, 'CASE CLOSED!', 640, 400, 'bold 64px Georgia, serif', GOLD);
      text(ctx, 'Every vowel is home. The thief is behind bars.', 640, 452, 'italic 20px Georgia, serif', CREAM);
    } else {
      text(ctx, 'THE THIEF GOT AWAY…', 640, 400, 'bold 56px Georgia, serif', RED);
      text(ctx, 'The vowels are still out there. Hunt him again.', 640, 452, 'italic 20px Georgia, serif', CREAM);
    }
    text(ctx, state.won || state.score > 0 ? stateRank(state) : 'ROOKIE SLEUTH', 640, 500, 'bold 20px Verdana, sans-serif', BLUE);
    text(ctx, `${state.score}`, 640, 566, 'bold 72px Georgia, serif', CREAM);
    text(ctx, 'POINTS', 640, 616, '14px Verdana, sans-serif', MUTED);
    const restoredLine = state.mode === MODE_BLITZ
      ? `${state.restored} phrases restored (target ${BLITZ_TARGET})`
      : `${state.restored} / ${state.roundsTotal} phrases restored`;
    text(
      ctx,
      `${restoredLine}   ·   ${accuracyOf(state)}% accurate   ·   Best ${best}`,
      640,
      652,
      '16px Verdana, sans-serif',
      MUTED,
    );
    text(
      ctx,
      `Best streak ${state.bestStreak}   ·   ★ golden vowels ${state.goldenFound}   ·   clues used ${state.hintsUsed}`,
      640,
      682,
      '16px Verdana, sans-serif',
      MUTED,
    );
    hits = { buttons: [], tiles: [], blanks: [] };
    hits.buttons.push({ ...button('PLAY AGAIN', 460, 712, 360, 56, true), kind: 'restart' });
  }

  function filledCountOf(state) {
    return state.slots.filter((slot) => slot.blank && slot.filled).length;
  }
  function vowelCountOf(state) {
    return state.slots.filter((slot) => slot.blank).length;
  }
  function accuracyOf(state) {
    const total = state.correct + state.wrong;
    return total === 0 ? 100 : Math.round((state.correct / total) * 100);
  }
  function stateRank(state) {
    const score = state.score;
    if (score >= 4500) return 'LEGEND OF LETTERS';
    if (score >= 3500) return 'MASTER LINGUIST';
    if (score >= 2500) return 'VOWEL HUNTER';
    if (score >= 1500) return 'WORD DETECTIVE';
    return 'ROOKIE SLEUTH';
  }

  return {
    draw(state, screen, meta, lastVowel, howtoReturn) {
      const best = typeof meta === 'number' ? meta : meta.best;
      const fullMeta = typeof meta === 'number' ? { best: meta, bests: {}, stats: null } : meta;
      if (screen === SCREEN_TITLE) drawTitle(state, fullMeta);
      else if (screen === SCREEN_HOWTO) drawHowto(howtoReturn);
      else if (screen === SCREEN_PLAY) drawPlay(state, best, lastVowel);
      else if (screen === SCREEN_PAUSED) {
        drawPlay(state, best, lastVowel);
        drawPaused();
      } else if (screen === SCREEN_OVER) drawOver(state, best);
    },
    /** What a click at logical (x, y) hit on the screen just drawn, or null. */
    pick(x, y) {
      for (const tile of hits.tiles) {
        if (x >= tile.x && x <= tile.x + tile.w && y >= tile.y && y <= tile.y + tile.h) {
          return { kind: 'tile', letter: tile.letter };
        }
      }
      for (const blank of hits.blanks) {
        if (x >= blank.x && x <= blank.x + blank.w && y >= blank.y && y <= blank.y + blank.h) {
          return { kind: 'blank', index: blank.index };
        }
      }
      for (const btn of hits.buttons) {
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
          return { kind: btn.kind, returnScreen: btn.returnScreen, mode: btn.mode };
        }
      }
      return null;
    },
  };
}
