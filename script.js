"use strict";

class GondolaPyrometerGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.lastTime = 0;
    this.elapsed = 0;
    this.isRunning = false;

    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false };

    // Basic gondola state
    this.gondola = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      swayAngle: 0,
      temperature: 295.15, // Kelvin
    };

    this._onResize = this.resize.bind(this);
    this._onKeyDown = (e) => this.keys.add(e.code);
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
    };
    this._onPointerDown = () => {
      this.pointer.down = true;
    };
    this._onPointerUp = () => {
      this.pointer.down = false;
    };
    this._loop = this.loop.bind(this);
  }

  init() {
    this.resize();
    this.gondola.x = this.width * 0.5;
    this.gondola.y = this.height * 0.45;

    window.addEventListener("resize", this._onResize);
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    this.canvas.addEventListener("pointermove", this._onPointerMove);
    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);

    this.isRunning = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this._loop);
  }

  resize() {
    const container = this.canvas.parentElement;
    const rect = container.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  loop(timestamp) {
    if (!this.isRunning) return;

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;
    this.elapsed += dt;

    this.update(dt);
    this.render();

    requestAnimationFrame(this._loop);
  }

  update(dt) {
    const speed = 220;
    let ax = 0;
    let ay = 0;

    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) ax -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) ax += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) ay -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) ay += 1;

    this.gondola.vx = ax * speed;
    this.gondola.vy = ay * speed;

    this.gondola.x = Math.max(40, Math.min(this.width - 40, this.gondola.x + this.gondola.vx * dt));
    this.gondola.y = Math.max(60, Math.min(this.height - 60, this.gondola.y + this.gondola.vy * dt));
    this.gondola.swayAngle = Math.sin(this.elapsed * 2) * 0.06 + (ax * -0.08);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Background sky gradient
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, "#0b0e14");
    bg.addColorStop(0.6, "#161d2b");
    bg.addColorStop(1, "#2a1b18");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Draw cable line
    ctx.strokeStyle = "rgba(180, 200, 220, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, this.gondola.y - 36);
    ctx.lineTo(this.width, this.gondola.y - 36);
    ctx.stroke();

    // Draw gondola
    ctx.save();
    ctx.translate(this.gondola.x, this.gondola.y);
    ctx.rotate(this.gondola.swayAngle);

    // Hanger
    ctx.strokeStyle = "#8fa3bf";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(0, -12);
    ctx.stroke();

    // Cabin
    ctx.fillStyle = "#e07a38";
    ctx.strokeStyle = "#ffd199";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -12, 48, 28, 6);
    ctx.fill();
    ctx.stroke();

    // Window
    ctx.fillStyle = "#9be7ff";
    ctx.fillRect(-14, -6, 28, 12);
    ctx.restore();

    // HUD
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText("GONDOLA PYROMETER", 24, 36);

    ctx.fillStyle = "rgba(255, 209, 153, 0.85)";
    ctx.font = "13px monospace";
    ctx.fillText(`TEMP: ${this.gondola.temperature.toFixed(1)} K  |  WASD / Arrows to move`, 24, 58);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const game = new GondolaPyrometerGame(canvas);
  game.init();
});
