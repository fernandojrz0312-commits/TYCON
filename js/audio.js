export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  playTone(freq, endFreq, duration, type = 'sine', gainPeak = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null && endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPickup() {
    this.playTone(360, 560, 0.09, 'triangle', 0.07, 0);
  }

  playStock() {
    this.playTone(440, 660, 0.11, 'sine', 0.08, 0);
  }

  playSale() {
    this.playTone(880, 1174, 0.12, 'triangle', 0.08, 0);
    this.playTone(1174, 1568, 0.16, 'sine', 0.08, 0.08);
  }

  playCashCollect() {
    this.playTone(587, 880, 0.09, 'sine', 0.08, 0);
    this.playTone(880, 1318, 0.14, 'triangle', 0.08, 0.06);
  }

  playUpgrade() {
    this.playTone(392, 523, 0.11, 'triangle', 0.09, 0);
    this.playTone(523, 659, 0.12, 'triangle', 0.09, 0.09);
    this.playTone(659, 784, 0.18, 'sine', 0.1, 0.18);
  }

  playError() {
    this.playTone(210, 145, 0.16, 'sawtooth', 0.06, 0);
  }
}
