export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStepTime = 0;
    this.lastTickTime = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, type = 'sine', duration = 0.14, gainVal = 0.11, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCoin() {
    this.playTone(987.77, 'triangle', 0.1, 0.13, 0);
    this.playTone(1318.51, 'sine', 0.2, 0.15, 0.055);
  }

  playPickup() {
    this.playTone(440, 'sine', 0.075, 0.07, 0);
    this.playTone(587.33, 'triangle', 0.085, 0.07, 0.03);
  }

  playDrop() {
    this.playTone(349.23, 'triangle', 0.08, 0.07, 0);
    this.playTone(261.63, 'sine', 0.085, 0.06, 0.03);
  }

  playStep() {
    const now = performance.now();
    if (now - this.lastStepTime < 260) return;
    this.lastStepTime = now;
    this.playTone(165 + Math.random() * 20, 'sine', 0.04, 0.03, 0);
  }

  playChargeTick(ratio = 0.5) {
    const now = performance.now();
    if (now - this.lastTickTime < 110) return;
    this.lastTickTime = now;
    this.playTone(380 + ratio * 240, 'sine', 0.05, 0.04, 0);
  }

  playPayTick(ratio = 0.5) {
    const now = performance.now();
    if (now - this.lastTickTime < 85) return;
    this.lastTickTime = now;
    this.playTone(520 + ratio * 380, 'triangle', 0.06, 0.06, 0);
  }

  playUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.2, 0.13, i * 0.06);
    });
  }

  playStageUp() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.35, 0.15, i * 0.075);
    });
  }

  playCarChime() {
    this.playTone(587.33, 'sine', 0.11, 0.065, 0);
    this.playTone(440.0, 'sine', 0.15, 0.065, 0.1);
  }
}
