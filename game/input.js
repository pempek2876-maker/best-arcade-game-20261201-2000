// NEON TIDE — keyboard + mouse state. The game reads this every frame, so
// controls answer in the same frame the player presses them.
import { CANVAS_WIDTH, CANVAS_HEIGHT, clamp } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 - 120, down: false };
    this.pressed = new Set();
    this.onFirstGesture = null;
    this.onKey = null;
    this.boundKeyDown = (event) => this.keyDown(event);
    this.boundKeyUp = (event) => this.keyUp(event);
    this.boundMouseMove = (event) => this.mouseMove(event);
    this.boundMouseDown = (event) => this.mouseDown(event);
    this.boundMouseUp = () => this.mouseUp();
    this.boundBlur = () => this.blur();
  }

  attach() {
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    this.canvas.addEventListener('mousemove', this.boundMouseMove);
    this.canvas.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('blur', this.boundBlur);
  }

  keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      this.pressed.add(event.code);
      if (this.onKey) this.onKey(event.code);
    }
    this.keys.add(event.code);
    if (this.onFirstGesture) this.onFirstGesture();
  }

  keyUp(event) {
    this.keys.delete(event.code);
  }

  mouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = clamp(event.clientX - rect.left, 0, CANVAS_WIDTH);
    this.mouse.y = clamp(event.clientY - rect.top, 0, CANVAS_HEIGHT);
  }

  mouseDown(event) {
    if (event.button === 0) this.mouse.down = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  mouseUp() {
    this.mouse.down = false;
  }

  blur() {
    this.keys.clear();
    this.mouse.down = false;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  /** True once for the frame the key went down, then cleared by the game. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
  }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get firing() {
    return this.mouse.down || this.isDown('Space');
  }
}
