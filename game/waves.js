// NEON TIDE — the wave director: builds each wave's spawn queue from the
// composition table, trickles enemies in from the edges, and reports when
// a wave is fully cleared so the game can pay the clear bonus.
import { randomEdgePoint, spawnInterval, waveComposition } from './config.js';
import { Enemy } from './entities.js';

export class WaveDirector {
  constructor() {
    this.wave = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.betweenWaves = 0;
  }

  startWave(wave) {
    this.wave = wave;
    const mix = waveComposition(wave);
    this.queue = [];
    for (const [kind, count] of Object.entries(mix)) {
      for (let i = 0; i < count; i++) this.queue.push(kind);
    }
    // Shuffle so kinds arrive mixed, not in blocks.
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    this.spawnTimer = 0.4;
    this.betweenWaves = 0;
  }

  update(dt, game) {
    if (this.betweenWaves > 0) {
      this.betweenWaves -= dt;
      if (this.betweenWaves <= 0) this.startWave(this.wave + 1);
      return;
    }
    if (this.queue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = spawnInterval(this.wave);
    const kind = this.queue.shift();
    const point = randomEdgePoint(30);
    // Never spawn on top of the player: pick another edge if too close.
    const dx = point.x - game.player.x;
    const dy = point.y - game.player.y;
    if (Math.hypot(dx, dy) < 220) {
      point.x = (point.x + 480) % 960;
      point.y = (point.y + 300) % 600;
    }
    game.enemies.push(new Enemy(kind, point.x, point.y, this.wave));
  }

  get cleared() {
    return this.queue.length === 0 && this.betweenWaves <= 0;
  }

  beginIntermission(seconds) {
    this.betweenWaves = seconds;
  }

  reset() {
    this.wave = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.betweenWaves = 0;
  }
}
