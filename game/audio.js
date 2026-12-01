// NEON TIDE — procedural WebAudio sound: no audio files, everything is
// synthesized with oscillators. Silent until the first user gesture, and
// every call is guarded so a missing AudioContext never breaks the game.
export class SoundEngine {
  constructor() {
    this.context = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.muted = false;
  }

  /** Create/resume the context. Call from a user gesture. */
  ensure() {
    try {
      if (!this.context) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        this.context = new Ctor();
      }
      if (this.context.state === 'suspended') void this.context.resume();
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopMusic();
    return this.muted;
  }

  blip(freqFrom, freqTo, seconds, type, volume) {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain).connect(this.context.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: never let it throw into the game loop.
    }
  }

  shoot() {
    this.blip(880, 420, 0.07, 'square', 0.045);
  }

  explode() {
    this.blip(170, 38, 0.28, 'sawtooth', 0.09);
  }

  hit() {
    this.blip(120, 55, 0.22, 'triangle', 0.12);
  }

  powerup() {
    this.blip(523, 523, 0.09, 'sine', 0.08);
    setTimeout(() => this.blip(784, 784, 0.12, 'sine', 0.08), 90);
  }

  waveClear() {
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => this.blip(freq, freq, 0.14, 'sine', 0.08), i * 90);
    });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((freq, i) => {
      setTimeout(() => this.blip(freq, freq * 0.9, 0.22, 'triangle', 0.09), i * 140);
    });
  }

  /** A quiet looping bass line: A minor, one note per step. */
  startMusic() {
    if (!this.context || this.muted || this.musicTimer) return;
    const line = [55, 0, 65.41, 0, 49, 0, 65.41, 0, 55, 0, 82.41, 0, 73.42, 65.41, 49, 0];
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.context) return;
      const freq = line[this.musicStep % line.length];
      this.musicStep += 1;
      if (freq > 0) this.blip(freq, freq, 0.2, 'triangle', 0.05);
    }, 230);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
