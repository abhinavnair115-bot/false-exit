import {
  WORLD_W,
  WORLD_H,
  PLAYER_W,
  PLAYER_H,
  GRAVITY,
  JUMP_VEL,
  MOVE_SPEED,
  LEVEL_DEFS
} from './levels.js';

const BANNER_TEXT = 'LEVEL COMPLETE';

export class FalseExitGame {
  constructor(sound, callbacks = {}) {
    this.sound = sound;
    this.cb = callbacks;

    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'victory'
    this.levelIndex = 0;
    this.level = null;

    // Input state
    this.input = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpQueued: false,
      jumpBufferTimer: 0
    };

    // Persistent run & unlock stats
    this.totalDeaths = 0;
    this.levelDeaths = LEVEL_DEFS.map(() => 0);
    this.cleared = LEVEL_DEFS.map(() => false);
    this.gemsFound = new Set();
    this.level16Unlocked = false;
    this.loadProgress();
    this.runTime = 0;
    this.levelTime = 0;
    this.time = 0;

    // Remember Level 1 betrayed gap across instant respawns so crack visual helps
    this.betrayedGapIds = new Set();

    // Soft checkpoint for falling banner retry (L7 & L14)
    this.bannerCheckpoint = false;

    // Snap & Fake-End state
    this.snapFlash = 0;
    this.fakeEndTimer = 0;
    this.badgeTapCount = 0;
    this.badgeTapTimer = 0;

    // FX
    this.particles = [];
    this.popTexts = [];
    this.confetti = [];
    this.dustPuffs = [];
    this.shake = 0;
    this.transitionAlpha = 0;
    this.transitionDir = 0;
    this.pendingNextLevel = null;

    this.loadLevel(0, false);
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem('false-exit-progress-v2');
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.cleared)) {
        data.cleared.forEach((v, i) => {
          if (i < this.cleared.length) this.cleared[i] = Boolean(v);
        });
      }
      if (Array.isArray(data.gemsFound)) {
        data.gemsFound.forEach((id) => this.gemsFound.add(id));
      }
      if (data.level16Unlocked) {
        this.level16Unlocked = true;
      }
    } catch {}
  }

  saveProgress() {
    try {
      localStorage.setItem(
        'false-exit-progress-v2',
        JSON.stringify({
          cleared: this.cleared,
          gemsFound: Array.from(this.gemsFound),
          level16Unlocked: this.level16Unlocked
        })
      );
    } catch {}
  }

  startNewGame() {
    this.totalDeaths = 0;
    this.levelDeaths = LEVEL_DEFS.map(() => 0);
    this.runTime = 0;
    this.betrayedGapIds.clear();
    this.bannerCheckpoint = false;
    this.loadLevel(0, false);
    this.mode = 'playing';
    this.cb.onStateChange?.(this.getUIState());
  }

  startLevel(index) {
    this.betrayedGapIds.clear();
    this.bannerCheckpoint = false;
    this.loadLevel(Math.max(0, Math.min(LEVEL_DEFS.length - 1, index)), false);
    this.mode = 'playing';
    this.cb.onStateChange?.(this.getUIState());
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.cb.onStateChange?.(this.getUIState());
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.cb.onStateChange?.(this.getUIState());
    }
  }

  setInput(key, value) {
    if (key === 'jump') {
      if (value && !this.input.jumpHeld) {
        this.input.jumpQueued = true;
        this.input.jumpBufferTimer = 0.13;
      }
      this.input.jumpHeld = value;
    } else {
      this.input[key] = value;
    }
  }

  getUIState() {
    return {
      mode: this.mode,
      levelIndex: this.levelIndex,
      levelDef: LEVEL_DEFS[this.levelIndex],
      totalDeaths: this.totalDeaths,
      levelDeaths: this.levelDeaths,
      cleared: this.cleared,
      gemsFound: Array.from(this.gemsFound),
      level16Unlocked: this.level16Unlocked,
      runTime: this.runTime,
      controlsSwapped: this.state?.controlsSwapped ?? false,
      muted: this.sound.muted,
      hasPauseTrap: Boolean(this.level?.pauseCrush),
      pauseTrapDropped: Boolean(this.state?.pauseTrap?.state && this.state.pauseTrap.state !== 'idle')
    };
  }

  handleCanvasPointer(vx, vy) {
    if (this.mode !== 'playing') return false;

    // 1. Level 6 physical Pause button can still genuinely pause the game!
    if (this.state?.pauseTrap) {
      const pt = this.state.pauseTrap;
      if (vx >= pt.x - 6 && vx <= pt.x + pt.w + 6 && vy >= pt.y - 6 && vy <= pt.y + pt.h + 6) {
        this.togglePause();
        return true;
      }
    }

    // 2. Tap the corner LEVEL X badge 6 times to trigger "THE SNAP" easter egg!
    const bp = this.state?.badgePlatform;
    const bx = bp ? bp.x : 24;
    const by = bp ? bp.y : 24;
    const bw = bp ? bp.w : 108;
    const bh = bp ? bp.h : 30;
    if (vx >= bx - 6 && vx <= bx + bw + 6 && vy >= by - 6 && vy <= by + bh + 6) {
      this.badgeTapCount++;
      this.badgeTapTimer = 2.6;
      const rem = 6 - this.badgeTapCount;
      if (rem > 0) {
        this.sound.tick(0.9 + this.badgeTapCount * 0.16);
        this.pop(bx + bw / 2, by + bh + 18, `${this.badgeTapCount}/6`, '#ffe082', 0.55);
      } else {
        this.badgeTapCount = 0;
        this.badgeTapTimer = 0;
        this.triggerSnap();
      }
      return false;
    }

    return false;
  }

  loadLevel(index, isRespawn = false) {
    this.levelIndex = index;
    const def = LEVEL_DEFS[index];
    this.level = def;
    this.levelTime = 0;
    this.badgeTapCount = 0;
    this.badgeTapTimer = 0;

    if (!isRespawn) {
      this.bannerCheckpoint = false;
    }

    const bannerCfg = typeof def.fakeCompleteBanner === 'object' ? def.fakeCompleteBanner : null;
    const spawn =
      isRespawn && this.bannerCheckpoint
        ? bannerCfg
          ? { x: 240, y: bannerCfg.floorY - PLAYER_H }
          : { x: 640, y: 356 }
        : { ...def.spawn };

    this.player = {
      x: spawn.x,
      y: spawn.y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      onGround: false,
      coyote: 0,
      facing: 1,
      gravDir: 1,
      jumpCount: 0,
      dead: false,
      deathTimer: 0,
      won: false,
      squashX: 1,
      squashY: 1,
      runAnim: 0,
      blinkTimer: 1.5 + Math.random() * 2,
      surprised: 0
    };

    // Per-attempt mutable trap state
    this.state = {
      controlsSwapped: false,
      swapFlash: 0,
      fakeGapTrusts: 0,
      lastGapId: null,
      fakeGaps: (def.fakeGaps || []).map((g) => ({
        ...g,
        solid: true,
        collapsed: false,
        collapseAnim: 0,
        wasBetrayedBefore: this.betrayedGapIds.has(g.id),
        stepped: false
      })),
      slidingPit: def.slidingPit
        ? { ...def.slidingPit, vx: 0, stopped: false, engaged: false }
        : null,
      airScrollOffset: 0,
      doors: def.doors.map((d) => ({
        ...d,
        baseX: d.x,
        baseY: d.y,
        retract: 1, // 1 = extended spikes, 0 = retracted
        trapTriggered: false,
        vx: 0,
        vy: 0,
        leaping: false,
        leapDir: 0,
        legsPhase: 0,
        scared: 0,
        fallState: 'idle', // 'idle' | 'tipping' | 'fallen'
        fallAngle: 0,
        fallTimer: 0
      })),
      spikes: (def.spikes || []).map((s) => ({
        ...s,
        baseX: s.x,
        baseY: s.y
      })),
      swapCoins: (def.swapCoins || []).map((c) => ({ ...c, collected: false })),
      stillTimer: 0,
      stillTickAcc: 0,
      stillSpikePopup: null,
      eye: def.movingKills
        ? {
            phase: 'safe', // 'safe' | 'warn' | 'freeze'
            timer: 0,
            freezeGrace: 0,
            permanentlyOff: false,
            lastTick: 0
          }
        : null,
      ferry: def.ferryPlatform
        ? { ...def.ferryPlatform, vx: 0, done: false }
        : null,
      loneSpike: def.loneSpike
        ? {
            ...def.loneSpike,
            state: 'still', // 'still' | 'wake' | 'falling' | 'sliding' | 'stopped'
            timer: 0,
            vx: 0,
            vy: 0,
            flipped: false
          }
        : null,
      pauseTrap: def.pauseCrush
        ? {
            ...def.pauseCrush,
            state: 'idle', // 'idle' | 'rattle' | 'falling' | 'landed'
            timer: 0,
            vy: 0,
            rattleX: 0
          }
        : null,
      echoHistory: [],
      echoActive: false,
      echoSpikes: [],
      badgePlatform: def.levelBadgePlatform
        ? {
            ...def.levelBadgePlatform,
            x: def.levelBadgePlatform.startX,
            y: def.levelBadgePlatform.startY,
            prevX: def.levelBadgePlatform.startX,
            prevY: def.levelBadgePlatform.startY,
            state: 'corner', // 'corner' | 'shake' | 'moving' | 'docked'
            timer: 0,
            idleWait: 0
          }
        : null,
      banner: def.fakeCompleteBanner
        ? {
            phase: 'hidden', // 'hidden' | 'celebrate' | 'shake' | 'dropping' | 'done'
            timer: 0,
            dropIndex: 0,
            dropAcc: 0,
            letters: [],
            portal: null
          }
        : null,
      crumblingTiles: (def.crumblingTiles || []).map((t) => ({
        ...t,
        timer: 0,
        solid: true,
        collapsed: false,
        collapseAnim: 0,
        shakeX: 0
      })),
      hiddenGem: def.hiddenGem
        ? {
            ...def.hiddenGem,
            collected: this.gemsFound.has(def.hiddenGem.id)
          }
        : null,
      mirrorTriggeredSide: def.mirrorLineX ? 'left' : null,
      mirrorFlash: 0,
      snapUsed: false,
      snappedSolidIdx: new Set(),
      dynamicSolids: def.solids.map((s) => ({ ...s, snapped: false })),
      safetyWallLeft: false
    };

    this.particles = [];
    this.popTexts = [];
    this.confetti = [];
    this.dustPuffs = [];
    this.input.jumpQueued = false;
    this.input.jumpBufferTimer = 0;

    // If respawning on a fake-banner level (L7 or L14) after triggering it once, jump right back in!
    if (isRespawn && this.bannerCheckpoint && def.fakeCompleteBanner) {
      if (!bannerCfg?.fullArena) {
        this.state.safetyWallLeft = true;
      }
      if (this.state.badgePlatform) {
        this.state.badgePlatform.x = this.state.badgePlatform.targetX;
        this.state.badgePlatform.y = this.state.badgePlatform.targetY;
        this.state.badgePlatform.state = 'docked';
      }
      this.triggerFakeBanner(true);
    }

    this.cb.onStateChange?.(this.getUIState());
  }

  restartLevel() {
    this.loadLevel(this.levelIndex, true);
    if (this.mode === 'paused') {
      this.mode = 'playing';
    }
    this.cb.onStateChange?.(this.getUIState());
  }

  pop(x, y, text, color = '#fff4dc', life = 0.85) {
    this.popTexts.push({ x, y, text, color, life, maxLife: life, vy: -42 });
  }

  spawnDust(x, y, count = 6, color = 'rgba(255, 244, 220, 0.72)', spread = 90) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * spread * 2,
        vy: -Math.random() * spread * 0.9 - 10,
        size: 3 + Math.random() * 4,
        color,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        gravity: 220
      });
    }
  }

  spawnConfetti(x, y, count = 56) {
    const colors = ['#ffe082', '#ff8a65', '#fff4dc', '#81c784', '#64b5f6', '#f06292'];
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: x + (Math.random() - 0.5) * 260,
        y: y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 260,
        vy: -140 - Math.random() * 240,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: colors[i % colors.length],
        life: 1.5 + Math.random() * 1.2
      });
    }
  }

  killPlayer(reason = '') {
    const p = this.player;
    if (p.dead || p.won) return;
    p.dead = true;
    p.deathTimer = 0.34;
    p.surprised = 0.4;
    this.totalDeaths++;
    this.levelDeaths[this.levelIndex]++;
    this.shake = 10;
    this.sound.death();
    this.spawnDust(p.x + p.w / 2, p.y + p.h / 2, 18, this.level.palette.fg, 220);
    this.spawnDust(p.x + p.w / 2, p.y + p.h / 2, 8, this.level.palette.accent, 150);
    if (reason) {
      this.pop(p.x + p.w / 2, p.y - 12, reason, '#fff4dc', 0.78);
    }
    this.cb.onStateChange?.(this.getUIState());
  }

  completeLevel() {
    const p = this.player;
    if (p.won || p.dead) return;
    p.won = true;
    this.cleared[this.levelIndex] = true;
    if (this.level.triggersFakeEnd) {
      this.level16Unlocked = true;
    }
    this.saveProgress();
    this.sound.win();
    this.spawnConfetti(p.x + p.w / 2, p.y, 44);

    if (this.level.triggersFakeEnd) {
      // Show solemn fake "THE END" screen for 3 seconds, then SNAP it away to reveal Level 16!
      this.mode = 'fake-end';
      this.fakeEndTimer = 3.0;
      this.cb.onStateChange?.(this.getUIState());
      return;
    }

    this.pendingNextLevel = this.levelIndex + 1;
    this.transitionDir = 1;
  }

  spawnAshDust(x, y, w, h, color = '#d9c49c') {
    const count = Math.min(28, Math.max(8, Math.floor((w * h) / 260)));
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + Math.random() * w,
        y: y + Math.random() * h,
        vx: 30 + Math.random() * 130,
        vy: -25 - Math.random() * 80,
        size: 3 + Math.random() * 5,
        color,
        life: 0.65 + Math.random() * 0.65,
        maxLife: 1.3,
        gravity: -18
      });
    }
  }

  /**
   * "THE SNAP" easter egg:
   * Crisp finger-snap sound, blinding white flash, then HALF of all spikes and
   * HALF of eligible floor segments/platforms crumble into dust!
   * The Level Devil catch: the floor you're standing on might be in the unlucky half!
   */
  triggerSnap() {
    if (this.mode !== 'playing' || !this.state) return;
    this.sound.snap();
    this.snapFlash = 1.0;
    this.shake = 14;
    this.player.surprised = 0.7;

    // 1. Dust HALF of all active spikes
    const liveSpikes = this.state.spikes.filter((s) => s.active && !s.hiddenSafe);
    const shuffledSpikes = [...liveSpikes].sort(() => Math.random() - 0.5);
    const spikesToKill = Math.ceil(shuffledSpikes.length / 2);
    for (let i = 0; i < spikesToKill; i++) {
      const s = shuffledSpikes[i];
      s.active = false;
      this.spawnAshDust(s.x, s.y, s.w, s.h, this.level.palette.accent);
    }

    // 2. Dust HALF of modular/eligible platforms & floor blocks
    // On single-slab levels, slice a 72px chunk directly beneath the player into the 50% lottery!
    const p = this.player;
    const pcx = p.x + p.w / 2;
    let eligible = this.state.dynamicSolids.filter(
      (s) =>
        !s.snapped &&
        (s.kind === 'snap-floor' || s.kind === 'snap-platform' || s.kind === 'platform')
    );

    if (eligible.length === 0) {
      // Slice wide floor slabs into modular 72px chunks (leaving walls & door ledge intact)
      const sliced = [];
      for (const s of this.state.dynamicSolids) {
        if (s.kind === 'solid' && s.w >= 180 && s.y >= 340) {
          const chunkW = 72;
          let cx = s.x;
          while (cx < s.x + s.w) {
            const w = Math.min(chunkW, s.x + s.w - cx);
            const hasDoor = this.state.doors.some(
              (d) => !d.hidden && d.x + d.w > cx && d.x < cx + w && Math.abs(d.y + d.h - s.y) < 12
            );
            sliced.push({
              ...s,
              x: cx,
              w,
              kind: hasDoor || w < 44 ? 'goal-solid' : 'snap-floor',
              snapped: false
            });
            cx += w;
          }
        } else {
          sliced.push(s);
        }
      }
      this.state.dynamicSolids = sliced;
      eligible = this.state.dynamicSolids.filter((s) => !s.snapped && s.kind === 'snap-floor');
    }

    // Shuffle and dust HALF of them — including possibly the one right under the player!
    const shuffledSolids = [...eligible].sort(() => Math.random() - 0.5);
    const solidsToKill = Math.ceil(shuffledSolids.length / 2);
    let lostMyFloor = false;
    for (let i = 0; i < solidsToKill; i++) {
      const s = shuffledSolids[i];
      s.snapped = true;
      this.spawnAshDust(s.x, s.y, s.w, Math.min(s.h, 64), '#e8cf9b');
      if (pcx >= s.x && pcx <= s.x + s.w && Math.abs(p.y + p.h - s.y) <= 10) {
        lostMyFloor = true;
      }
    }

    // Also dust half of crumbling tiles if present!
    const liveTiles = this.state.crumblingTiles.filter((t) => t.solid);
    if (liveTiles.length > 0) {
      const shuffledTiles = [...liveTiles].sort(() => Math.random() - 0.5);
      for (let i = 0; i < Math.ceil(shuffledTiles.length / 2); i++) {
        const t = shuffledTiles[i];
        t.solid = false;
        t.collapsed = true;
        t.collapseAnim = 0.05;
        this.spawnAshDust(t.x, t.y, t.w, t.h, '#e8cf9b');
        if (pcx >= t.x && pcx <= t.x + t.w && Math.abs(p.y + p.h - t.y) <= 10) {
          lostMyFloor = true;
        }
      }
    }

    this.state.snapUsed = true;
    this.pop(
      WORLD_W / 2,
      190,
      lostMyFloor ? 'SNAP! ...UNLUCKY.' : 'SNAP!',
      '#fff8e1',
      1.15
    );
  }

  triggerFakeBanner(fast = false) {
    const b = this.state.banner;
    if (!b || b.phase !== 'hidden') return;
    const cfg = typeof this.level.fakeCompleteBanner === 'object' ? this.level.fakeCompleteBanner : null;
    this.bannerCheckpoint = true;
    if (!cfg?.fullArena) {
      this.state.safetyWallLeft = true;
    }

    // Hide the door now that you "finished"
    for (const d of this.state.doors) {
      d.hidden = true;
    }

    // Build individual drop-hazard letters
    const chars = BANNER_TEXT.split('');
    const totalW = chars.length * 36;
    const startX = WORLD_W / 2 - totalW / 2 + 18;
    b.letters = chars.map((ch, idx) => ({
      ch,
      homeX: startX + idx * 36,
      homeY: 112,
      x: startX + idx * 36,
      y: 112,
      w: 28,
      h: 38,
      targetX: 540,
      vy: 0,
      state: 'banner', // 'banner' | 'warn' | 'falling' | 'landed' | 'space'
      warnTimer: 0,
      rot: 0,
      vrot: 0
    }));

    const lanes = cfg?.fullArena
      ? [110, 210, 310, 410, 510, 610, 710, 810, 876]
      : [556, 616, 676, 736, 796, 856, 902];
    const order = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13];
    order.forEach((charIdx, i) => {
      const l = b.letters[charIdx];
      if (!l) return;
      l.targetX = lanes[(i * 2 + Math.floor(i / 4)) % lanes.length];
    });
    b.dropOrder = order;
    b.dropIndex = 0;
    b.dropAcc = 0;

    if (fast) {
      b.phase = 'shake';
      b.timer = 0.25;
      this.sound.fakeWinBetray();
      this.shake = 7;
    } else {
      b.phase = 'celebrate';
      b.timer = 0.9;
      this.sound.win();
      this.spawnConfetti(WORLD_W / 2, 120, 68);
    }
  }

  getActiveSolids() {
    const solids = this.state.dynamicSolids
      ? this.state.dynamicSolids.filter((s) => !s.snapped)
      : [...this.level.solids];

    // If Level 1 has a sliding pit, replace the last floor rect dynamically (unless snapped!)
    if (this.state.slidingPit && !this.state.snapUsed) {
      solids.pop();
      const sp = this.state.slidingPit;
      if (sp.x > sp.floorStart) {
        solids.push({
          x: sp.floorStart,
          y: sp.floorY,
          w: sp.x - sp.floorStart,
          h: sp.floorH,
          kind: 'solid'
        });
      }
      const rightStart = sp.x + sp.w;
      if (sp.floorEnd > rightStart) {
        solids.push({
          x: rightStart,
          y: sp.floorY,
          w: sp.floorEnd - rightStart,
          h: sp.floorH,
          kind: 'solid'
        });
      }
    }

    // Fake gaps act as solid floors until collapsed!
    for (const g of this.state.fakeGaps) {
      if (g.solid) {
        solids.push({ x: g.x, y: g.y, w: g.w, h: g.h, kind: 'fake-gap', gapRef: g });
      }
    }

    // Crumbling floor tiles (Levels 13 & 15)
    for (const ct of this.state.crumblingTiles) {
      if (ct.solid) {
        solids.push({ x: ct.x, y: ct.y, w: ct.w, h: ct.h, kind: 'crumble-tile', tileRef: ct });
      }
    }

    // Level 5 moving ferry platform
    if (this.state.ferry) {
      solids.push({
        x: this.state.ferry.x,
        y: this.state.ferry.y,
        w: this.state.ferry.w,
        h: this.state.ferry.h,
        kind: 'ferry'
      });
    }

    // Level 6 landed Pause button becomes a stepping stone!
    if (this.state.pauseTrap && this.state.pauseTrap.state === 'landed') {
      const pt = this.state.pauseTrap;
      solids.push({ x: pt.x, y: pt.y, w: pt.w, h: pt.h, kind: 'pause-block' });
    }

    // Level 7 corner badge platform
    if (this.state.badgePlatform) {
      const bp = this.state.badgePlatform;
      solids.push({ x: bp.x, y: bp.y, w: bp.w, h: bp.h, kind: 'badge-platform' });
    }

    // Level 7 invisible safety barrier during banner dodge so you stay inside the arena
    if (this.state.safetyWallLeft) {
      solids.push({ x: 500, y: 0, w: 16, h: WORLD_H, kind: 'invisible' });
    }

    return solids;
  }

  update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    // Update particles & confetti even during transitions
    this.updateFX(dt);
    if (this.snapFlash > 0) this.snapFlash = Math.max(0, this.snapFlash - dt * 2.2);

    // Fake "THE END" screen after beating Level 15 -> waits 3.0s, then SNAPS into Level 16!
    if (this.mode === 'fake-end') {
      this.fakeEndTimer -= dt;
      if (this.fakeEndTimer <= 0) {
        this.sound.snap();
        this.snapFlash = 1.0;
        this.shake = 14;
        this.loadLevel(15, false); // Index 15 = Level 16 ("THE SNAP")
        this.mode = 'playing';
        this.pop(WORLD_W / 2, 180, 'NOT THE END.', '#ffe082', 1.5);
        this.cb.onStateChange?.(this.getUIState());
      }
      return;
    }

    if (this.mode !== 'playing') {
      return;
    }

    // Handle smooth fade transition to next level
    if (this.transitionDir !== 0) {
      this.transitionAlpha += this.transitionDir * dt * 3.8;
      if (this.transitionDir > 0 && this.transitionAlpha >= 1) {
        this.transitionAlpha = 1;
        if (this.pendingNextLevel !== null && this.pendingNextLevel < LEVEL_DEFS.length) {
          this.loadLevel(this.pendingNextLevel, false);
          this.pendingNextLevel = null;
          this.transitionDir = -1;
        } else {
          this.transitionDir = 0;
          this.transitionAlpha = 0;
          this.mode = 'victory';
          this.sound.grandWin();
          this.cb.onStateChange?.(this.getUIState());
        }
      } else if (this.transitionDir < 0 && this.transitionAlpha <= 0) {
        this.transitionAlpha = 0;
        this.transitionDir = 0;
      }
      return;
    }

    this.runTime += dt;
    this.levelTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 36);
    if (this.state.swapFlash > 0) this.state.swapFlash = Math.max(0, this.state.swapFlash - dt);
    if (this.state.mirrorFlash > 0) this.state.mirrorFlash = Math.max(0, this.state.mirrorFlash - dt);
    if (this.badgeTapTimer > 0) {
      this.badgeTapTimer -= dt;
      if (this.badgeTapTimer <= 0) this.badgeTapCount = 0;
    }

    const p = this.player;

    if (p.dead) {
      p.deathTimer -= dt;
      if (p.deathTimer <= 0) {
        this.loadLevel(this.levelIndex, true);
      }
      return;
    }

    if (p.won) return;

    // Update moving platforms/traps BEFORE resolving player physics
    this.updateBadgePlatform(dt);
    this.updateFerry(dt);

    // Build current solid list
    const solids = this.getActiveSolids();

    // Player horizontal input (swap if cursed coin was collected!)
    let moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (this.state.controlsSwapped) {
      moveDir = -moveDir;
    }

    // Level 5 "moving is deadly" check
    if (this.state.eye) {
      this.updateEye(dt, moveDir);
      if (p.dead) return;
    }

    // Smooth responsive horizontal movement
    const accel = p.onGround ? 2450 : 1900;
    const decel = p.onGround ? 2650 : 620;
    if (moveDir !== 0) {
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > MOVE_SPEED) {
        p.vx = Math.sign(p.vx) * MOVE_SPEED;
      }
      p.facing = moveDir;
    } else {
      const sign = Math.sign(p.vx);
      const mag = Math.max(0, Math.abs(p.vx) - decel * dt);
      p.vx = sign * mag;
    }

    // Jump buffer & coyote time
    if (this.input.jumpBufferTimer > 0) {
      this.input.jumpBufferTimer -= dt;
    }
    if (p.onGround) {
      p.coyote = 0.11;
    } else {
      p.coyote = Math.max(0, p.coyote - dt);
    }

    if (this.input.jumpBufferTimer > 0 && p.coyote > 0) {
      this.executeJump();
    }

    // Variable jump height (short hop when releasing early)
    if (!this.input.jumpHeld && p.vy * p.gravDir < -160) {
      p.vy *= 0.88;
    }

    // Gravity
    p.vy += GRAVITY * p.gravDir * dt;
    p.vy = Math.max(-920, Math.min(920, p.vy));

    // Level 1 Sliding Pit follows horizontal speed in mid-air, stops if you hesitate!
    this.updateSlidingPit(dt, moveDir);

    // Move & resolve X
    p.x += p.vx * dt;
    for (const s of solids) {
      if (this.aabb(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
        if (p.vx > 0) {
          p.x = s.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = s.x + s.w;
          p.vx = 0;
        }
      }
    }

    // Move & resolve Y
    const wasOnGround = p.onGround;
    p.onGround = false;
    p.y += p.vy * dt;
    let landedOnGap = null;

    for (const s of solids) {
      if (this.aabb(p.x, p.y, p.w, p.h, s.x, s.y, s.w, s.h)) {
        if (p.vy > 0) {
          p.y = s.y - p.h;
          p.vy = 0;
          if (p.gravDir === 1) {
            p.onGround = true;
            if (s.kind === 'fake-gap') landedOnGap = s.gapRef;
          }
        } else if (p.vy < 0) {
          p.y = s.y + s.h;
          p.vy = 0;
          if (p.gravDir === -1) {
            p.onGround = true;
          }
        }
      }
    }

    // Also detect walking horizontally over a fake gap!
    if (!landedOnGap && p.onGround && p.gravDir === 1) {
      for (const g of this.state.fakeGaps) {
        if (!g.solid) continue;
        const footY = p.y + p.h;
        if (Math.abs(footY - g.y) <= 2 && p.x + p.w > g.x + 6 && p.x < g.x + g.w - 6) {
          landedOnGap = g;
          break;
        }
      }
    }

    if (landedOnGap) {
      this.handleFakeGapStep(landedOnGap);
    } else if (p.onGround) {
      // Check if player walked completely off a fake gap onto solid land
      const overAnyGap = this.state.fakeGaps.some(
        (g) => p.x + p.w > g.x && p.x < g.x + g.w
      );
      if (!overAnyGap) {
        this.state.lastGapId = null;
      }
    }

    if (!wasOnGround && p.onGround) {
      this.sound.land();
      p.squashX = 1.24;
      p.squashY = 0.78;
      this.spawnDust(p.x + p.w / 2, p.gravDir === 1 ? p.y + p.h : p.y, 4, this.level.palette.accent, 65);
    }

    // Squash/stretch relaxation & animation
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 15);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 15);
    if (p.onGround && Math.abs(p.vx) > 25) {
      p.runAnim += dt * 14;
    } else {
      p.runAnim = 0;
    }
    p.blinkTimer -= dt;
    if (p.blinkTimer <= -0.14) p.blinkTimer = 2 + Math.random() * 2.5;
    if (p.surprised > 0) p.surprised -= dt;

    // Level 2 air-scroll floor (quietly scrolls backward ONLY while airborne!)
    if (this.level.airScrollFloor && !p.onGround) {
      const cfg = this.level.airScrollFloor;
      this.state.airScrollOffset = Math.min(
        cfg.maxShift,
        this.state.airScrollOffset + cfg.speed * dt
      );
      for (const s of this.state.spikes) {
        if (s.scrollsWithAir) {
          s.x = Math.max(46, s.baseX - this.state.airScrollOffset);
        }
      }
    }

    // Update other level traps & interactions
    this.updateFakeGapsCollapse(dt);
    this.updateCrumblingTiles(dt);
    this.updateMirrorLine();
    this.updateHiddenGem();
    this.updateSwapCoins();
    this.updateStillnessTrap(dt);
    this.updateLoneSpike(dt);
    this.updatePauseTrap(dt);
    this.updateEchoSpikes(dt);
    this.updateDoors(dt);
    this.updateFakeBanner(dt);

    if (p.dead || p.won) return;

    // Check spikes collision (forgiving 4px inner margin so deaths feel fair!)
    for (const s of this.state.spikes) {
      if (!s.active || s.hiddenSafe) continue;
      if (this.aabb(p.x + 3, p.y + 3, p.w - 6, p.h - 6, s.x + 3, s.y + 4, s.w - 6, s.h - 6)) {
        this.killPlayer();
        return;
      }
    }

    // Out of bounds fall
    if (p.y > WORLD_H + 50 || p.y < -90) {
      this.killPlayer();
    }
  }

  executeJump() {
    const p = this.player;
    this.input.jumpQueued = false;
    this.input.jumpBufferTimer = 0;
    p.coyote = 0;
    p.onGround = false;
    p.jumpCount++;

    if (this.level.flipOnSecondJump && p.jumpCount % 2 === 0) {
      // SECOND jump flips gravity!
      p.gravDir *= -1;
      p.vy = 180 * p.gravDir;
      p.squashX = 0.72;
      p.squashY = 1.32;
      p.surprised = 0.35;
      this.shake = 4;
      this.sound.flip();
      this.pop(p.x + p.w / 2, p.y - 10, 'FLIP!', this.level.palette.accent, 0.55);
      this.spawnDust(p.x + p.w / 2, p.y + p.h / 2, 10, this.level.palette.accent, 110);
      return;
    }

    p.vy = JUMP_VEL * p.gravDir;
    p.squashX = 0.78;
    p.squashY = 1.24;
    this.sound.jump();
    this.spawnDust(p.x + p.w / 2, p.gravDir === 1 ? p.y + p.h : p.y, 5, this.level.palette.accent, 80);
  }

  handleFakeGapStep(gap) {
    if (this.state.lastGapId === gap.id) return;
    this.state.lastGapId = gap.id;
    this.state.fakeGapTrusts++;

    if (this.state.fakeGapTrusts >= 3) {
      // Third trust betrays you!
      gap.solid = false;
      gap.collapsed = true;
      gap.collapseAnim = 0.01;
      this.betrayedGapIds.add(gap.id);
      this.sound.crack();
      this.shake = 6;
      this.player.surprised = 0.5;
      this.spawnDust(gap.x + gap.w / 2, gap.y + 8, 12, this.level.palette.fg, 120);
      this.pop(gap.x + gap.w / 2, gap.y - 18, 'SIKE.', this.level.palette.accent, 0.75);
    } else {
      // Teach the player to trust it!
      gap.stepped = true;
      this.sound.click();
      this.pop(
        gap.x + gap.w / 2,
        gap.y - 18,
        this.state.fakeGapTrusts === 1 ? 'safe.' : 'still safe!',
        this.level.palette.accent,
        0.65
      );
    }
  }

  updateFakeGapsCollapse(dt) {
    for (const g of this.state.fakeGaps) {
      if (g.collapsed && g.collapseAnim < 1) {
        g.collapseAnim = Math.min(1, g.collapseAnim + dt * 3.5);
      }
    }
  }

  updateCrumblingTiles(dt) {
    const p = this.player;
    const standingStill = Math.abs(p.vx) < 26;
    for (const ct of this.state.crumblingTiles) {
      if (ct.collapsed) {
        ct.collapseAnim = Math.min(1, ct.collapseAnim + dt * 3.2);
        continue;
      }
      if (!ct.solid) continue;
      const onTile =
        p.onGround &&
        p.gravDir === 1 &&
        Math.abs(p.y + p.h - ct.y) <= 3 &&
        p.x + p.w > ct.x + 2 &&
        p.x < ct.x + ct.w - 2;
      if (onTile) {
        const rate = standingStill ? 1 / ct.standLimit : 1 / ct.walkLimit;
        ct.timer += dt * rate;
        ct.shakeX = Math.sin(this.time * 65 + ct.x) * Math.min(3.5, ct.timer * 3.5);
        if (ct.timer >= 1) {
          ct.solid = false;
          ct.collapsed = true;
          ct.collapseAnim = 0.02;
          ct.shakeX = 0;
          this.sound.crumble();
          this.spawnDust(ct.x + ct.w / 2, ct.y + 8, 8, this.level.palette.fg, 95);
        }
      } else {
        ct.shakeX = 0;
        ct.timer = Math.max(0, ct.timer - dt * 0.4);
      }
    }
  }

  updateMirrorLine() {
    const mx = this.level.mirrorLineX;
    if (!mx) return;
    const pcx = this.player.x + this.player.w / 2;
    const side = pcx >= mx ? 'right' : 'left';
    if (side !== this.state.mirrorTriggeredSide) {
      this.state.mirrorTriggeredSide = side;
      this.state.controlsSwapped = side === 'right';
      this.state.swapFlash = 0.9;
      this.state.mirrorFlash = 0.5;
      this.sound.mirror();
      this.player.surprised = 0.35;
      this.pop(
        mx,
        this.player.y - 20,
        side === 'right' ? '⇄ MIRRORED!' : '⇄ NORMAL',
        '#fff4dc',
        0.85
      );
      this.cb.onStateChange?.(this.getUIState());
    }
  }

  updateHiddenGem() {
    const gem = this.state.hiddenGem;
    if (!gem || gem.collected) return;
    const p = this.player;
    const dx = p.x + p.w / 2 - gem.x;
    const dy = p.y + p.h / 2 - gem.y;
    if (dx * dx + dy * dy <= 24 * 24) {
      gem.collected = true;
      this.gemsFound.add(gem.id);
      this.saveProgress();
      this.sound.gem();
      this.spawnDust(gem.x, gem.y, 14, gem.color, 150);
      const count = this.gemsFound.size;
      this.pop(gem.x, gem.y - 22, `♦ ${count}/6`, gem.color, 1.0);
      this.cb.onStateChange?.(this.getUIState());
      if (count >= 6) {
        // Collecting all 6 tiny gems triggers THE SNAP easter egg!
        this.triggerSnap();
      }
    }
  }

  updateSlidingPit(dt, moveDir) {
    const sp = this.state.slidingPit;
    if (!sp || sp.stopped) return;
    const p = this.player;

    if (p.x > 610 && p.x < 855) {
      if (!p.onGround && p.vx > 35 && moveDir > 0) {
        // Slide along matching the player's horizontal jump speed!
        sp.engaged = true;
        sp.vx = p.vx * 0.94;
        sp.x = Math.min(sp.maxX, Math.max(sp.minX, sp.x + sp.vx * dt));
      } else if (sp.engaged && (moveDir <= 0 || Math.abs(p.vx) < 60)) {
        // The player hesitated -> lock the pit right here!
        sp.stopped = true;
        sp.vx = 0;
        this.sound.thud();
        this.spawnDust(sp.x + sp.w / 2, sp.floorY, 8, this.level.palette.accent, 75);
        this.pop(sp.x + sp.w / 2, sp.floorY - 26, 'oh.', this.level.palette.accent, 0.65);
      }
    }
  }

  updateSwapCoins() {
    const p = this.player;
    for (const c of this.state.swapCoins) {
      if (c.collected) continue;
      const dx = p.x + p.w / 2 - c.x;
      const dy = p.y + p.h / 2 - c.y;
      if (dx * dx + dy * dy <= (c.r + 16) * (c.r + 16)) {
        c.collected = true;
        this.state.controlsSwapped = !this.state.controlsSwapped;
        this.state.swapFlash = 1.4;
        p.surprised = 0.5;
        this.sound.coinSwap();
        this.spawnDust(c.x, c.y, 12, '#ffe082', 140);
        this.pop(c.x, c.y - 22, '⇄ SWAPPED!', '#fff4dc', 0.95);
        this.cb.onStateChange?.(this.getUIState());
      }
    }
  }

  updateStillnessTrap(dt) {
    const cfg = this.level.stillnessKills;
    if (!cfg) return;
    const p = this.player;
    const standingStill = p.onGround && Math.abs(p.vx) < 22;

    if (standingStill) {
      this.state.stillTimer += dt;
      this.state.stillTickAcc += dt;
      if (this.state.stillTickAcc >= 0.16) {
        this.state.stillTickAcc = 0;
        this.sound.tick(0.9 + this.state.stillTimer * 1.1);
      }
      if (this.state.stillTimer >= cfg.grace) {
        this.state.stillSpikePopup = { x: p.x - 2, y: p.y + p.h - 24 };
        this.killPlayer('MOVE!');
      }
    } else {
      this.state.stillTimer = Math.max(0, this.state.stillTimer - dt * 4);
      this.state.stillTickAcc = 0;
    }
  }

  updateEye(dt, moveDir) {
    const eye = this.state.eye;
    const cfg = this.level.movingKills;
    const p = this.player;

    if (p.x >= cfg.safeZoneX) {
      eye.permanentlyOff = true;
      eye.phase = 'safe';
      return;
    }

    eye.timer += dt;
    if (eye.phase === 'safe' && eye.timer >= cfg.safeDuration) {
      eye.phase = 'warn';
      eye.timer = 0;
      this.sound.tick(1.0);
    } else if (eye.phase === 'warn' && eye.timer >= cfg.warnDuration) {
      eye.phase = 'freeze';
      eye.timer = 0;
      eye.freezeGrace = 0.16; // snappy fair reaction window
      this.sound.tick(1.7);
    } else if (eye.phase === 'freeze') {
      if (eye.freezeGrace > 0) {
        eye.freezeGrace -= dt;
      } else {
        // Active input movement kills you (passive riding on ferry is 100% safe!)
        if (moveDir !== 0 || this.input.jumpQueued) {
          this.killPlayer('SAID FREEZE!');
          return;
        }
      }
      if (eye.timer >= cfg.freezeDuration) {
        eye.phase = 'safe';
        eye.timer = 0;
      }
    }
  }

  updateFerry(dt) {
    const f = this.state.ferry;
    if (!f || f.done) return;
    const p = this.player;
    const oldX = f.x;
    f.x += f.speed * dt;
    if (f.x >= f.maxX) {
      f.x = f.maxX;
      f.done = true;
    }
    const dx = f.x - oldX;
    // Carry player smoothly if standing on the ferry!
    const onFerry =
      p.onGround &&
      Math.abs(p.y + p.h - f.y) <= 3 &&
      p.x + p.w > oldX + 2 &&
      p.x < oldX + f.w - 2;
    if (onFerry) {
      p.x += dx;
    }
  }

  updateLoneSpike(dt) {
    const ls = this.state.loneSpike;
    if (!ls || !ls.wakesUp) return;
    const p = this.player;

    if (ls.state === 'still' && p.x > 165) {
      ls.state = 'wake';
      ls.timer = 0.24;
      this.sound.wake();
      this.shake = 4;
      p.surprised = 0.45;
      this.pop(ls.x + ls.w / 2, ls.y - 18, 'FINALLY.', '#fff4dc', 1.0);
      this.spawnDust(ls.x + ls.w / 2, ls.y, 6, this.level.palette.accent, 65);
    } else if (ls.state === 'wake') {
      ls.timer -= dt;
      if (ls.timer <= 0) {
        ls.state = 'falling';
        ls.vy = 0;
      }
    } else if (ls.state === 'falling') {
      ls.vy += 1800 * dt;
      ls.y += ls.vy * dt;
      if (ls.y >= 396) {
        ls.y = 396;
        ls.vy = 0;
        ls.flipped = true;
        ls.state = 'sliding';
        ls.vx = 215;
        this.sound.thud();
        this.shake = 4;
        this.spawnDust(ls.x + ls.w / 2, 420, 8, this.level.palette.accent, 90);
      }
    } else if (ls.state === 'sliding') {
      ls.x += ls.vx * dt;
      if (ls.x >= 352) {
        ls.x = 352;
        ls.vx = 0;
        ls.state = 'stopped';
        this.sound.click();
      }
    }

    // Active hazard once moving!
    if (ls.state !== 'still') {
      if (this.aabb(p.x + 3, p.y + 3, p.w - 6, p.h - 6, ls.x + 4, ls.y + 4, ls.w - 8, ls.h - 6)) {
        this.killPlayer('WAITED 5 LEVELS!');
      }
    }
  }

  updatePauseTrap(dt) {
    const pt = this.state.pauseTrap;
    if (!pt) return;
    const p = this.player;

    if (pt.state === 'idle' && p.x > pt.triggerX) {
      pt.state = 'rattle';
      pt.timer = 0.28;
      this.sound.wake();
      this.pop(pt.x + pt.w / 2, pt.y + pt.h + 18, '!!', this.level.palette.accent, 0.55);
    } else if (pt.state === 'rattle') {
      pt.timer -= dt;
      pt.rattleX = Math.sin(this.time * 65) * 4;
      if (pt.timer <= 0) {
        pt.rattleX = 0;
        pt.state = 'falling';
        pt.vy = 80;
        this.cb.onStateChange?.(this.getUIState());
      }
    } else if (pt.state === 'falling') {
      pt.vy += 1750 * dt;
      pt.y += pt.vy * dt;
      // Crush check while falling!
      if (this.aabb(p.x + 3, p.y + 3, p.w - 6, p.h - 6, pt.x + 2, pt.y + 2, pt.w - 4, pt.h - 2)) {
        this.killPlayer('PAUSED.');
      }
      if (pt.y >= pt.landY) {
        pt.y = pt.landY;
        pt.vy = 0;
        pt.state = 'landed';
        this.shake = 9;
        this.sound.thud();
        this.spawnDust(pt.x + pt.w / 2, pt.landY + pt.h, 14, this.level.palette.accent, 140);
      }
    }
  }

  updateEchoSpikes(dt) {
    const cfg = this.level.echoSpikes;
    if (!cfg) return;
    if (cfg.stopOnBanner && this.state.banner && this.state.banner.phase !== 'hidden') {
      this.state.echoSpikes = [];
      return;
    }

    const p = this.player;
    if (!this.state.echoActive && p.x >= cfg.startX) {
      this.state.echoActive = true;
      this.state.echoHistory = [];
    }
    if (!this.state.echoActive) return;

    this.state.echoHistory.push({
      t: this.levelTime,
      x: p.x + p.w / 2,
      y: p.y + p.h / 2
    });

    // Keep only ~2.5 seconds of history
    while (this.state.echoHistory.length > 0 && this.levelTime - this.state.echoHistory[0].t > 2.6) {
      this.state.echoHistory.shift();
    }

    this.state.echoSpikes = [];
    for (let i = 0; i < cfg.count; i++) {
      const targetTime = this.levelTime - (cfg.delay + i * 0.24);
      const sample = this.findHistorySample(targetTime);
      if (sample) {
        this.state.echoSpikes.push({ x: sample.x - 11, y: sample.y - 11, w: 22, h: 22 });
        if (this.aabb(p.x + 5, p.y + 5, p.w - 10, p.h - 10, sample.x - 7, sample.y - 7, 14, 14)) {
          this.killPlayer('1s AGO!');
          return;
        }
      }
    }
  }

  findHistorySample(targetTime) {
    const hist = this.state.echoHistory;
    if (hist.length === 0 || hist[0].t > targetTime) return null;
    for (let i = hist.length - 1; i >= 0; i--) {
      if (hist[i].t <= targetTime) return hist[i];
    }
    return null;
  }

  updateBadgePlatform(dt) {
    const bp = this.state.badgePlatform;
    if (!bp) return;
    bp.prevX = bp.x;
    bp.prevY = bp.y;
    const p = this.player;

    if (bp.state === 'corner') {
      bp.idleWait += dt;
      if (p.x >= bp.triggerX || bp.idleWait >= 1.35) {
        bp.state = 'shake';
        bp.timer = 0.22;
        this.sound.wake();
        this.pop(bp.x + bp.w / 2, bp.y + bp.h + 18, 'NEED A LIFT?', this.level.palette.accent, 0.9);
      }
    } else if (bp.state === 'shake') {
      bp.timer -= dt;
      if (bp.timer <= 0) {
        bp.state = 'moving';
        bp.timer = 0;
      }
    } else if (bp.state === 'moving') {
      bp.timer += dt;
      const t = Math.min(1, bp.timer / 0.68);
      const ease = 1 - Math.pow(1 - t, 3);
      bp.x = bp.startX + (bp.targetX - bp.startX) * ease;
      bp.y = bp.startY + (bp.targetY - bp.startY) * ease;
      // Carry player if riding!
      const dx = bp.x - bp.prevX;
      const dy = bp.y - bp.prevY;
      if (
        p.onGround &&
        Math.abs(p.y + p.h - bp.prevY) <= 4 &&
        p.x + p.w > bp.prevX &&
        p.x < bp.prevX + bp.w
      ) {
        p.x += dx;
        p.y += dy;
      }
      if (t >= 1) {
        bp.state = 'docked';
        this.sound.thud();
        this.shake = 5;
        this.spawnDust(bp.x + bp.w / 2, bp.y + bp.h, 10, this.level.palette.accent, 110);
      }
    }
  }

  updateDoors(dt) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    for (const d of this.state.doors) {
      if (d.hidden) continue;
      const dcx = d.x + d.w / 2;
      const dcy = d.y + d.h / 2;
      const dist = Math.hypot(pcx - dcx, pcy - dcy);

      if (d.mode === 'normal') {
        if (this.aabb(p.x, p.y, p.w, p.h, d.x + 6, d.y + 8, d.w - 12, d.h - 8)) {
          this.completeLevel();
          return;
        }
      } else if (d.mode === 'trap') {
        if (dist < 42 && !d.trapTriggered) {
          d.trapTriggered = true;
          this.sound.wake();
          this.killPlayer('WRONG DOOR!');
          return;
        }
      } else if (d.mode === 'retract-spikes') {
        // Menacing spikes retract at the VERY last second!
        const target = dist < d.retractDist ? 0 : 1;
        if (target === 0 && d.retract === 1) {
          this.sound.retract();
          this.pop(dcx, d.y - 16, 'nice try.', this.level.palette.accent, 0.7);
        }
        d.retract += (target - d.retract) * Math.min(1, dt * 18);
        if (target === 0 && d.retract < 0.08) d.retract = 0;
        if (this.aabb(p.x, p.y, p.w, p.h, d.x + 6, d.y + 8, d.w - 12, d.h - 8)) {
          this.completeLevel();
          return;
        }
      } else if (d.mode === 'runaway') {
        const dx = pcx - dcx;
        const movingAway = (dx < 0 && p.vx < -18) || (dx > 0 && p.vx > 18);
        const movingToward = (dx < 0 && p.vx > 18) || (dx > 0 && p.vx < -18);

        if (d.leaping) {
          d.x += d.vx * dt;
          d.vy += 1550 * dt;
          d.y += d.vy * dt;
          if (d.y >= d.baseY) {
            d.y = d.baseY;
            d.vy = 0;
            d.vx = 0;
            d.leaping = false;
            this.sound.thud();
            this.spawnDust(d.x + d.w / 2, d.baseY + d.h, 8, this.level.palette.accent, 80);
          }
          continue;
        }

        if (movingAway && Math.abs(dx) < 380) {
          // Sneaky! When you walk AWAY from it, the door chases YOU eagerly!
          d.scared = 0;
          const dir = Math.sign(dx);
          d.vx = dir * 340;
          d.x += d.vx * dt;
          d.legsPhase += dt * 18;
        } else if (movingToward && Math.abs(dx) < 168) {
          // Runs away when chased!
          d.scared = 0.25;
          const awayDir = -Math.sign(dx || -1);
          d.vx = awayDir * 335;
          d.x += d.vx * dt;
          d.legsPhase += dt * 22;

          // If cornered against wall while being chased, vault OVER the player!
          if (d.x >= d.maxX - 4 && awayDir > 0) {
            d.leaping = true;
            d.vx = -420;
            d.vy = -510;
            this.sound.jump();
            this.pop(dcx, d.y - 16, 'BYE!', this.level.palette.accent, 0.55);
          } else if (d.x <= d.minX + 4 && awayDir < 0) {
            d.leaping = true;
            d.vx = 420;
            d.vy = -510;
            this.sound.jump();
            this.pop(dcx, d.y - 16, 'NOPE!', this.level.palette.accent, 0.55);
          }
        } else {
          d.vx *= 0.8;
          d.scared = Math.max(0, d.scared - dt);
        }

        d.x = Math.max(d.minX, Math.min(d.maxX, d.x));

        // Catching the door (only works if you lured it by walking away, or touched it cleanly!)
        if (this.aabb(p.x, p.y, p.w, p.h, d.x + 2, d.y + 6, d.w - 4, d.h - 6)) {
          if (movingAway || (!movingToward && d.scared === 0)) {
            this.completeLevel();
            return;
          }
        }
      } else if (d.mode === 'falling-door') {
        if (d.fallState === 'idle' && Math.abs(pcx - dcx) < d.triggerDist && Math.abs(pcy - dcy) < 90) {
          d.fallState = 'tipping';
          d.fallTimer = 0;
          this.sound.crack();
          this.pop(dcx, d.y - 18, 'TIMBER!', this.level.palette.accent, 0.65);
        } else if (d.fallState === 'tipping') {
          d.fallTimer += dt;
          const t = Math.min(1, d.fallTimer / 0.25);
          d.fallAngle = -(t * t) * (Math.PI / 2);
          // Falling slab crush check during the heavy drop!
          if (t > 0.62) {
            const crushBox = { x: d.x - d.h + 4, y: d.y + d.h - 32, w: d.h - 4, h: 32 };
            if (this.aabb(p.x + 3, p.y + 3, p.w - 6, p.h - 6, crushBox.x, crushBox.y, crushBox.w, crushBox.h)) {
              this.killPlayer('BONK.');
              return;
            }
          }
          if (t >= 1) {
            d.fallState = 'fallen';
            d.fallAngle = -Math.PI / 2;
            this.sound.thud();
            this.shake = 10;
            this.spawnDust(d.x - d.h / 2, d.y + d.h, 14, this.level.palette.accent, 140);
          }
        } else if (d.fallState === 'fallen') {
          // Fallen door acts as a flat portal on the floor!
          const flatBox = { x: d.x - d.h, y: d.y + d.h - 26, w: d.h, h: 28 };
          if (this.aabb(p.x, p.y, p.w, p.h, flatBox.x, flatBox.y, flatBox.w, flatBox.h)) {
            this.completeLevel();
            return;
          }
        }
      } else if (d.mode === 'fake-complete') {
        if (this.aabb(p.x, p.y, p.w, p.h, d.x + 4, d.y + 6, d.w - 8, d.h - 6)) {
          this.triggerFakeBanner(false);
        }
      } else if (d.mode === 'mimic-lunge') {
        if (!d.mimicState) d.mimicState = 'idle';
        if (d.mimicState === 'idle' && Math.abs(pcx - dcx) < d.triggerDist) {
          d.mimicState = 'telegraph';
          d.mimicTimer = 0.28;
          this.sound.wake();
          this.pop(dcx, d.y - 18, 'GRRR!', '#ff6b6b', 0.65);
        } else if (d.mimicState === 'telegraph') {
          d.mimicTimer -= dt;
          if (d.mimicTimer <= 0) {
            d.mimicState = 'lunge';
            d.vx = -370;
            this.shake = 5;
          }
        } else if (d.mimicState === 'lunge') {
          d.x += d.vx * dt;
          d.legsPhase += dt * 26;
          if (this.aabb(p.x + 4, p.y + 4, p.w - 8, p.h - 8, d.x - 10, d.y + 6, d.w + 10, d.h - 6)) {
            this.killPlayer('MIMIC!');
            return;
          }
          if (d.x <= d.stopX) {
            d.x = d.stopX;
            d.vx = 0;
            d.mimicState = 'exhausted';
            this.sound.thud();
            this.shake = 6;
            this.spawnDust(d.x, d.y + d.h, 10, this.level.palette.accent, 110);
            this.pop(d.x + d.w / 2, d.y - 16, 'whew... okay go.', '#ffe082', 1.2);
          }
        } else if (d.mimicState === 'exhausted') {
          if (this.aabb(p.x, p.y, p.w, p.h, d.x + 4, d.y + 6, d.w - 8, d.h - 6)) {
            this.completeLevel();
            return;
          }
        }
      }
    }
  }

  updateFakeBanner(dt) {
    const b = this.state.banner;
    if (!b || b.phase === 'hidden') return;
    const p = this.player;
    const cfg = typeof this.level.fakeCompleteBanner === 'object' ? this.level.fakeCompleteBanner : null;
    const floorY = cfg?.floorY ?? 388;
    const minX = cfg?.minX ?? 544;
    const maxX = cfg?.maxX ?? 902;

    if (b.phase === 'celebrate') {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.phase = 'shake';
        b.timer = 0.36;
        this.sound.fakeWinBetray();
        this.shake = 8;
        this.pop(WORLD_W / 2, 165, '...WAIT.', '#fff4dc', 0.7);
      }
      return;
    }

    if (b.phase === 'shake') {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.phase = 'dropping';
      }
      return;
    }

    if (b.phase === 'dropping') {
      b.dropAcc += dt;
      if (b.dropIndex < b.dropOrder.length && b.dropAcc >= 0.20) {
        b.dropAcc = 0;
        const l = b.letters[b.dropOrder[b.dropIndex++]];
        if (l) {
          l.state = 'warn';
          l.warnTimer = 0.30;
          // Nudge every 3rd letter slightly toward the player so dodging feels exhilarating!
          if (b.dropIndex % 3 === 0) {
            l.targetX = Math.max(minX, Math.min(maxX, p.x + p.w / 2));
          }
          l.x = l.targetX;
          this.sound.letterDrop();
        }
      }

      let activeCount = 0;
      for (const l of b.letters) {
        if (l.state === 'warn') {
          activeCount++;
          l.warnTimer -= dt;
          if (l.warnTimer <= 0) {
            l.state = 'falling';
            l.y = 112;
            l.vy = 180;
          }
        } else if (l.state === 'falling') {
          activeCount++;
          l.vy += 1250 * dt;
          l.y += l.vy * dt;
          l.rot += (l.targetX % 2 === 0 ? 1 : -1) * dt * 1.4;
          // Hazard hitbox
          if (
            this.aabb(
              p.x + 4,
              p.y + 4,
              p.w - 8,
              p.h - 8,
              l.x - l.w / 2 + 2,
              l.y - l.h / 2 + 2,
              l.w - 4,
              l.h - 4
            )
          ) {
            this.killPlayer(`"${l.ch}"!`);
            return;
          }
          if (l.y + l.h / 2 >= floorY) {
            l.y = floorY - l.h / 2;
            l.state = 'landed';
            this.shake = Math.max(this.shake, 4.5);
            this.sound.thud();
            this.spawnDust(l.x, floorY, 7, this.level.palette.accent, 95);
          }
        }
      }

      if (b.dropIndex >= b.dropOrder.length && activeCount === 0) {
        b.phase = 'done';
        const px = cfg?.portalX ?? 700;
        b.portal = { x: px, y: floorY - 70, w: 46, h: 70 };
        this.sound.win();
        this.spawnConfetti(px + 23, floorY - 52, 48);
        this.pop(px + 23, floorY - 94, 'OKAY FOR REAL.', '#ffe082', 1.4);
      }
      return;
    }

    if (b.phase === 'done' && b.portal) {
      const pt = b.portal;
      if (this.aabb(p.x, p.y, p.w, p.h, pt.x + 4, pt.y + 4, pt.w - 8, pt.h - 4)) {
        this.completeLevel();
      }
    }
  }

  updateFX(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += (pt.gravity || 0) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const t = this.popTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.popTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
    }
  }

  aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }
}
