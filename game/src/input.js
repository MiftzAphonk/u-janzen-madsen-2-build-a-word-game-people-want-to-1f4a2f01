// Keyboard and mouse input, translated into the game's own language: actions
// (confirm, pause, how-to, mute, backspace), typed vowels, and clicks in the
// canvas's logical coordinates. The renderer decides what a click hit.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HOWTO = 4;
export const ACTION_MUTE = 8;
export const ACTION_BACKSPACE = 16;
export const ACTION_HINT = 32;
export const ACTION_DEMO = 64;

export function createInput(canvas) {
  let actions = 0;
  const vowels = [];
  const clicks = [];
  const modes = [];

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toUpperCase();
    if (key === ' ' || key === 'ARROWUP' || key === 'ARROWDOWN') event.preventDefault();
    if (key === ' ' || key === 'ENTER') actions |= ACTION_CONFIRM;
    else if (key === 'P' || key === 'ESCAPE') actions |= ACTION_PAUSE;
    else if (key === 'H' || key === '?') actions |= ACTION_HOWTO;
    else if (key === 'M') actions |= ACTION_MUTE;
    else if (key === 'BACKSPACE') actions |= ACTION_BACKSPACE;
    else if (key === 'C') actions |= ACTION_HINT;
    else if (key === 'D') actions |= ACTION_DEMO;
    else if (key === '1' || key === '2' || key === '3') modes.push(Number(key));
    else if (['A', 'E', 'I', 'O', 'U'].includes(key)) vowels.push(key);
  });

  canvas.addEventListener('mousedown', (event) => {
    clicks.push(toLogical(event));
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeVowels() {
      return vowels.splice(0, vowels.length);
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    takeModes() {
      return modes.splice(0, modes.length);
    },
  };
}
