// NEON TIDE — the game itself: state machine (menu / playing / paused /
// game over), the frame loop, collisions, scoring, combo, bombs, and the
// HUD. The sea, the skiff, the enemies and every effect are drawn on one
// canvas; the score, lives and wave live in the DOM above it so they stay
// crisp at any size.
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  COMBO_FOR_DOUBLE,
  INVULNERABLE_SECONDS,
  MAX_BOMBS,
  MAX_LIVES,
  PLAYER_FIRE_INTERVAL,
  PLAYER_RADIUS,
  POWERUP_DROP_CHANCE,
  RAPID_DURATION_SECONDS,
  RAPID_FIRE_INTERVAL,
  STARTING_BOMBS,
  clamp,
} from './config.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import {
  Bullet,
  EnemyBullet,
  FloatText,
  Player,
  PowerUp,
  burst,
  near,
} from './entities.js';
import { WaveDirector } from './waves.js';

const POWERUP_TYPES = ['shield', 'rapid', 'bomb'];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sound = new SoundEngine();
    this.player = new Player();
    this.director = new WaveDirector();
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.powerups = [];
    this.texts = [];
    this.stars = this.makeStars();
    this.state = 'menu';
    this.score = 0;
    this.best = 0;
    this.lives = MAX_LIVES;
    this.bombs = STARTING_BOMBS;
    this.kills = 0;
    this.combo = 0;
    this.shake = 0;
    this.time = 0;
    this.banner = '';
    this.bannerTimer = 0;
    this.lastFrame = 0;
    this.flash = 0;
    this.input.onFirstGesture = () => {
      this.sound.ensure();
      this.sound.startMusic();
    };
    this.input.onKey = (code) => this.keyPressed(code);
    this.cacheHud();
    this.input.attach();
  }

  cacheHud() {
    this.hudScore = document.getElementById('hud-score');
    this.hudLives = document.getElementById('hud-lives');
    this.hudWave = document.getElementById('hud-wave');
    this.hudCombo = document.getElementById('hud-combo');
    this.hudBombs = document.getElementById('hud-bombs');
    this.hudRapid = document.getElementById('hud-rapid');
    this.menuOverlay = document.getElementById('menu');
    this.overOverlay = document.getElementById('gameover');
    this.overScore = document.getElementById('final-score');
    this.overWave = document.getElementById('final-wave');
    this.overKills = document.getElementById('final-kills');
    this.overBest = document.getElementById('final-best');
    this.bannerEl = document.getElementById('banner');
    this.pausedEl = document.getElementById('paused');
  }

  makeStars() {
    const stars = [];
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < 42; i++) {
        stars.push({
          x: Math.random() * CANVAS_WIDTH,
          y: Math.random() * CANVAS_HEIGHT,
          layer,
          size: 0.8 + layer * 0.8,
          twinkle: Math.random() * Math.PI * 2,
        });
      }
    }
    return stars;
  }

  start() {
    this.updateHud();
    this.showMenu();
    this.lastFrame = performance.now();
    const frame = (now) => {
      const dt = clamp((now - this.lastFrame) / 1000, 0, 0.033);
      this.lastFrame = now;
      this.time += dt;
      this.tick(dt);
      this.draw();
      this.input.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  startGame() {
    this.score = 0;
    this.lives = MAX_LIVES;
    this.bombs = STARTING_BOMBS;
    this.kills = 0;
    this.combo = 0;
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.powerups = [];
    this.texts = [];
    this.player.reset();
    this.director.reset();
    this.state = 'playing';
    this.hideOverlays();
    this.setBanner(`WAVE 1 — GOOD LUCK`, 1.6);
    this.director.startWave(1);
    this.sound.ensure();
    this.sound.startMusic();
    this.updateHud();
  }

  keyPressed(code) {
    if (code === 'Enter' || code === 'Space') {
      if (this.state === 'menu') this.startGame();
      else if (this.state === 'over') this.startGame();
    }
    if (code === 'KeyR' && (this.state === 'over' || this.state === 'playing')) this.startGame();
    if (code === 'KeyP' && this.state === 'playing') this.pause();
    else if (code === 'KeyP' && this.state === 'paused') this.resume();
    if (code === 'KeyB' && this.state === 'playing') this.useBomb();
    if (code === 'KeyM') {
      const muted = this.sound.toggleMute();
      this.setBanner(muted ? 'SOUND OFF' : 'SOUND ON', 0.9);
    }
  }

  pause() {
    this.state = 'paused';
    this.pausedEl.classList.remove('hidden');
    this.sound.stopMusic();
  }

  resume() {
    this.state = 'playing';
    this.pausedEl.classList.add('hidden');
    this.sound.startMusic();
  }

  showMenu() {
    this.state = 'menu';
    this.menuOverlay.classList.remove('hidden');
    this.overOverlay.classList.add('hidden');
  }

  hideOverlays() {
    this.menuOverlay.classList.add('hidden');
    this.overOverlay.classList.add('hidden');
    this.pausedEl.classList.add('hidden');
  }

  setBanner(text, seconds) {
    this.banner = text;
    this.bannerTimer = seconds;
    this.bannerEl.textContent = text;
    this.bannerEl.classList.remove('hidden');
  }

  useBomb() {
    if (this.bombs <= 0 || this.enemies.length === 0) return;
    this.bombs -= 1;
    this.flash = 0.35;
    this.sound.explode();
    for (const enemy of this.enemies) {
      this.addScore(enemy.score, enemy.x, enemy.y, true);
      burst(this.particles, enemy.x, enemy.y, enemy.color, 10);
      this.kills += 1;
    }
    this.enemies = [];
    this.enemyBullets = [];
    this.combo = 0;
    this.setBanner('TIDE BOMB!', 1.0);
    this.updateHud();
  }

  addScore(base, x, y, silent) {
    const doubled = this.combo >= COMBO_FOR_DOUBLE;
    const gained = doubled ? base * 2 : base;
    this.score += gained;
    if (!silent) this.texts.push(new FloatText(x, y, `+${gained}`, doubled ? COLORS.rapid : COLORS.text));
  }

  dropPowerup(x, y) {
    if (Math.random() >= POWERUP_DROP_CHANCE) return;
    const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    this.powerups.push(new PowerUp(x, y, type));
  }

  applyPowerup(type) {
    this.sound.powerup();
    if (type === 'shield') {
      this.player.shield = true;
      this.setBanner('SHIELD UP — ONE FREE HIT', 1.4);
    } else if (type === 'rapid') {
      this.player.rapidTimer = RAPID_DURATION_SECONDS;
      this.setBanner('RAPID FIRE — 8s', 1.4);
    } else if (type === 'bomb') {
      if (this.bombs < MAX_BOMBS) {
        this.bombs += 1;
        this.setBanner('BOMB +1  (press B)', 1.4);
      } else {
        this.addScore(50, this.player.x, this.player.y - 30, false);
        this.setBanner('BOMBS FULL — +50', 1.2);
      }
    }
    this.updateHud();
  }

  damagePlayer() {
    if (this.player.invulnerable > 0 || this.state !== 'playing') return;
    if (this.player.shield) {
      this.player.shield = false;
      this.player.invulnerable = INVULNERABLE_SECONDS;
      this.sound.hit();
      this.flash = 0.2;
      this.combo = 0;
      this.setBanner('SHIELD DOWN!', 1.0);
      this.updateHud();
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.player.invulnerable = INVULNERABLE_SECONDS;
    this.shake = 0.45;
    this.flash = 0.3;
    this.sound.hit();
    burst(this.particles, this.player.x, this.player.y, COLORS.player, 18);
    this.updateHud();
    if (this.lives <= 0) this.gameOver();
  }

  gameOver() {
    this.state = 'over';
    this.best = Math.max(this.best, this.score);
    this.sound.gameOver();
    this.sound.stopMusic();
    this.overScore.textContent = String(this.score);
    this.overWave.textContent = String(Math.max(1, this.director.wave));
    this.overKills.textContent = String(this.kills);
    this.overBest.textContent = String(this.best);
    this.overOverlay.classList.remove('hidden');
  }

  tick(dt) {
    if (this.state === 'playing') this.tickPlaying(dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerEl.classList.add('hidden');
    }
    if (this.shake > 0) this.shake -= dt;
    if (this.flash > 0) this.flash -= dt;
    for (const particle of this.particles) particle.update(dt);
    this.particles = this.particles.filter((p) => !p.dead);
    for (const text of this.texts) text.update(dt);
    this.texts = this.texts.filter((t) => !t.dead);
  }

  tickPlaying(dt) {
    this.player.update(dt, this.input);
    if (this.input.firing && this.player.fireCooldown <= 0) {
      const interval = this.player.rapidTimer > 0 ? RAPID_FIRE_INTERVAL : PLAYER_FIRE_INTERVAL;
      this.player.fireCooldown = interval;
      const noseX = this.player.x + Math.cos(this.player.angle) * (PLAYER_RADIUS + 8);
      const noseY = this.player.y + Math.sin(this.player.angle) * (PLAYER_RADIUS + 8);
      this.bullets.push(new Bullet(noseX, noseY, this.player.angle));
      this.sound.shoot();
    }
    this.director.update(dt, this);
    for (const enemy of this.enemies) {
      enemy.update(dt, this.player);
      if (enemy.wantsToShoot) {
        enemy.resetShootTimer();
        const angle = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
        this.enemyBullets.push(new EnemyBullet(enemy.x, enemy.y, angle));
      }
    }
    for (const bullet of this.bullets) bullet.update(dt);
    for (const bullet of this.enemyBullets) bullet.update(dt);
    for (const powerup of this.powerups) powerup.update(dt, this.time);
    this.collide();
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.enemyBullets = this.enemyBullets.filter((b) => !b.dead);
    this.powerups = this.powerups.filter((p) => !p.dead);
    if (this.director.cleared && this.enemies.length === 0) {
      const bonus = 100 * this.director.wave;
      this.score += bonus;
      this.setBanner(`WAVE ${this.director.wave} CLEAR  +${bonus}`, 1.6);
      this.sound.waveClear();
      this.director.beginIntermission(1.6);
      this.updateHud();
    }
  }

  collide() {
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0) continue;
        if (near(bullet, enemy)) {
          bullet.dead = true;
          enemy.hp -= 1;
          burst(this.particles, bullet.x, bullet.y, enemy.color, 4);
          if (enemy.hp <= 0) {
            this.combo += 1;
            this.kills += 1;
            this.addScore(enemy.score, enemy.x, enemy.y, false);
            burst(this.particles, enemy.x, enemy.y, enemy.color, 16);
            this.sound.explode();
            this.dropPowerup(enemy.x, enemy.y);
          }
          break;
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    for (const enemy of this.enemies) {
      if (near(enemy, this.player)) {
        this.damagePlayer();
        enemy.hp = 0;
        burst(this.particles, enemy.x, enemy.y, enemy.color, 14);
        break;
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    for (const bullet of this.enemyBullets) {
      if (!bullet.dead && near(bullet, this.player)) {
        bullet.dead = true;
        this.damagePlayer();
      }
    }
    for (const powerup of this.powerups) {
      if (!powerup.dead && near(powerup, this.player)) {
        powerup.dead = true;
        this.applyPowerup(powerup.type);
      }
    }
  }

  updateHud() {
    this.hudScore.textContent = String(this.score);
    this.hudWave.textContent = `WAVE ${Math.max(1, this.director.wave)}`;
    let hearts = '';
    for (let i = 0; i < MAX_LIVES; i++) hearts += i < this.lives ? '♥' : '♡';
    this.hudLives.textContent = hearts;
    this.hudCombo.textContent = this.combo >= COMBO_FOR_DOUBLE ? `COMBO ×2  (${this.combo})` : this.combo >= 3 ? `COMBO ${this.combo}` : '';
    this.hudBombs.textContent = `BOMB ×${this.bombs}`;
    const rapidLeft = this.player.rapidTimer > 0 ? this.player.rapidTimer : 0;
    this.hudRapid.style.width = `${(rapidLeft / RAPID_DURATION_SECONDS) * 100}%`;
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake * 22, (Math.random() - 0.5) * this.shake * 22);
    }
    this.drawSea(ctx);
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'over') {
      for (const powerup of this.powerups) powerup.draw(ctx, this.time);
      for (const enemy of this.enemies) enemy.draw(ctx);
      for (const bullet of this.bullets) bullet.draw(ctx);
      for (const bullet of this.enemyBullets) bullet.draw(ctx);
      if (this.state !== 'over') this.player.draw(ctx, this.time);
      for (const particle of this.particles) particle.draw(ctx);
      for (const text of this.texts) text.draw(ctx);
    }
    ctx.restore();
    if (this.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, this.flash);
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    }
    if (this.state === 'playing' || this.state === 'paused') this.updateHud();
  }

  drawSea(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    gradient.addColorStop(0, COLORS.seaTop);
    gradient.addColorStop(1, COLORS.seaBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    for (const star of this.stars) {
      const drift = (this.time * (4 + star.layer * 7)) % CANVAS_WIDTH;
      const x = (star.x - drift + CANVAS_WIDTH) % CANVAS_WIDTH;
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 1.5 + star.twinkle));
      ctx.save();
      ctx.globalAlpha = alpha * (0.55 + star.layer * 0.25);
      ctx.fillStyle = '#bfe9ff';
      ctx.fillRect(x, star.y, star.size, star.size);
      ctx.restore();
    }
    ctx.save();
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
      const baseY = 150 + row * 150;
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.16 + row * 0.05})`;
      ctx.beginPath();
      for (let x = 0; x <= CANVAS_WIDTH; x += 12) {
        const y = baseY + Math.sin(x / 90 + this.time * (0.7 + row * 0.25) + row * 2) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  snapshot() {
    return {
      state: this.state,
      score: this.score,
      wave: this.director.wave,
      lives: this.lives,
      bombs: this.bombs,
      kills: this.kills,
      combo: this.combo,
      enemies: this.enemies.map((e) => ({ kind: e.kind, x: Math.round(e.x), y: Math.round(e.y) })),
      player: { x: Math.round(this.player.x), y: Math.round(this.player.y) },
      bullets: this.bullets.length,
    };
  }

  /** Test hook: jump to a wave with a live player (used for screenshots). */
  debugSetWave(wave) {
    if (this.state !== 'playing') this.startGame();
    this.enemies = [];
    this.enemyBullets = [];
    this.director.reset();
    this.director.startWave(wave);
    this.player.x = CANVAS_WIDTH / 2;
    this.player.y = CANVAS_HEIGHT / 2 + 60;
    this.updateHud();
  }

  /** Test hook: end the run with a set score, to stage the game-over screen. */
  debugGameOver(score, wave) {
    if (this.state !== 'playing') this.startGame();
    this.score = score;
    this.kills = Math.floor(score / 12);
    this.director.wave = wave;
    this.lives = 0;
    this.updateHud();
    this.gameOver();
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.NEON_TIDE = {
  game,
  start: () => game.startGame(),
  state: () => game.snapshot(),
  setWave: (wave) => game.debugSetWave(wave),
  forceGameOver: (score, wave) => game.debugGameOver(score, wave),
};
document.getElementById('menu').addEventListener('click', () => game.startGame());
document.getElementById('restart-btn').addEventListener('click', () => game.startGame());
game.start();
