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
    this.screen = "main"; // "main" | "menu" | "instructions" | "credits" | "playing"
    this.isPaused = false;
    this.soundEnabled = true;
    this.gameOver = false;
    this.gameWon = false;
    this.gameOverReason = "";
    this.uiButtons = [];

    // Five-level progression & localStorage persistence
    this.levelMeta = [
      { id: 1, name: "Calm Mountain Route", difficulty: "EASY", color: "#4ade80" },
      { id: 2, name: "Industrial Cable Route", difficulty: "NORMAL", color: "#38bdf8" },
      { id: 3, name: "Stormy Summit", difficulty: "HARD", color: "#facc15" },
      { id: 4, name: "Frozen Kiln Network", difficulty: "EXPERT", color: "#fb923c" },
      { id: 5, name: "Ultimate Pyrometer Challenge", difficulty: "EXTREME", color: "#ef4444" },
    ];
    this.unlockedLevel = 1;
    this.completedLevels = [];
    this.levelCardBounds = [];
    this.endScreenButtons = [];
    this.loadProgress();

    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false };

    // Playable character operating the pyrometer station
    this.activationCount = 0;
    this.level = 1;
    this.levelName = "Calm Mountain Route";
    this.levelActivations = 0;
    this.objectiveTarget = 4;
    this.timeRemaining = 90;
    this.reversalsEnabled = false;
    this.reversalInterval = 3;
    this.coreSensitivity = 1.0;
    this.tempDriftRate = 1.0;
    this.gondolaSpeed = 0.35;
    this.stationCount = 1;
    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      speed: 240,
      width: 28,
      height: 44,
      facing: 1,
      walkCycle: 0,
      isMoving: false,
    };

    // Player gondola state
    this.gondola = {
      t: 0.45, // normalized position along main cable (0..1)
      yOffset: 0,
      vx: 0,
      swayAngle: 0,
      temperature: 1142.5, // Kelvin
      targetTemp: 1150.0,
      score: 1250,
    };

    // Multiple overhead cable lines with animated gondola cabins
    this.cableLines = [
      {
        yBase: 0.22,
        sag: 0.05,
        slope: 0.04,
        color: "rgba(203, 213, 225, 0.35)",
        width: 1.5,
        scale: 0.65,
        cabins: [
          { t: 0.15, speed: 0.032, color: "#3b82f6" },
          { t: 0.58, speed: 0.032, color: "#06b6d4" },
          { t: 0.88, speed: 0.032, color: "#6366f1" },
        ],
      },
      {
        yBase: 0.32,
        sag: 0.07,
        slope: -0.05,
        color: "rgba(226, 232, 240, 0.6)",
        width: 2.2,
        scale: 0.85,
        cabins: [
          { t: 0.24, speed: -0.04, color: "#10b981" },
          { t: 0.72, speed: -0.04, color: "#14b8a6" },
        ],
      },
    ];

    // Lightweight snowfall particles (pre-allocated for performance)
    this.snowflakes = Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.2,
      vy: 0.04 + Math.random() * 0.06,
      vx: -0.015 + Math.random() * 0.03,
      alpha: 0.35 + Math.random() * 0.5,
    }));

    // Multiple conveyor lanes transporting colored filament components
    this.conveyorLanes = [
      {
        xRatio: 0.12,
        wRatio: 0.36,
        yOffset: -26,
        dir: 1,
        targetDir: 1,
        speed: 0.16,
        scroll: 0,
        items: [
          { offset: 0.1, colorId: "red", active: true },
          { offset: 0.42, colorId: "blue", active: true },
          { offset: 0.74, colorId: "yellow", active: true },
        ],
      },
      {
        xRatio: 0.12,
        wRatio: 0.36,
        yOffset: 2,
        dir: -1,
        targetDir: -1,
        speed: 0.13,
        scroll: 0,
        items: [
          { offset: 0.22, colorId: "yellow", active: true },
          { offset: 0.56, colorId: "red", active: true },
          { offset: 0.88, colorId: "blue", active: true },
        ],
      },
    ];

    // Smoke & ember particles
    this.particles = [];
    this.clouds = [
      { x: 0.15, y: 0.18, scale: 1.0, speed: 0.008 },
      { x: 0.55, y: 0.12, scale: 1.3, speed: 0.005 },
      { x: 0.82, y: 0.22, scale: 0.85, speed: 0.011 },
    ];

    // Cable-sheave pyrometer filament channels
    this.filamentChannels = [
      { id: "red", label: "RED", key: "1", color: "#ef4444", glow: "rgba(239, 68, 68, 0.75)" },
      { id: "blue", label: "BLUE", key: "2", color: "#3b82f6", glow: "rgba(59, 130, 246, 0.75)" },
      { id: "yellow", label: "YELLOW", key: "3", color: "#eab308", glow: "rgba(234, 179, 8, 0.75)" },
    ];
    this.activeChannelIndex = 0;

    // Industrial kiln zones with target filament colors, temperature tracking & fragile cores
    this.kilnZones = [
      { xRatio: 0.54, width: 76, height: 110, targetColor: "red", temp: 1140, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
      { xRatio: 0.68, width: 84, height: 125, targetColor: "blue", temp: 1110, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
      { xRatio: 0.82, width: 74, height: 105, targetColor: "yellow", temp: 1170, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
    ];

    // Dynamic mountain crosswind state
    this.wind = {
      dir: 1, // 1 = right, -1 = left
      strength: 0.25, // 0..1
      targetStrength: 0.25,
      gustTimer: 6,
    };

    // Visual feedback for correct & incorrect matches
    this.feedbackPopups = [];
    this.stationFlash = { color: null, timer: 0 };
    this.channelPillBounds = [];
    this.levelFlash = 0;
    this.warnCooldown = 0;
    this.beamCooldown = 0;

    // Web Audio API Arcade Sound Engine
    this.audioCtx = null;
    this._onResize = this.resize.bind(this);
    this._onKeyDown = (e) => {
      this.unlockAudio();
      this.keys.add(e.code);
      if (this.screen === "menu") {
        const num = parseInt(e.code.replace("Digit", ""), 10);
        if (num >= 1 && num <= 5 && num <= this.unlockedLevel) {
          this.startLevel(num);
        }
        if (e.code === "Escape") this.screen = "main";
        return;
      }
      if (this.screen === "instructions" || this.screen === "credits") {
        if (e.code === "Escape") this.screen = "main";
        return;
      }
      if (this.screen === "playing" && !this.gameOver && (e.code === "Escape" || e.code === "KeyP")) {
        this.isPaused = !this.isPaused;
        return;
      }
      if (this.gameOver && e.code === "KeyR") {
        this.startLevel(this.level);
        return;
      }
      if (this.gameOver && e.code === "KeyM") {
        this.screen = "main";
        return;
      }
      if (e.code === "Digit1") this.activeChannelIndex = 0;
      if (e.code === "Digit2") this.activeChannelIndex = 1;
      if (e.code === "Digit3") this.activeChannelIndex = 2;
      if (e.code === "KeyE") this.activeChannelIndex = (this.activeChannelIndex + 1) % 3;
      if (e.code === "KeyQ") this.activeChannelIndex = (this.activeChannelIndex + 2) % 3;
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
    };
    this._onPointerDown = (e) => {
      this.unlockAudio();
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      this.pointer.x = px;
      this.pointer.y = py;

      if (this.screen === "main" || this.screen === "instructions" || this.screen === "credits") {
        for (const btn of this.uiButtons) {
          if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
            btn.action();
            return;
          }
        }
        return;
      }

      if (this.screen === "menu") {
        for (const btn of this.uiButtons) {
          if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
            btn.action();
            return;
          }
        }
        for (const card of this.levelCardBounds) {
          if (px >= card.x && px <= card.x + card.w && py >= card.y && py <= card.y + card.h) {
            if (card.id <= this.unlockedLevel) {
              this.startLevel(card.id);
            } else {
              this.playMismatchSound();
            }
            return;
          }
        }
        return;
      }

      if (this.isPaused || this.gameOver) {
        for (const btn of this.endScreenButtons) {
          if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
            btn.action();
            return;
          }
        }
        return;
      }

      // Check if player clicked one of the filament channel pills
      for (let i = 0; i < this.channelPillBounds.length; i++) {
        const b = this.channelPillBounds[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          this.activeChannelIndex = i;
          return;
        }
      }

      this.pointer.down = true;
    };
    this._onPointerUp = () => {
      this.pointer.down = false;
    };
    this._loop = this.loop.bind(this);
  }

  unlockAudio() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume();
    }
  }

  playTone(freq, duration, type = "square", gainVal = 0.08, endFreq = null) {
    if (!this.soundEnabled || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playMatchSound() {
    this.playTone(523.25, 0.09, "triangle", 0.1);
    setTimeout(() => this.playTone(659.25, 0.09, "triangle", 0.1), 70);
    setTimeout(() => this.playTone(783.99, 0.14, "triangle", 0.11), 140);
  }

  playMismatchSound() {
    this.playTone(180, 0.16, "sawtooth", 0.09, 110);
  }

  playReversalSound() {
    this.playTone(320, 0.25, "sine", 0.09, 140);
  }

  playWarningSound() {
    this.playTone(880, 0.07, "square", 0.05);
  }

  playLevelUpSound() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.14, "triangle", 0.11), i * 85);
    });
  }

  playWindSound() {
    this.playTone(110, 0.35, "sine", 0.04, 190);
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem("gondola_pyrometer_progress");
      if (raw) {
        const data = JSON.parse(raw);
        this.unlockedLevel = Math.max(1, Math.min(5, data.unlockedLevel || 1));
        this.completedLevels = Array.isArray(data.completedLevels) ? data.completedLevels : [];
      }
    } catch {
      // Ignore storage errors
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(
        "gondola_pyrometer_progress",
        JSON.stringify({
          unlockedLevel: this.unlockedLevel,
          completedLevels: this.completedLevels,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  startLevel(lvl) {
    this.isPaused = false;
    this.gameOver = false;
    this.gameWon = false;
    this.gameOverReason = "";
    this.gondola.score = 0;
    this.activationCount = 0;
    this.timeRemaining = 90;
    this.feedbackPopups = [];
    this.stationFlash = { color: null, timer: 0 };
    this.setupLevel(lvl);
    this.player.x = this.width * 0.35;
    this.player.y = this.height * 0.84;
    this.screen = "playing";
  }

  setupLevel(lvl) {
    this.level = lvl;
    this.levelActivations = 0;
    if (lvl === 1) {
      this.levelName = "Calm Mountain Route";
      this.objectiveTarget = 4;
      this.reversalsEnabled = false;
      this.reversalInterval = 3;
      this.coreSensitivity = 0.8;
      this.tempDriftRate = 0.8;
      this.gondolaSpeed = 0.35;
      this.stationCount = 1;
      this.wind = { dir: 1, strength: 0.08, targetStrength: 0.08, gustTimer: 999 };
      this.kilnZones = [
        { xRatio: 0.56, width: 78, height: 112, targetColor: "red", temp: 1130, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
        { xRatio: 0.74, width: 84, height: 124, targetColor: "blue", temp: 1110, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
      ];
      this.conveyorLanes[0].speed = 0.08;
      this.conveyorLanes[1].speed = 0.07;
    } else if (lvl === 2) {
      this.levelName = "Industrial Cable Route";
      this.objectiveTarget = 6;
      this.reversalsEnabled = true;
      this.reversalInterval = 3;
      this.coreSensitivity = 1.0;
      this.tempDriftRate = 1.0;
      this.gondolaSpeed = 0.42;
      this.stationCount = 2;
      this.wind = { dir: 1, strength: 0.32, targetStrength: 0.38, gustTimer: 5 };
      this.kilnZones = [
        { xRatio: 0.54, width: 76, height: 110, targetColor: "red", temp: 1150, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
        { xRatio: 0.68, width: 84, height: 125, targetColor: "blue", temp: 1120, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
        { xRatio: 0.82, width: 74, height: 105, targetColor: "yellow", temp: 1180, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
      ];
      this.conveyorLanes[0].speed = 0.16;
      this.conveyorLanes[1].speed = 0.13;
    } else if (lvl === 3) {
      this.levelName = "Stormy Summit";
      this.objectiveTarget = 8;
      this.reversalsEnabled = true;
      this.reversalInterval = 2;
      this.coreSensitivity = 1.6;
      this.gondolaSpeed = 0.6;
      this.stationCount = 3;
      this.wind = { dir: -1, strength: 0.65, targetStrength: 0.78, gustTimer: 3.2 };
      this.kilnZones = [
        { xRatio: 0.48, width: 68, height: 108, targetColor: "red", temp: 1170, safeMin: 1050, safeMax: 1240, criticalTemp: 1360, coreHealth: 100, progress: 0 },
        { xRatio: 0.60, width: 72, height: 120, targetColor: "blue", temp: 1150, safeMin: 1050, safeMax: 1240, criticalTemp: 1360, coreHealth: 100, progress: 0 },
        { xRatio: 0.72, width: 72, height: 114, targetColor: "yellow", temp: 1190, safeMin: 1050, safeMax: 1240, criticalTemp: 1360, coreHealth: 100, progress: 0 },
        { xRatio: 0.84, width: 68, height: 104, targetColor: "red", temp: 1160, safeMin: 1050, safeMax: 1240, criticalTemp: 1360, coreHealth: 100, progress: 0 },
      ];
      this.conveyorLanes[0].speed = 0.22;
      this.conveyorLanes[1].speed = 0.19;
    } else if (lvl === 4) {
      this.levelName = "Frozen Kiln Network";
      this.objectiveTarget = 10;
      this.reversalsEnabled = true;
      this.reversalInterval = 2;
      this.coreSensitivity = 1.85;
      this.tempDriftRate = 2.2;
      this.gondolaSpeed = 0.72;
      this.stationCount = 3;
      this.timeRemaining = 75;
      this.wind = { dir: 1, strength: 0.72, targetStrength: 0.88, gustTimer: 2.8 };
      this.kilnZones = [
        { xRatio: 0.48, width: 68, height: 108, targetColor: "yellow", temp: 1180, safeMin: 1050, safeMax: 1235, criticalTemp: 1350, coreHealth: 100, progress: 0 },
        { xRatio: 0.60, width: 72, height: 120, targetColor: "red", temp: 1165, safeMin: 1050, safeMax: 1235, criticalTemp: 1350, coreHealth: 100, progress: 0 },
        { xRatio: 0.72, width: 72, height: 114, targetColor: "blue", temp: 1195, safeMin: 1050, safeMax: 1235, criticalTemp: 1350, coreHealth: 100, progress: 0 },
        { xRatio: 0.84, width: 68, height: 104, targetColor: "yellow", temp: 1175, safeMin: 1050, safeMax: 1235, criticalTemp: 1350, coreHealth: 100, progress: 0 },
      ];
      this.conveyorLanes[0].speed = 0.25;
      this.conveyorLanes[1].speed = 0.22;
    } else if (lvl === 5) {
      this.levelName = "Ultimate Pyrometer Challenge";
      this.objectiveTarget = 12;
      this.reversalsEnabled = true;
      this.reversalInterval = 2;
      this.coreSensitivity = 2.1;
      this.tempDriftRate = 2.4;
      this.gondolaSpeed = 0.85;
      this.stationCount = 3;
      this.timeRemaining = 80;
      this.wind = { dir: -1, strength: 0.85, targetStrength: 0.98, gustTimer: 2.2 };
      this.kilnZones = [
        { xRatio: 0.44, width: 60, height: 104, targetColor: "red", temp: 1185, safeMin: 1050, safeMax: 1230, criticalTemp: 1340, coreHealth: 100, progress: 0 },
        { xRatio: 0.54, width: 62, height: 114, targetColor: "blue", temp: 1170, safeMin: 1050, safeMax: 1230, criticalTemp: 1340, coreHealth: 100, progress: 0 },
        { xRatio: 0.64, width: 64, height: 122, targetColor: "yellow", temp: 1195, safeMin: 1050, safeMax: 1230, criticalTemp: 1340, coreHealth: 100, progress: 0 },
        { xRatio: 0.74, width: 62, height: 112, targetColor: "red", temp: 1180, safeMin: 1050, safeMax: 1230, criticalTemp: 1340, coreHealth: 100, progress: 0 },
        { xRatio: 0.84, width: 60, height: 102, targetColor: "blue", temp: 1190, safeMin: 1050, safeMax: 1230, criticalTemp: 1340, coreHealth: 100, progress: 0 },
      ];
      this.conveyorLanes[0].speed = 0.28;
      this.conveyorLanes[1].speed = 0.25;
    } else {
      this.levelName = `Alpine Sector ${lvl}`;
      this.objectiveTarget = 5 + lvl;
      this.reversalsEnabled = true;
      this.reversalInterval = 2;
      this.coreSensitivity = 1.85;
      this.tempDriftRate = 2.2;
      this.gondolaSpeed = 0.72;
      this.stationCount = 3;
      this.wind = { dir: 1, strength: 0.42, targetStrength: 0.5, gustTimer: 4.5 };
      this.kilnZones = [
        { xRatio: 0.54, width: 76, height: 110, targetColor: "red", temp: 1160, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
        { xRatio: 0.68, width: 84, height: 125, targetColor: "blue", temp: 1140, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
        { xRatio: 0.82, width: 74, height: 105, targetColor: "yellow", temp: 1190, safeMin: 1050, safeMax: 1250, criticalTemp: 1380, coreHealth: 100, progress: 0 },
      ];
      this.conveyorLanes[0].speed = 0.19;
      this.conveyorLanes[1].speed = 0.16;
    }
  }

  resetGame() {
    this.gameOver = false;
    this.gameWon = false;
    this.gameOverReason = "";
    this.gondola.score = 0;
    this.activationCount = 0;
    this.timeRemaining = 90;
    this.feedbackPopups = [];
    this.stationFlash = { color: null, timer: 0 };
    this.setupLevel(1);
  }

  init() {
    this.resize();
    this.setupLevel(1);
    this.player.x = this.width * 0.35;
    this.player.y = this.height * 0.84;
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

  getCableY(t, baseOffset = 0) {
    // Gentle catenary curve across the valley
    const sag = Math.sin(t * Math.PI) * (this.height * 0.07);
    const slope = (t - 0.5) * (this.height * 0.06);
    return this.height * 0.3 + sag - slope + baseOffset;
  }

  resolveSolidCollisions(groundY) {
    const pw = this.player.width * 0.5;
    const ph = 12; // player foot hitbox height
    for (const kiln of this.kilnZones) {
      const kx = this.width * kiln.xRatio;
      const kw = kiln.width * 0.5;
      const kyTop = groundY - 6;
      const kyBot = groundY + 18;

      const dx = this.player.x - kx;
      const pyCenter = this.player.y - ph * 0.5;
      const kyCenter = (kyTop + kyBot) * 0.5;
      const dy = pyCenter - kyCenter;

      const overlapX = pw + kw - Math.abs(dx);
      const overlapY = ph * 0.5 + (kyBot - kyTop) * 0.5 - Math.abs(dy);

      if (overlapX > 0 && overlapY > 0) {
        if (overlapX < overlapY) {
          this.player.x += dx >= 0 ? overlapX : -overlapX;
        } else {
          this.player.y += dy >= 0 ? overlapY : -overlapY;
        }
      }
    }
  }

  update(dt) {
    if (this.screen !== "playing" || this.isPaused || this.gameOver) return;

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.gameOver = true;
      this.gameOverReason = "Time Expired!";
      return;
    }

    // Playable character movement (WASD / Arrow keys)
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) moveX -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) moveX += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) moveY -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    this.player.vx = moveX * this.player.speed;
    this.player.vy = moveY * this.player.speed;
    this.player.isMoving = moveX !== 0 || moveY !== 0;

    if (moveX !== 0) {
      this.player.facing = moveX > 0 ? 1 : -1;
    }

    if (this.player.isMoving) {
      this.player.walkCycle += dt * 12;
    } else {
      this.player.walkCycle = 0;
    }

    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Update dynamic mountain crosswind (scales with level progression)
    this.wind.gustTimer -= dt;
    if (this.wind.gustTimer <= 0) {
      this.wind.gustTimer = 4.5 + Math.random() * 4;
      this.wind.dir = Math.random() < 0.5 ? -1 : 1;
      const levelScale = Math.min(1.0, 0.28 + this.activationCount * 0.06 + this.elapsed * 0.002);
      this.wind.targetStrength = Math.min(1.0, levelScale * (0.75 + Math.random() * 0.45));
      this.playWindSound();
    }
    this.wind.strength += (this.wind.targetStrength - this.wind.strength) * Math.min(1, dt * 1.8);

    // Crosswind pushes player on exposed platform
    const windPush = this.wind.dir * this.wind.strength * 58;
    this.player.x += windPush * dt;

    // Collision boundaries: keep player inside the game screen & on the station platform
    const minX = this.player.width * 0.5 + 12;
    const maxX = this.width - this.player.width * 0.5 - 12;
    const minY = this.height * 0.78 + 10;
    const maxY = this.height - 16;

    this.player.x = Math.max(minX, Math.min(maxX, this.player.x));
    this.player.y = Math.max(minY, Math.min(maxY, this.player.y));

    // Solid AABB collision resolution against kiln bases (smooth edge sliding)
    this.resolveSolidCollisions(groundY);

    // Gondola gently patrols along the tramway (affected by crosswind sway)
    this.gondola.t = 0.5 + Math.sin(this.elapsed * this.gondolaSpeed) * 0.36;
    this.gondola.swayAngle =
      Math.sin(this.elapsed * 2.2) * 0.05 +
      Math.cos(this.elapsed * this.gondolaSpeed) * -0.04 +
      this.wind.dir * this.wind.strength * 0.14;

    // Cable-sheave pyrometer regulation logic
    const activeChannel = this.filamentChannels[this.activeChannelIndex];
    const isFiring = this.pointer.down || this.keys.has("Space");
    if (this.beamCooldown > 0) this.beamCooldown -= dt;
    if (isFiring && this.beamCooldown <= 0) {
      this.playTone(440, 0.05, "sine", 0.04, 520);
      this.beamCooldown = 0.18;
    }
    let nearestKiln = null;
    let bestDist = Infinity;

    for (const kiln of this.kilnZones) {
      const kx = this.width * kiln.xRatio;
      const dist = Math.abs(this.player.x - kx);
      if (dist < bestDist) {
        bestDist = dist;
        nearestKiln = kiln;
      }

      if (isFiring && dist < 85) {
        if (kiln.targetColor === activeChannel.id) {
          // Matching filament regulates temperature toward 1150 K
          kiln.temp += (1150 - kiln.temp) * dt * 3.5;
          kiln.progress = Math.min(1, kiln.progress + dt * 0.85);
          if (kiln.progress >= 1) {
            this.gondola.score += 250;
            this.activationCount += 1;
            this.levelActivations += 1;
            kiln.progress = 0;
            this.playMatchSound();
            if (this.levelActivations >= this.objectiveTarget) {
              const completedLvl = this.level;
              if (!this.completedLevels.includes(completedLvl)) {
                this.completedLevels.push(completedLvl);
              }
              if (completedLvl < 5 && this.unlockedLevel < completedLvl + 1) {
                this.unlockedLevel = completedLvl + 1;
              }
              this.saveProgress();

              this.gameWon = true;
              this.gameOver = true;
              this.gameOverReason =
                completedLvl >= 5
                  ? "ALL 5 KILN ZONES STABILIZED!"
                  : `LEVEL ${completedLvl}: ${this.levelName.toUpperCase()} COMPLETE!`;
              this.levelFlash = 1.0;
              this.playLevelUpSound();
              return;
            }
            this.stationFlash = { color: "#22c55e", timer: 0.45 };
            this.feedbackPopups.push({
              x: kx,
              y: this.height * 0.78 - kiln.height - 20,
              text: "MATCH! +250",
              color: "#4ade80",
              life: 1.0,
            });
            if (this.reversalsEnabled && this.activationCount % this.reversalInterval === 0) {
              for (const lane of this.conveyorLanes) {
                lane.targetDir *= -1;
              }
              this.playReversalSound();
              this.feedbackPopups.push({
                x: this.width * 0.3,
                y: this.height * 0.78 - 52,
                text: "CONVEYORS REVERSED!",
                color: "#38bdf8",
                life: 1.2,
              });
            }
            const colors = ["red", "blue", "yellow"];
            const nextChoices = colors.filter((c) => c !== kiln.targetColor);
            kiln.targetColor = nextChoices[Math.floor(Math.random() * nextChoices.length)];
          }
        } else {
          // Mismatched filament increases overheating risk
          kiln.temp += 110 * dt;
          kiln.progress = Math.max(0, kiln.progress - dt * 0.5);
          if (Math.random() < 0.08) {
            this.playMismatchSound();
            this.stationFlash = { color: "#ef4444", timer: 0.25 };
            this.feedbackPopups.push({
              x: kx,
              y: this.height * 0.78 - kiln.height - 20,
              text: "OVERHEATING!",
              color: "#f87171",
              life: 0.8,
            });
          }
        }
      } else {
        // Gradual heat buildup when unattended
        kiln.temp += (6 + Math.sin(this.elapsed * 1.5 + kiln.xRatio * 10) * 8) * this.tempDriftRate * dt;
      }

      // Fragile core health logic
      if (kiln.temp > kiln.safeMax) {
        const severity = (kiln.temp - kiln.safeMax) / (kiln.criticalTemp - kiln.safeMax);
        kiln.coreHealth = Math.max(0, kiln.coreHealth - (8 + severity * 22) * this.coreSensitivity * dt);
      } else if (kiln.temp >= kiln.safeMin) {
        kiln.coreHealth = Math.min(100, kiln.coreHealth + 5 * dt);
      }

      if (kiln.temp >= kiln.criticalTemp || kiln.coreHealth <= 0) {
        kiln.temp = Math.min(kiln.temp, kiln.criticalTemp);
        this.gameOver = true;
        this.gameOverReason = kiln.coreHealth <= 0
          ? "A Fragile Core Shattered!"
          : `Fragile Core Overheated (${kiln.criticalTemp} K)!`;
      }
    }

    if (nearestKiln) {
      this.gondola.temperature = nearestKiln.temp;
    }

    // Update feedback popups & station flash
    if (this.stationFlash.timer > 0) {
      this.stationFlash.timer = Math.max(0, this.stationFlash.timer - dt);
    }
    if (this.levelFlash > 0) {
      this.levelFlash = Math.max(0, this.levelFlash - dt * 1.4);
    }
    if (this.warnCooldown > 0) {
      this.warnCooldown -= dt;
    } else if (this.kilnZones.some((k) => k.temp > k.safeMax || k.coreHealth < 40)) {
      this.playWarningSound();
      this.warnCooldown = 1.1;
    }
    for (let i = this.feedbackPopups.length - 1; i >= 0; i--) {
      const fp = this.feedbackPopups[i];
      fp.y -= 32 * dt;
      fp.life -= dt * 1.1;
      if (fp.life <= 0) this.feedbackPopups.splice(i, 1);
    }

    // Update multiple overhead cable lines & cabins
    for (const line of this.cableLines) {
      for (const car of line.cabins) {
        car.t += car.speed * dt;
        if (car.t > 0.96) car.t = 0.04;
        if (car.t < 0.04) car.t = 0.96;
      }
    }

    // Update snowfall (driven by crosswind)
    const windVx = this.wind.dir * this.wind.strength * 0.22;
    for (const flake of this.snowflakes) {
      flake.x += (flake.vx + windVx + Math.sin(this.elapsed + flake.y * 10) * 0.008) * dt;
      flake.y += flake.vy * dt;
      if (flake.y > 1) {
        flake.y = -0.02;
        flake.x = Math.random();
      }
      if (flake.x > 1) flake.x = 0;
      if (flake.x < 0) flake.x = 1;
    }

    // Update clouds
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.15) c.x = -0.15;
    }

    // Update multiple conveyor lanes & colored filament components + collision detection
    const groundY = this.height * 0.78;
    for (const lane of this.conveyorLanes) {
      lane.dir += (lane.targetDir - lane.dir) * Math.min(1, dt * 8);
      lane.scroll = (lane.scroll + dt * lane.speed * 120 * lane.dir) % 24;
      const lx = this.width * lane.xRatio;
      const lw = this.width * lane.wRatio;
      const ly = groundY + lane.yOffset;

      for (const item of lane.items) {
        item.offset += dt * lane.speed * lane.dir;
        if (item.offset > 1) {
          item.offset -= 1;
          item.active = true;
        } else if (item.offset < 0) {
          item.offset += 1;
          item.active = true;
        }

        if (item.active) {
          const ix = lx + 14 + item.offset * (lw - 28);
          const iy = ly - 6;
          // Collision detection with player
          if (Math.abs(this.player.x - ix) < 22 && Math.abs(this.player.y - 16 - iy) < 24) {
            item.active = false;
            const chIdx = this.filamentChannels.findIndex((c) => c.id === item.colorId);
            if (chIdx !== -1) this.activeChannelIndex = chIdx;
            this.gondola.score += 50;
            const ch = this.filamentChannels[chIdx];
            this.feedbackPopups.push({
              x: ix,
              y: iy - 16,
              text: `${ch.label} +50`,
              color: ch.color,
              life: 0.85,
            });
          }
        }
      }
    }

    // Spawn kiln smoke/ember particles
    if (Math.random() < 0.35) {
      const kilnX = this.width * (Math.random() < 0.5 ? 0.54 : 0.68);
      const kilnY = this.height * 0.63;
      this.particles.push({
        x: kilnX + (Math.random() - 0.5) * 14,
        y: kilnY,
        vx: (Math.random() - 0.5) * 18 + 12,
        vy: -35 - Math.random() * 35,
        life: 1.0,
        size: 4 + Math.random() * 8,
        ember: Math.random() < 0.25,
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.55;
      p.size += dt * 6;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.clearRect(0, 0, w, h);

    this.drawSky(ctx, w, h);
    this.drawMountains(ctx, w, h);
    this.drawBackgroundTramway(ctx, w, h);
    this.drawIndustrialZone(ctx, w, h);
    this.drawPlayer(ctx);
    this.drawParticles(ctx);
    this.drawSnow(ctx, w, h);
    this.drawMainTramway(ctx, w, h);
    if (this.screen === "main") {
      this.drawMainMenu(ctx, w, h);
      return;
    }
    if (this.screen === "menu") {
      this.drawLevelSelect(ctx, w, h);
      return;
    }
    if (this.screen === "instructions") {
      this.drawInfoScreen(ctx, w, h, "INSTRUCTIONS", [
        "MOVE OPERATOR: WASD or Arrow Keys",
        "SELECT FILAMENT: Keys 1 / 2 / 3 or Click Pills",
        "FIRE PYROMETER: Hold SPACE or Click near a Kiln",
        "MATCH KILN COLOR: Stabilize temp & protect Fragile Cores",
        "CONVEYOR REVERSAL: Watch warnings every 2-3 activations",
        "PAUSE GAME: Press ESC or P",
      ]);
      return;
    }
    if (this.screen === "credits") {
      this.drawInfoScreen(ctx, w, h, "CREDITS", [
        "GONDOLA PYROMETER",
        "2D HTML5 Canvas Arcade Game",
        "Built with Vanilla JavaScript & Web Audio API",
        "Thanks for playing!",
      ]);
      return;
    }
    this.drawPyrometerBeam(ctx, w, h);
    this.drawFeedbackPopups(ctx);
    this.drawArcadeHUD(ctx, w, h);
    if (this.levelFlash > 0) {
      ctx.fillStyle = `rgba(254, 240, 138, ${this.levelFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.isPaused) this.drawPauseMenu(ctx, w, h);
    if (this.gameOver) this.drawGameOver(ctx, w, h);
  }

  drawSky(ctx, w, h) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.8);
    sky.addColorStop(0, "#0b132b");
    sky.addColorStop(0.45, "#1c2541");
    sky.addColorStop(0.85, "#3a506b");
    sky.addColorStop(1, "#ff9e64");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Glowing alpine sun
    const sunX = w * 0.78;
    const sunY = h * 0.22;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 110);
    sunGlow.addColorStop(0, "rgba(255, 240, 190, 0.95)");
    sunGlow.addColorStop(0.3, "rgba(255, 180, 100, 0.4)");
    sunGlow.addColorStop(1, "rgba(255, 140, 80, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
    ctx.fill();

    // Clouds
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    for (const c of this.clouds) {
      const cx = c.x * w;
      const cy = c.y * h;
      const s = c.scale * 36;
      ctx.beginPath();
      ctx.arc(cx, cy, s, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.9, cy - s * 0.2, s * 0.8, 0, Math.PI * 2);
      ctx.arc(cx + s * 1.7, cy + s * 0.1, s * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMountains(ctx, w, h) {
    // Far snowy range
    this.drawMountainLayer(
      ctx,
      w,
      h,
      [
        [0, 0.68],
        [0.14, 0.36],
        [0.28, 0.54],
        [0.44, 0.28],
        [0.62, 0.5],
        [0.78, 0.32],
        [0.92, 0.48],
        [1.0, 0.42],
      ],
      "#2b3a55",
      "#dbeafe"
    );

    // Midground alpine peaks
    this.drawMountainLayer(
      ctx,
      w,
      h,
      [
        [0, 0.76],
        [0.12, 0.52],
        [0.26, 0.66],
        [0.4, 0.46],
        [0.56, 0.68],
        [0.72, 0.48],
        [0.88, 0.64],
        [1.0, 0.56],
      ],
      "#1e293b",
      "#93c5fd"
    );
  }

  drawMountainLayer(ctx, w, h, points, bodyColor, snowColor) {
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const [px, py] of points) {
      ctx.lineTo(px * w, py * h);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Snowcaps on peaks
    ctx.fillStyle = snowColor;
    for (let i = 1; i < points.length - 1; i += 2) {
      const [px, py] = points[i];
      const [lx, ly] = points[i - 1];
      const [rx, ry] = points[i + 1];
      ctx.beginPath();
      ctx.moveTo(px * w, py * h);
      ctx.lineTo((px + (lx - px) * 0.32) * w, (py + (ly - py) * 0.32) * h);
      ctx.lineTo(px * w, (py + 0.05) * h);
      ctx.lineTo((px + (rx - px) * 0.32) * w, (py + (ry - py) * 0.32) * h);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawBackgroundTramway(ctx, w, h) {
    for (const line of this.cableLines) {
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.width;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = t * w;
        const y = h * line.yBase + Math.sin(t * Math.PI) * (h * line.sag) - (t - 0.5) * (h * line.slope);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      for (const car of line.cabins) {
        const x = car.t * w;
        const cy = h * line.yBase + Math.sin(car.t * Math.PI) * (h * line.sag) - (car.t - 0.5) * (h * line.slope);
        const sway = Math.sin(this.elapsed * 2.4 + car.t * 10) * 0.05;

        ctx.save();
        ctx.translate(x, cy);
        ctx.scale(line.scale, line.scale);
        ctx.rotate(sway);

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 22);
        ctx.stroke();

        ctx.fillStyle = car.color;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-18, 22, 36, 22, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(-11, 27, 22, 9);
        ctx.restore();
      }
    }
  }

  drawSnow(ctx, w, h) {
    ctx.fillStyle = "#ffffff";
    for (const flake of this.snowflakes) {
      ctx.globalAlpha = flake.alpha;
      ctx.beginPath();
      ctx.arc(flake.x * w, flake.y * h, flake.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawIndustrialZone(ctx, w, h) {
    const groundY = h * 0.78;

    // Industrial platform / mountain ledge
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, groundY, w, 6);

    // Industrial kilns with target filament colors
    for (const kiln of this.kilnZones) {
      this.drawKiln(ctx, w * kiln.xRatio, groundY, kiln.width, kiln.height, kiln);
    }

    // Multiple moving conveyor lanes with direction arrows & colored filament components
    for (const lane of this.conveyorLanes) {
      const convX = w * lane.xRatio;
      const convW = w * lane.wRatio;
      const convY = groundY + lane.yOffset;

      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(convX, convY, convW, 18, 9);
      ctx.fill();
      ctx.stroke();

      // Moving direction arrows on the belt
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(convX + 4, convY + 2, convW - 8, 14, 7);
      ctx.clip();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
      ctx.lineWidth = 2;
      const step = 24;
      const offset = ((lane.scroll % step) + step) % step;
      for (let ax = convX - step + offset; ax < convX + convW + step; ax += step) {
        const midY = convY + 9;
        ctx.beginPath();
        if (lane.dir > 0) {
          ctx.moveTo(ax - 4, midY - 4);
          ctx.lineTo(ax + 2, midY);
          ctx.lineTo(ax - 4, midY + 4);
        } else {
          ctx.moveTo(ax + 4, midY - 4);
          ctx.lineTo(ax - 2, midY);
          ctx.lineTo(ax + 4, midY + 4);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Colored filament components on the belt
      for (const item of lane.items) {
        if (!item.active) continue;
        const ix = convX + 14 + item.offset * (convW - 28);
        const ch = this.filamentChannels.find((c) => c.id === item.colorId);
        ctx.fillStyle = ch ? ch.color : "#64748b";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(ix - 9, convY - 12, 18, 12, 3);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Warning before conveyor reversal (when enabled)
    if (this.reversalsEnabled && this.activationCount % this.reversalInterval === this.reversalInterval - 1) {
      const warnAlpha = 0.5 + Math.abs(Math.sin(this.elapsed * 8)) * 0.5;
      ctx.fillStyle = `rgba(250, 204, 21, ${warnAlpha})`;
      ctx.font = "800 12px monospace";
      ctx.fillText("WARNING: CONVEYOR REVERSAL NEXT!", w * 0.12, groundY - 40);
    }
  }

  drawKiln(ctx, cx, groundY, kw, kh, kiln) {
    const isCritical = kiln.temp > kiln.safeMax || kiln.coreHealth < 40;
    const shakeX = isCritical ? Math.sin(this.elapsed * 45 + cx) * 2.2 : 0;
    cx += shakeX;

    // Smokestack
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx - 10, groundY - kh - 36, 20, 40);

    // Kiln body
    ctx.fillStyle = "#475569";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - kw / 2, groundY - kh, kw, kh, [14, 14, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Target filament color indicator badge
    const channel = this.filamentChannels.find((c) => c.id === kiln.targetColor);
    if (channel) {
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = channel.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx - 24, groundY - kh + 10, 48, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = channel.color;
      ctx.font = "800 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(channel.label, cx, groundY - kh + 24);
      ctx.textAlign = "left";

      // Regulation progress bar
      if (kiln.progress > 0) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(cx - 22, groundY - kh + 34, 44, 5);
        ctx.fillStyle = channel.color;
        ctx.fillRect(cx - 22, groundY - kh + 34, 44 * kiln.progress, 5);
      }
    }

    // Glowing furnace mouth
    const flicker = 0.85 + Math.sin(this.elapsed * 14 + cx) * 0.15;
    const glow = ctx.createRadialGradient(cx, groundY - 26, 4, cx, groundY - 26, 36);
    glow.addColorStop(0, `rgba(254, 240, 138, ${flicker})`);
    glow.addColorStop(0.5, `rgba(249, 115, 22, ${0.8 * flicker})`);
    glow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, groundY - 26, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.roundRect(cx - 16, groundY - 40, 32, 40, [12, 12, 0, 0]);
    ctx.fill();

    // Fragile core crystal inside furnace mouth
    const coreColor = kiln.coreHealth > 60 ? "#38bdf8" : kiln.coreHealth > 30 ? "#facc15" : "#ef4444";
    const pulse = 1 + Math.sin(this.elapsed * (isCritical ? 14 : 4)) * (isCritical ? 0.22 : 0.08);
    ctx.save();
    ctx.translate(cx, groundY - 18);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Warning ring & blinking CRITICAL alert when approaching critical temperature
    if (isCritical) {
      const warnAlpha = 0.4 + Math.abs(Math.sin(this.elapsed * 8)) * 0.6;
      ctx.strokeStyle = `rgba(239, 68, 68, ${warnAlpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, groundY - 18, 13 + Math.sin(this.elapsed * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(248, 113, 113, ${warnAlpha})`;
      ctx.font = "900 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("CRITICAL!", cx, groundY - kh - 42);
      ctx.textAlign = "left";
    }

    // Per-kiln temperature meter & safe operating range
    const meterW = kw - 16;
    const meterH = 8;
    const meterX = cx - meterW / 2;
    const meterY = groundY - kh + 44;
    const minT = 950;
    const maxT = kiln.criticalTemp;
    const normT = Math.max(0, Math.min(1, (kiln.temp - minT) / (maxT - minT)));
    const safeStart = (kiln.safeMin - minT) / (maxT - minT);
    const safeEnd = (kiln.safeMax - minT) / (maxT - minT);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(meterX, meterY, meterW, meterH);

    // Safe operating range band
    ctx.fillStyle = "rgba(34, 197, 94, 0.35)";
    ctx.fillRect(meterX + safeStart * meterW, meterY, (safeEnd - safeStart) * meterW, meterH);

    // Current temperature fill
    const isDanger = kiln.temp > kiln.safeMax;
    ctx.fillStyle = isDanger ? "#ef4444" : "#38bdf8";
    ctx.fillRect(meterX, meterY + 2, normT * meterW, meterH - 4);

    ctx.fillStyle = isDanger ? "#fca5a5" : "#cbd5e1";
    ctx.font = "700 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.round(kiln.temp)}K`, cx, meterY + 20);

    // Core health meter bar
    const hpY = meterY + 24;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(meterX, hpY, meterW, 5);
    ctx.fillStyle = kiln.coreHealth > 60 ? "#22c55e" : kiln.coreHealth > 30 ? "#facc15" : "#ef4444";
    ctx.fillRect(meterX, hpY, meterW * (kiln.coreHealth / 100), 5);
    ctx.textAlign = "left";
  }

  drawPlayer(ctx) {
    const p = this.player;
    const bob = p.isMoving ? Math.abs(Math.sin(p.walkCycle)) * 4 : Math.sin(this.elapsed * 3) * 1.2;
    const legSwing = p.isMoving ? Math.sin(p.walkCycle) * 7 : 0;
    const armSwing = p.isMoving ? Math.cos(p.walkCycle) * 6 : 0;

    ctx.save();
    ctx.translate(p.x, p.y - bob);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(0, bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(p.facing, 1);

    // Legs
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-4 + legSwing, -2);
    ctx.moveTo(4, -14);
    ctx.lineTo(4 - legSwing, -2);
    ctx.stroke();

    // Torso (high-vis operator jacket)
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-10, -32, 20, 20, 5);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(0, -39, 8, 0, Math.PI * 2);
    ctx.fill();

    // Safety hard hat
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, -41, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-10, -42, 20, 3);

    // Visor / eye
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(3, -40, 3, 2);

    // Arm holding handheld pyrometer
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(2, -28);
    ctx.lineTo(12, -22 + armSwing * 0.4);
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(10, -25 + armSwing * 0.4, 7, 4);

    ctx.restore();
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.fillStyle = p.ember
        ? `rgba(251, 146, 60, ${p.life})`
        : `rgba(148, 163, 184, ${p.life * 0.45})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMainTramway(ctx, w, h) {
    // Support towers
    for (const tx of [w * 0.06, w * 0.94]) {
      const ty = this.getCableY(tx / w);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tx - 16, h * 0.78);
      ctx.lineTo(tx, ty);
      ctx.lineTo(tx + 16, h * 0.78);
      ctx.stroke();

      ctx.fillStyle = "#eab308";
      ctx.beginPath();
      ctx.arc(tx, ty, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main cable
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const x = t * w;
      const y = this.getCableY(t);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Player Gondola
    const gx = this.gondola.t * w;
    const gy = this.getCableY(this.gondola.t) + 38;

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(this.gondola.swayAngle);

    // Hanger arm
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -38);
    ctx.lineTo(0, -14);
    ctx.stroke();

    // Cabin body (arcade orange/gold)
    ctx.fillStyle = "#f97316";
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-28, -14, 56, 32, 8);
    ctx.fill();
    ctx.stroke();

    // Cabin window
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(-18, -8, 36, 14, 4);
    ctx.fill();

    // Pyrometer sensor pod underneath
    const activeChannel = this.filamentChannels[this.activeChannelIndex];
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-8, 18, 16, 7);
    ctx.fillStyle = activeChannel.color;
    ctx.beginPath();
    ctx.arc(0, 22, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawPyrometerBeam(ctx, w) {
    if (!this.pointer.down && !this.keys.has("Space")) return;
    const activeChannel = this.filamentChannels[this.activeChannelIndex];
    const gx = this.gondola.t * w;
    const gy = this.getCableY(this.gondola.t) + 60;

    ctx.save();
    ctx.strokeStyle = activeChannel.glow;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(this.player.x, this.player.y - 24);
    ctx.stroke();
    ctx.restore();
  }

  drawFeedbackPopups(ctx) {
    ctx.save();
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const fp of this.feedbackPopups) {
      ctx.globalAlpha = Math.max(0, fp.life);
      ctx.fillStyle = fp.color;
      ctx.fillText(fp.text, fp.x, fp.y);
    }
    ctx.restore();
  }

  drawMainMenu(ctx, w, h) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText("GONDOLA PYROMETER", w / 2, h * 0.2);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "700 13px monospace";
    ctx.fillText("AERIAL TRAMWAY THERMAL REGULATION ARCADE", w / 2, h * 0.2 + 28);

    this.uiButtons = [];
    const btnW = Math.min(280, w - 48);
    const btnH = 44;
    const startY = h * 0.32;
    const gap = 14;
    const bx = w / 2 - btnW / 2;

    const items = [
      { label: "START GAME", color: "#4ade80", action: () => this.startLevel(this.unlockedLevel) },
      { label: "LEVEL SELECTION", color: "#38bdf8", action: () => { this.screen = "menu"; } },
      { label: "INSTRUCTIONS", color: "#facc15", action: () => { this.screen = "instructions"; } },
      {
        label: `SOUND: ${this.soundEnabled ? "ON" : "OFF"}`,
        color: this.soundEnabled ? "#a78bfa" : "#94a3b8",
        action: () => { this.soundEnabled = !this.soundEnabled; },
      },
      { label: "CREDITS", color: "#fb923c", action: () => { this.screen = "credits"; } },
    ];

    items.forEach((item, i) => {
      const by = startY + i * (btnH + gap);
      this.uiButtons.push({ x: bx, y: by, w: btnW, h: btnH, action: item.action });

      ctx.fillStyle = "rgba(30, 41, 59, 0.94)";
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = item.color;
      ctx.font = "800 15px monospace";
      ctx.fillText(item.label, w / 2, by + 27);
    });

    ctx.restore();
  }

  drawInfoScreen(ctx, w, h, title, lines) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 34px system-ui, sans-serif";
    ctx.fillText(title, w / 2, h * 0.2);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 14px monospace";
    lines.forEach((line, i) => {
      ctx.fillText(line, w / 2, h * 0.32 + i * 32);
    });

    this.uiButtons = [];
    const btnW = 180;
    const btnH = 42;
    const bx = w / 2 - btnW / 2;
    const by = h * 0.78;
    this.uiButtons.push({ x: bx, y: by, w: btnW, h: btnH, action: () => { this.screen = "main"; } });

    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, btnW, btnH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = "800 14px monospace";
    ctx.fillText("BACK [ESC]", w / 2, by + 26);
    ctx.restore();
  }

  drawPauseMenu(ctx, w, h) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 40px system-ui, sans-serif";
    ctx.fillText("PAUSED", w / 2, h / 2 - 90);

    this.endScreenButtons = [];
    const btnW = 220;
    const btnH = 42;
    const bx = w / 2 - btnW / 2;
    const buttons = [
      { label: "RESUME [ESC]", color: "#4ade80", action: () => { this.isPaused = false; } },
      { label: "RESTART", color: "#38bdf8", action: () => this.startLevel(this.level) },
      { label: "MAIN MENU", color: "#f59e0b", action: () => { this.isPaused = false; this.screen = "main"; } },
    ];

    buttons.forEach((b, i) => {
      const by = h / 2 - 40 + i * 54;
      this.endScreenButtons.push({ x: bx, y: by, w: btnW, h: btnH, action: b.action });
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.font = "800 14px monospace";
      ctx.fillText(b.label, w / 2, by + 26);
    });

    ctx.restore();
  }

  drawGameOver(ctx, w, h) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = this.gameWon ? "#4ade80" : "#ef4444";
    ctx.font = "900 42px system-ui, sans-serif";
    ctx.fillText(this.gameWon ? "VICTORY!" : "GAME OVER", w / 2, h / 2 - 70);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 16px monospace";
    ctx.fillText(this.gameOverReason, w / 2, h / 2 - 32);

    ctx.fillStyle = "#fef08a";
    ctx.font = "800 22px monospace";
    ctx.fillText(`SCORE: ${this.gondola.score}`, w / 2, h / 2 + 4);

    if (this.gameWon) {
      const minCore = Math.round(Math.min(...this.kilnZones.map((k) => k.coreHealth)));
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "700 13px monospace";
      ctx.fillText(
        `ACTIVATIONS: ${this.activationCount}  |  TIME LEFT: ${Math.ceil(this.timeRemaining)}s  |  MIN CORE: ${minCore}%`,
        w / 2,
        h / 2 + 32
      );
    }

    // Action buttons (Instant Restart, Next Level, Level Select)
    this.endScreenButtons = [];
    const btnW = 150;
    const btnH = 40;
    const btnY = h / 2 + 60;
    const buttons = [];

    if (this.gameWon && this.level < 5) {
      buttons.push({
        label: "NEXT LEVEL",
        color: "#4ade80",
        action: () => this.startLevel(this.level + 1),
      });
    }
    buttons.push({
      label: "RESTART [R]",
      color: "#38bdf8",
      action: () => this.startLevel(this.level),
    });
    buttons.push({
      label: "LEVELS [M]",
      color: "#f59e0b",
      action: () => {
        this.screen = "menu";
      },
    });

    const totalW = buttons.length * btnW + (buttons.length - 1) * 14;
    let bx = w / 2 - totalW / 2;

    for (const b of buttons) {
      this.endScreenButtons.push({ x: bx, y: btnY, w: btnW, h: btnH, action: b.action });
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, btnY, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.font = "800 13px monospace";
      ctx.fillText(b.label, bx + btnW / 2, btnY + 25);
      bx += btnW + 14;
    }

    ctx.restore();
  }

  drawLevelSelect(ctx, w, h) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 36px system-ui, sans-serif";
    ctx.fillText("GONDOLA PYROMETER", w / 2, 64);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 14px monospace";
    ctx.fillText("SELECT A LEVEL (CLICK OR PRESS 1-5)", w / 2, 92);

    this.levelCardBounds = [];
    const cardW = Math.min(460, w - 48);
    const cardH = 56;
    const startY = 122;
    const gap = 14;
    const startX = (w - cardW) / 2;

    for (let i = 0; i < this.levelMeta.length; i++) {
      const meta = this.levelMeta[i];
      const y = startY + i * (cardH + gap);
      const isUnlocked = meta.id <= this.unlockedLevel;
      const isCompleted = this.completedLevels.includes(meta.id);

      this.levelCardBounds.push({ id: meta.id, x: startX, y, w: cardW, h: cardH });

      ctx.fillStyle = isUnlocked ? "rgba(30, 41, 59, 0.94)" : "rgba(15, 23, 42, 0.7)";
      ctx.strokeStyle = isCompleted ? "#4ade80" : isUnlocked ? meta.color : "#334155";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(startX, y, cardW, cardH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = isUnlocked ? "#f8fafc" : "#64748b";
      ctx.font = "800 16px system-ui, sans-serif";
      ctx.fillText(`${meta.id}. ${meta.name}`, startX + 18, y + 25);

      ctx.fillStyle = isUnlocked ? meta.color : "#475569";
      ctx.font = "700 11px monospace";
      ctx.fillText(`DIFFICULTY: ${meta.difficulty}`, startX + 18, y + 44);

      ctx.textAlign = "right";
      ctx.fillStyle = isCompleted ? "#4ade80" : isUnlocked ? "#38bdf8" : "#64748b";
      ctx.font = "800 12px monospace";
      const statusText = isCompleted ? "COMPLETED" : isUnlocked ? "UNLOCKED" : "LOCKED";
      ctx.fillText(statusText, startX + cardW - 18, y + 33);
    }

    // Back to Main Menu button
    this.uiButtons = [];
    const backW = 180;
    const backH = 38;
    const backX = w / 2 - backW / 2;
    const backY = startY + this.levelMeta.length * (cardH + gap) + 12;
    this.uiButtons.push({ x: backX, y: backY, w: backW, h: backH, action: () => { this.screen = "main"; } });

    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(backX, backY, backW, backH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "800 13px monospace";
    ctx.fillText("MAIN MENU [ESC]", w / 2, backY + 24);

    ctx.restore();
  }

  drawArcadeHUD(ctx, w, h) {
    // Top-left: Level, Score, Time, Activations, Objective Progress
    const leftW = Math.min(340, w * 0.44);
    const leftH = 92;
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(16, 14, leftW, leftH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef08a";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.fillText(`LVL ${this.level}: ${this.levelName.toUpperCase()}`, 28, 36);

    const mins = Math.floor(this.timeRemaining / 60);
    const secs = Math.floor(this.timeRemaining % 60).toString().padStart(2, "0");
    ctx.fillStyle = this.timeRemaining < 15 ? "#f87171" : "#38bdf8";
    ctx.font = "700 12px monospace";
    ctx.fillText(
      `SCORE: ${this.gondola.score.toString().padStart(6, "0")}  |  TIME: ${mins}:${secs}  |  ACT: ${this.activationCount}`,
      28,
      56
    );

    // Objective progress bar
    const objPct = Math.min(1, this.levelActivations / this.objectiveTarget);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 11px monospace";
    ctx.fillText(`OBJECTIVE: ${this.levelActivations}/${this.objectiveTarget} REGULATED`, 28, 76);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(28, 82, leftW - 24, 8);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(28, 82, (leftW - 24) * objPct, 8);

    // Top-right: Wind Strength & Conveyor Direction
    const windW = Math.min(250, w * 0.34);
    const windH = 82;
    const wx = w - windW - 16;
    const wy = 14;

    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.strokeStyle = this.wind.strength > 0.65 ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(wx, wy, windW, windH, 10);
    ctx.fill();
    ctx.stroke();

    const dirArrow = this.wind.dir > 0 ? ">>>" : "<<<";
    const windSpeed = Math.round(this.wind.strength * 45);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "800 12px monospace";
    ctx.fillText(`WIND ${dirArrow} ${windSpeed} m/s`, wx + 14, wy + 24);

    // Wind strength meter bar
    const wBarX = wx + 14;
    const wBarY = wy + 32;
    const wBarW = windW - 28;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(wBarX, wBarY, wBarW, 8);
    ctx.fillStyle = this.wind.strength > 0.7 ? "#ef4444" : this.wind.strength > 0.4 ? "#facc15" : "#38bdf8";
    ctx.fillRect(wBarX, wBarY, wBarW * this.wind.strength, 8);

    // Conveyor direction indicator
    const convDir = this.conveyorLanes[0].targetDir > 0 ? ">>> RIGHT" : "<<< LEFT";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 11px monospace";
    ctx.fillText(`CONVEYOR: ${convDir}`, wx + 14, wy + 62);

    // Bottom-right: Pyrometer Control Station (Kiln Temp + Fragile Core Condition)
    const panelW = Math.min(310, w * 0.42);
    const panelH = 128;
    const px = w - panelW - 16;
    const py = h - panelH - 16;
    const activeChannel = this.filamentChannels[this.activeChannelIndex];

    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = this.stationFlash.timer > 0 ? this.stationFlash.color : activeChannel.color;
    ctx.lineWidth = this.stationFlash.timer > 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.roundRect(px, py, panelW, panelH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 11px monospace";
    ctx.fillText("PYROMETER STATION  [1/2/3 or CLICK | SPACE]", px + 14, py + 20);

    // Three filament channel pills (clickable)
    this.channelPillBounds = [];
    const pillW = Math.floor((panelW - 40) / 3);
    for (let i = 0; i < this.filamentChannels.length; i++) {
      const ch = this.filamentChannels[i];
      const pillX = px + 14 + i * (pillW + 6);
      const pillY = py + 28;
      const pillH = 20;
      this.channelPillBounds.push({ x: pillX, y: pillY, w: pillW, h: pillH });
      const isSelected = i === this.activeChannelIndex;

      ctx.fillStyle = isSelected ? ch.color : "#1e293b";
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSelected ? "#0f172a" : ch.color;
      ctx.font = "800 10px monospace";
      ctx.fillText(`[${ch.key}] ${ch.label}`, pillX + 6, pillY + 14);
    }

    // Kiln temperature & Fragile core condition
    const minCore = Math.min(...this.kilnZones.map((k) => k.coreHealth));
    ctx.fillStyle = "#fb923c";
    ctx.font = "800 18px monospace";
    ctx.fillText(`KILN: ${this.gondola.temperature.toFixed(0)} K`, px + 14, py + 72);

    ctx.fillStyle = minCore > 60 ? "#4ade80" : minCore > 30 ? "#facc15" : "#f87171";
    ctx.font = "800 14px monospace";
    ctx.fillText(`CORE: ${Math.round(minCore)}%`, px + panelW - 102, py + 72);

    // Temperature bar gauge
    const barX = px + 14;
    const barY = py + 84;
    const barW = panelW - 28;
    const norm = Math.max(0, Math.min(1, (this.gondola.temperature - 900) / 480));

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY, barW, 10);

    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, "#38bdf8");
    barGrad.addColorStop(0.6, "#facc15");
    barGrad.addColorStop(1, "#ef4444");
    ctx.fillStyle = barGrad;
    ctx.fillRect(barX, barY, barW * norm, 10);

    // Fragile core condition bar
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY + 16, barW, 8);
    ctx.fillStyle = minCore > 60 ? "#22c55e" : minCore > 30 ? "#facc15" : "#ef4444";
    ctx.fillRect(barX, barY + 16, barW * (minCore / 100), 8);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const game = new GondolaPyrometerGame(canvas);
  game.init();
});
