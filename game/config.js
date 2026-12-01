// NEON TIDE — shared tuning constants (one place, so balancing is a single edit).
export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 600;
export const ARENA_MARGIN = 26;

export const PLAYER_RADIUS = 14;
export const PLAYER_SPEED = 270;
export const PLAYER_FIRE_INTERVAL = 0.16;
export const RAPID_FIRE_INTERVAL = 0.07;
export const RAPID_DURATION_SECONDS = 8;
export const BULLET_SPEED = 540;
export const BULLET_RADIUS = 4;
export const ENEMY_BULLET_SPEED = 150;
export const ENEMY_BULLET_RADIUS = 5;
export const MAX_LIVES = 3;
export const MAX_BOMBS = 2;
export const STARTING_BOMBS = 1;
export const COMBO_FOR_DOUBLE = 5;
export const POWERUP_DROP_CHANCE = 0.18;
export const INVULNERABLE_SECONDS = 1.5;

export const SCORE = { drifter: 10, dart: 25, spitter: 50 };

export const COLORS = {
  seaTop: '#06121f',
  seaBottom: '#0a2438',
  player: '#22d3ee',
  playerCore: '#e0faff',
  drifter: '#f472b6',
  dart: '#facc15',
  spitter: '#fb923c',
  enemyBullet: '#f87171',
  shield: '#34d399',
  rapid: '#facc15',
  bomb: '#f472b6',
  particle: '#67e8f9',
  text: '#e8f6ff',
  dim: '#7fb3c8',
};

export const ENEMY_KINDS = {
  drifter: { hp: 1, speed: 58, radius: 16, score: SCORE.drifter, color: COLORS.drifter },
  dart: { hp: 1, speed: 138, radius: 12, score: SCORE.dart, color: COLORS.dart },
  spitter: { hp: 2, speed: 46, radius: 15, score: SCORE.spitter, color: COLORS.spitter },
};

/** How many enemies a wave fields, and of which kinds. */
export function waveComposition(wave) {
  const drifters = 3 + wave * 2;
  const darts = wave >= 2 ? wave : 0;
  const spitters = wave >= 3 ? Math.floor(wave / 2) : 0;
  return { drifter: drifters, dart: darts, spitter: spitters };
}

/** Seconds between spawns inside a wave (faster waves spawn faster). */
export function spawnInterval(wave) {
  return Math.max(0.32, 1.05 - wave * 0.06);
}

/** Enemy speed grows a little every wave. */
export function speedFor(kind, wave) {
  return ENEMY_KINDS[kind].speed + wave * 4;
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function randomEdgePoint(margin) {
  const side = Math.floor(Math.random() * 4);
  if (side === 0) return { x: Math.random() * CANVAS_WIDTH, y: margin };
  if (side === 1) return { x: Math.random() * CANVAS_WIDTH, y: CANVAS_HEIGHT - margin };
  if (side === 2) return { x: margin, y: Math.random() * CANVAS_HEIGHT };
  return { x: CANVAS_WIDTH - margin, y: Math.random() * CANVAS_HEIGHT };
}
