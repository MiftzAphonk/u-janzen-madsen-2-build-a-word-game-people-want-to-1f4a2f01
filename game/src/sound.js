// Tiny sounds, synthesized with WebAudio — no audio files, no network. A short blip
// for a correct vowel, a low buzz for a wrong one, a little arpeggio when a round is
// solved. Created lazily on the first user gesture, so browsers never complain.
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') void context.resume();
    return context;
  }

  /** Play one oscillator note: frequency in Hz, seconds long, 'sine' or 'square'. */
  function note(freq, seconds, type, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() {
      note(660, 0.06, 'sine');
    },
    correct() {
      note(523.25, 0.09, 'sine');
      note(783.99, 0.12, 'sine', 0.07);
    },
    wrong() {
      note(160, 0.22, 'square');
    },
    roundDone() {
      note(523.25, 0.1, 'sine');
      note(659.25, 0.1, 'sine', 0.09);
      note(783.99, 0.16, 'sine', 0.18);
    },
    gameOver(win) {
      if (win) {
        note(523.25, 0.12, 'sine');
        note(659.25, 0.12, 'sine', 0.11);
        note(783.99, 0.12, 'sine', 0.22);
        note(1046.5, 0.24, 'sine', 0.33);
      } else {
        note(392, 0.18, 'sine');
        note(311.13, 0.18, 'sine', 0.16);
        note(233.08, 0.3, 'sine', 0.32);
      }
    },
  };
}
