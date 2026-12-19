// audio.js — procedural WebAudio: engine hum, ring chime, thud. No audio files.

export function createAudioEngine() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(start + seconds + 0.02);
  }

  return {
    ensureStarted,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    updateEngine(throttle, speed, flying) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 52 + throttle * 88 + speed * 0.25;
      engineGain.gain.value = flying ? 0.018 + throttle * 0.05 : 0;
    },
    ringChime(combo = 1) { tone(740 + combo * 60, 0.35); tone(1180 + combo * 60, 0.5, 'sine', 0.12, 0.07); },
    deliveryBell() { tone(523, 0.4, 'triangle', 0.18); tone(784, 0.55, 'triangle', 0.16, 0.12); },
    thud() { tone(70, 0.4, 'sine', 0.3); tone(46, 0.55, 'triangle', 0.24, 0.03); },
    stallWarning() { tone(980, 0.14, 'square', 0.05); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.16, i * 0.13)); },
  };
}
