// All sound is synthesized with WebAudio: an engine hum whose pitch follows the
// player's speed, countdown beeps, a boost sweep and a finish jingle. No audio
// files, no network. The context is created on the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 50;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when = 0, type = 'sine', volume = 0.16) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  return {
    /** Call from a user gesture (key/click) so the browser allows sound. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      started = true;
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    /** Engine hum follows speed 0..1; silent on menus. */
    engine(speedRatio, racing) {
      if (!ctx || muted || !started) return;
      const target = racing ? 0.03 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.08);
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, 'square', 0.12);
    },
    boost() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.4);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    },
    spin() {
      beep(180, 0.3, 0, 'sawtooth', 0.12);
      beep(120, 0.35, 0.08, 'sawtooth', 0.1);
    },
    lap() {
      beep(660, 0.12, 0, 'sine', 0.14);
      beep(880, 0.18, 0.12, 'sine', 0.14);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.35, i * 0.14, 'triangle', 0.16));
    },
  };
}
