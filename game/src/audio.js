// All sound is synthesized with WebAudio: no audio files, no network. The context is
// created on the first user gesture (browsers block sound before that), and every effect is a
// short oscillator or filtered-noise burst, so the game stays silent until it is played.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  /** Deterministic noise source: a tiny LCG, so no Math.random anywhere in the game. */
  let noiseSeed = 123456789;

  function nextNoise() {
    noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) | 0;
    return (noiseSeed >>> 0) / 4294967296;
  }

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContext === undefined) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (when ?? 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, freq, when) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (when ?? 0);
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = nextNoise() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + dur + 0.05);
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
    plant() {
      tone(520, 0.12, 'sine', 0.5, 0, 760);
    },
    water() {
      noise(0.35, 0.4, 900, 0);
      tone(300, 0.2, 'sine', 0.2, 0.05, 180);
    },
    harvest() {
      tone(660, 0.12, 'triangle', 0.5, 0);
      tone(880, 0.18, 'triangle', 0.5, 0.09);
    },
    coin() {
      tone(990, 0.1, 'square', 0.25, 0);
      tone(1320, 0.16, 'square', 0.25, 0.08);
    },
    buy() {
      tone(440, 0.1, 'triangle', 0.4, 0, 560);
    },
    error() {
      tone(160, 0.18, 'sawtooth', 0.3, 0, 110);
    },
    levelUp() {
      tone(523, 0.12, 'triangle', 0.45, 0);
      tone(659, 0.12, 'triangle', 0.45, 0.1);
      tone(784, 0.2, 'triangle', 0.45, 0.2);
    },
    dayEnd() {
      tone(392, 0.14, 'triangle', 0.4, 0);
      tone(523, 0.14, 'triangle', 0.4, 0.12);
      tone(659, 0.22, 'triangle', 0.4, 0.24);
    },
    wilt() {
      tone(220, 0.25, 'sawtooth', 0.2, 0, 140);
    },
    gameOver() {
      tone(392, 0.2, 'triangle', 0.4, 0);
      tone(330, 0.2, 'triangle', 0.4, 0.18);
      tone(262, 0.4, 'triangle', 0.4, 0.36);
    },
  };
}
