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

  playTone(freq, type = 'sine', duration = 0.15, gainVal = 0.12, delay = 0) {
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
    this.playTone(987.77, 'triangle', 0.11, 0.14, 0);
    this.playTone(1318.51, 'sine', 0.22, 0.16, 0.06);
  }

  playPickup() {
    this.playTone(420, 'sine', 0.08, 0.08, 0);
    this.playTone(580, 'triangle', 0.09, 0.08, 0.035);
  }

  playDrop() {
    this.playTone(340, 'triangle', 0.09, 0.08, 0);
    this.playTone(250, 'sine', 0.09, 0.07, 0.03);
  }

  playStep() {
    const now = performance.now();
    if (now - this.lastStepTime < 260) return;
    this.lastStepTime = now;
    this.playTone(155 + Math.random() * 25, 'sine', 0.045, 0.035, 0);
  }

  playPayTick(progressRatio = 0.5) {
    const now = performance.now();
    if (now - this.lastTickTime < 85) return;
    this.lastTickTime = now;
    const pitch = 440 + progressRatio * 420;
    this.playTone(pitch, 'sine', 0.06, 0.06, 0);
  }

  playUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.22, 0.14, i * 0.065);
    });
  }

  playStageUp() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.38, 0.16, i * 0.08);
    });
  }

  playCarChime() {
    this.playTone(587.33, 'sine', 0.12, 0.07, 0);
    this.playTone(440.0, 'sine', 0.16, 0.07, 0.11);
  }
}
