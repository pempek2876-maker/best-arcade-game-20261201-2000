// NEON TIDE — every moving thing: the player skiff, the three enemy kinds,
// bullets, pickups, particles and floating score text. Each class owns its
// own update and draw so the main loop stays a readable list of steps.
import {
  ARENA_MARGIN,
  BULLET_RADIUS,
  BULLET_SPEED,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  ENEMY_BULLET_RADIUS,
  ENEMY_BULLET_SPEED,
  ENEMY_KINDS,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  clamp,
  distance,
  speedFor,
} from './config.js';

export class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = CANVAS_WIDTH / 2;
    this.y = CANVAS_HEIGHT / 2 + 60;
    this.angle = -Math.PI / 2;
    this.radius = PLAYER_RADIUS;
    this.fireCooldown = 0;
    this.invulnerable = 0;
    this.shield = false;
    this.rapidTimer = 0;
    this.alive = true;
  }

  update(dt, input) {
    const move = input.moveVector();
    this.x = clamp(this.x + move.x * PLAYER_SPEED * dt, ARENA_MARGIN, CANVAS_WIDTH - ARENA_MARGIN);
    this.y = clamp(this.y + move.y * PLAYER_SPEED * dt, ARENA_MARGIN, CANVAS_HEIGHT - ARENA_MARGIN);
    this.angle = Math.atan2(input.mouse.y - this.y, input.mouse.x - this.x);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.rapidTimer > 0) this.rapidTimer -= dt;
  }

  draw(ctx, time) {
    if (this.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 14;
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.playerCore;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();
    ctx.restore();
    if (this.shield) {
      ctx.save();
      ctx.strokeStyle = COLORS.shield;
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export class Enemy {
  constructor(kind, x, y, wave) {
    const spec = ENEMY_KINDS[kind];
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.hp = spec.hp;
    this.radius = spec.radius;
    this.score = spec.score;
    this.color = spec.color;
    this.speed = speedFor(kind, wave);
    this.angle = 0;
    this.age = Math.random() * 10;
    this.shootCooldown = 1.4 + Math.random();
    this.zigPhase = Math.random() * Math.PI * 2;
  }

  update(dt, player) {
    this.age += dt;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    if (this.kind === 'drifter') {
      this.x += (dx / dist) * this.speed * dt;
      this.y += (dy / dist) * this.speed * dt;
      this.angle = Math.atan2(dy, dx);
    } else if (this.kind === 'dart') {
      const zig = Math.sin(this.age * 5 + this.zigPhase) * 0.9;
      const px = -dy / dist;
      const py = dx / dist;
      this.x += ((dx / dist) + px * zig) * this.speed * dt;
      this.y += ((dy / dist) + py * zig) * this.speed * dt;
      this.angle = Math.atan2(dy, dx);
    } else {
      // Spitter: close in until ~260px away, then hold range and shoot.
      if (dist > 270) {
        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * this.speed * dt;
      } else if (dist < 200) {
        this.x -= (dx / dist) * this.speed * 0.6 * dt;
        this.y -= (dy / dist) * this.speed * 0.6 * dt;
      }
      this.angle = Math.atan2(dy, dx);
      this.shootCooldown -= dt;
    }
  }

  get wantsToShoot() {
    return this.kind === 'spitter' && this.shootCooldown <= 0;
  }

  resetShootTimer() {
    this.shootCooldown = 2.2 + Math.random() * 0.6;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = this.color;
    if (this.kind === 'drifter') {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.seaTop;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.kind === 'dart') {
      ctx.rotate(this.angle);
      ctx.beginPath();
      ctx.moveTo(this.radius + 4, 0);
      ctx.lineTo(-this.radius, -this.radius * 0.8);
      ctx.lineTo(-this.radius * 0.4, 0);
      ctx.lineTo(-this.radius, this.radius * 0.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.rotate(this.angle);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * this.radius;
        const py = Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.seaTop;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * BULLET_SPEED;
    this.vy = Math.sin(angle) * BULLET_SPEED;
    this.radius = BULLET_RADIUS;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < -20 || this.x > CANVAS_WIDTH + 20 || this.y < -20 || this.y > CANVAS_HEIGHT + 20) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = COLORS.playerCore;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.x - this.vx * 0.02, this.y - this.vy * 0.02);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();
    ctx.restore();
  }
}

export class EnemyBullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * ENEMY_BULLET_SPEED;
    this.vy = Math.sin(angle) * ENEMY_BULLET_SPEED;
    this.radius = ENEMY_BULLET_RADIUS;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < -20 || this.x > CANVAS_WIDTH + 20 || this.y < -20 || this.y > CANVAS_HEIGHT + 20) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.shadowColor = COLORS.enemyBullet;
    ctx.shadowBlur = 10;
    ctx.fillStyle = COLORS.enemyBullet;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class Particle {
  constructor(x, y, color) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 180;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 0.5 + Math.random() * 0.4;
    this.maxLife = this.life;
    this.size = 2 + Math.random() * 3;
    this.color = color;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= dt;
  }

  get dead() {
    return this.life <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class PowerUp {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.radius = 13;
    this.age = 0;
    this.vy = 34;
    this.dead = false;
  }

  get color() {
    if (this.type === 'shield') return COLORS.shield;
    if (this.type === 'rapid') return COLORS.rapid;
    return COLORS.bomb;
  }

  get label() {
    if (this.type === 'shield') return 'S';
    if (this.type === 'rapid') return 'R';
    return 'B';
  }

  update(dt) {
    this.age += dt;
    this.y += this.vy * dt;
    if (this.y > CANVAS_HEIGHT + 20) this.dead = true;
  }

  draw(ctx, time) {
    const bob = Math.sin(time * 4 + this.age) * 3;
    ctx.save();
    ctx.translate(this.x, this.y + bob);
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(6, 18, 31, 0.9)';
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = this.color;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, 0, 1);
    ctx.restore();
  }
}

export class FloatText {
  constructor(x, y, text, color) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.9;
    this.maxLife = 0.9;
  }

  update(dt) {
    this.y -= 34 * dt;
    this.life -= dt;
  }

  get dead() {
    return this.life <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

export function burst(particles, x, y, color, count) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
}

export function near(a, b) {
  return distance(a.x, a.y, b.x, b.y) < a.radius + b.radius;
}
