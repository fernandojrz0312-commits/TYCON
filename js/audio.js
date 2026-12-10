/**
 * Motor de Audio Procedural con Web Audio API.
 * Genera efectos de sonido agradables y ligeros sin depender de archivos MP3/WAV externos.
 */
(function () {
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem('supermart_muted') === 'true';
    }

    /**
     * Inicializa o reanuda el AudioContext tras la primera interacción del usuario.
     */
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

    /**
     * Método auxiliar para sintetizar tonos cortos con envolvente suave.
     */
    _playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.12, gain = 0.15, delay = 0 }) {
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

    /**
     * Sonido al recoger una caja (tono ascendente según altura de la pila).
     */
    playPickup(stackCount = 1) {
      const pitchBoost = Math.min(stackCount, 24) * 14;
      this._playTone({
        freq: 360 + pitchBoost,
        endFreq: 520 + pitchBoost,
        type: 'triangle',
        duration: 0.09,
        gain: 0.13
      });
    }

    /**
     * Sonido suave al depositar mercancía en mostrador o vehículo.
     */
    playDeliver() {
      this._playTone({
        freq: 310,
        endFreq: 190,
        type: 'sine',
        duration: 0.1,
        gain: 0.14
      });
    }

    /**
     * Tintineo doble al recoger fajos de dinero.
     */
    playCash() {
      this._playTone({
        freq: 987.77, // B5
        type: 'sine',
        duration: 0.11,
        gain: 0.14,
        delay: 0
      });
      this._playTone({
        freq: 1318.51, // E6
        type: 'triangle',
        duration: 0.18,
        gain: 0.14,
        delay: 0.055
      });
    }

    /**
     * Pequeño pulso al invertir dinero en un candado.
     */
    playUnlockTick() {
      this._playTone({
        freq: 520,
        endFreq: 600,
        type: 'sine',
        duration: 0.06,
        gain: 0.09
      });
    }

    /**
     * Fanfarria breve al desbloquear una nueva zona.
     */
    playUnlockComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((n, idx) => {
        this._playTone({
          freq: n,
          type: 'triangle',
          duration: 0.22,
          gain: 0.16,
          delay: idx * 0.07
        });
      });
    }

    /**
     * Mejora comprada en el panel o estación.
     */
    playUpgrade() {
      this._playTone({
        freq: 440,
        endFreq: 880,
        type: 'triangle',
        duration: 0.2,
        gain: 0.15
      });
    }

    /**
     * Claxon amigable cuando llega un coche al Auto-Servicio.
     */
    playCarHorn() {
      this._playTone({
        freq: 460,
        type: 'triangle',
        duration: 0.09,
        gain: 0.08,
        delay: 0
      });
      this._playTone({
        freq: 580,
        type: 'triangle',
        duration: 0.13,
        gain: 0.08,
        delay: 0.11
      });
    }
  }

  window.SoundFX = new SoundManager();
})();
