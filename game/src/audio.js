// Synthesized WebAudio sounds for Turkey Run — no audio files, everything is
// built from oscillators and filtered noise at run time. The context is
// created on the first user gesture (browsers block audio before that) and
// every call is a no-op until then, so the game never crashes headless.
export function makeAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture (click / key) so sound is allowed. */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime;
    const len = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = context.createBufferSource();
    src.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    filter.Q.value = 1.2;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The turkey's gobble: three fast descending clucks. */
    gobble() {
      if (!ensure() || muted) return;
      [520, 430, 350].forEach((f, i) => {
        setTimeout(() => tone(f, 0.09, 'square', 0.25, f * 0.7), i * 90);
      });
    },
    /** Jump whoosh: noise sweeping up. */
    jump() {
      noise(0.18, 0.3, 500, 2400);
    },
    /** Wing flap: a shorter, softer whoosh. */
    flap() {
      noise(0.12, 0.22, 900, 1800);
    },
    /** Corn pickup: a bright two-note ding. */
    pickup() {
      tone(880, 0.09, 'sine', 0.3);
      setTimeout(() => tone(1318, 0.12, 'sine', 0.3), 70);
    },
    /** Hit: a low thud plus a squawk. */
    hit() {
      tone(140, 0.18, 'sawtooth', 0.4, 60);
      noise(0.12, 0.3, 300, 120);
    },
    /** Caught sting: a short descending minor phrase. */
    caught() {
      [392, 370, 311, 233].forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 'triangle', 0.35), i * 130);
      });
    },
    /** Escaped fanfare: a rising major arpeggio. */
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.25, 'triangle', 0.32), i * 120);
      });
    },
    click() {
      tone(660, 0.06, 'sine', 0.25);
    },
  };
}
