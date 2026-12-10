/**
 * Motor de Audio Procedural con Web Audio API.
 * Genera efectos de sonido claros y agradables sin depender de archivos externos.
 */
(function () {
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem('supermart_muted') === 'true';
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(value) {
      this.muted = Boolean(value);
      localStorage.setItem('supermart_muted', String(this.muted));
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    _playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.12, gain = 0.14, delay = 0 }) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(vol);
      vol.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playPickup(stackCount = 1) {
      const pitchBoost = Math.min(stackCount, 24) * 14;
      this._playTone({
        freq: 370 + pitchBoost,
        endFreq: 540 + pitchBoost,
        type: 'triangle',
        duration: 0.085,
        gain: 0.12
      });
    }

    playDeliver() {
      this._playTone({
        freq: 320,
        endFreq: 210,
        type: 'sine',
        duration: 0.09,
        gain: 0.13
      });
    }

    playServeItem() {
      this._playTone({
        freq: 587.33,
        endFreq: 783.99,
        type: 'sine',
        duration: 0.09,
        gain: 0.11
      });
    }

    playCash() {
      this._playTone({
        freq: 987.77,
        type: 'sine',
        duration: 0.1,
        gain: 0.14,
        delay: 0
      });
      this._playTone({
        freq: 1318.51,
        type: 'triangle',
        duration: 0.17,
        gain: 0.14,
        delay: 0.055
      });
    }

    playUnlockTick() {
      this._playTone({
        freq: 520,
        endFreq: 610,
        type: 'sine',
        duration: 0.055,
        gain: 0.08
      });
    }

    playUnlockComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._playTone({
          freq: n,
          type: 'triangle',
          duration: 0.2,
          gain: 0.15,
          delay: idx * 0.065
        });
      });
    }

    playUpgrade() {
      this._playTone({
        freq: 440,
        endFreq: 880,
        type: 'triangle',
        duration: 0.19,
        gain: 0.14
      });
    }

    playHire() {
      const notes = [440, 554.37, 659.25];
      notes.forEach((n, idx) => {
        this._playTone({
          freq: n,
          type: 'sine',
          duration: 0.15,
          gain: 0.14,
          delay: idx * 0.06
        });
      });
    }

    playLevelUp() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((n, idx) => {
        this._playTone({
          freq: n,
          type: 'triangle',
          duration: 0.25,
          gain: 0.16,
          delay: idx * 0.075
        });
      });
    }

    playNeedStaffAlert() {
      this._playTone({
        freq: 390,
        endFreq: 330,
        type: 'sine',
        duration: 0.14,
        gain: 0.07
      });
    }

    playCarHorn() {
      this._playTone({
        freq: 460,
        type: 'triangle',
        duration: 0.085,
        gain: 0.075,
        delay: 0
      });
      this._playTone({
        freq: 580,
        type: 'triangle',
        duration: 0.12,
        gain: 0.075,
        delay: 0.1
      });
    }
  }

  window.SoundFX = new SoundManager();
})();
